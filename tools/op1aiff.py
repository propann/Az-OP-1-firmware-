"""Bounded AIFF/AIFC structure and OP-1 preset metadata inspection.

No audio decoding, extraction, playback, or writing.
"""
import hashlib
import json
import math
import struct

MAX_AIFF = 64 * 1024 * 1024
MAX_CHUNKS = 1024
MAX_JSON = 256 * 1024
MAX_JSON_DEPTH = 32
MAX_JSON_NODES = 8192


def fourcc(raw):
    # Hex display for non-printable codes, never control characters.
    return raw.decode("ascii") if all(32 <= x <= 126 for x in raw) else "0x" + raw.hex()


def sample_rate(raw):
    exponent, mantissa = struct.unpack(">HQ", raw)
    # Reject negative, denormal, infinity, NaN and unnormalised encodings.
    if not 0 < exponent < 0x7fff or not mantissa & (1 << 63):
        raise ValueError("invalid 80-bit sample rate")
    if not 16383 <= exponent <= 16402:
        raise ValueError("sample rate outside study bounds")
    rate = math.ldexp(mantissa, exponent - 16383 - 63)
    if not 1 <= rate <= 768000:
        raise ValueError("sample rate outside study bounds")
    return rate


def parse_preset(raw):
    if len(raw) > MAX_JSON:
        raise ValueError("OP-1 JSON exceeds study size limit")

    def unique(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError("duplicate OP-1 JSON key")
            result[key] = value
        return result

    def invalid_constant(_):
        raise ValueError("nonfinite OP-1 JSON number")

    try:
        # Metadata values never leave this function.
        root = json.loads(raw.decode("utf-8"), object_pairs_hook=unique,
                          parse_constant=invalid_constant)
    except (ValueError, RecursionError) as err:
        raise ValueError("invalid OP-1 JSON (malformed, duplicate, nonfinite or too deep)") from err
    if not isinstance(root, dict):
        raise ValueError("OP-1 JSON root must be an object")
    stack = [(root, 1)]
    count = 0
    while stack:
        value, depth = stack.pop()
        count += 1
        if depth > MAX_JSON_DEPTH or count > MAX_JSON_NODES:
            raise ValueError("OP-1 JSON depth/node limit exceeded")
        if isinstance(value, dict):
            for key, item in value.items():
                if len(key) > 256 or any(0xd800 <= ord(c) <= 0xdfff for c in key):
                    raise ValueError("invalid OP-1 JSON key")
                stack.append((item, depth + 1))
        elif isinstance(value, list):
            stack.extend((item, depth + 1) for item in value)
        elif isinstance(value, float) and not math.isfinite(value):
            raise ValueError("nonfinite OP-1 JSON number")
        elif isinstance(value, str) and any(0xd800 <= ord(c) <= 0xdfff for c in value):
            raise ValueError("invalid OP-1 JSON string encoding")
    # Keys only: no parameter values or embedded content. Not a module classifier.
    return {"field_count": len(root), "fields": sorted(root), "node_count": count}


def inspect_aiff(raw):
    if len(raw) > MAX_AIFF or len(raw) < 12:
        raise ValueError("AIFF file size outside study bounds")
    if raw[:4] != b"FORM" or raw[8:12] not in (b"AIFF", b"AIFC"):
        raise ValueError("AIFF/AIFC FORM required")
    if struct.unpack_from(">I", raw, 4)[0] + 8 != len(raw):
        raise ValueError("FORM length mismatch")
    form = raw[8:12].decode("ascii")
    view = memoryview(raw)
    chunks = []
    applications = []
    warnings = []
    common = sound = preset = None
    version = False
    pos = 12
    while pos < len(raw):
        if len(chunks) >= MAX_CHUNKS:
            raise ValueError("AIFF chunk count limit exceeded")
        if pos + 8 > len(raw):
            raise ValueError("truncated chunk header")
        tag, size = struct.unpack_from(">4sI", raw, pos)
        start = pos + 8
        end = start + size
        next_pos = end + (size & 1)
        if next_pos > len(raw):
            raise ValueError("truncated chunk or missing even-byte padding")
        if size & 1 and raw[end] != 0:
            warnings.append("nonzero chunk padding at offset " + str(end))
        chunk = view[start:end]
        digest = hashlib.sha256(chunk).hexdigest()
        chunks.append({"id": fourcc(tag), "offset": pos, "size": size, "sha256": digest})
        if tag == b"FVER" and form == "AIFC":
            if version or common is not None or size != 4 or bytes(chunk) != bytes.fromhex("a2805140"):
                raise ValueError("invalid or duplicate AIFC FVER")
            version = True
        elif tag == b"COMM":
            if common is not None or size < 18:
                raise ValueError("invalid or duplicate COMM")
            channels, frames, bits = struct.unpack_from(">HIH", chunk)
            if not 1 <= channels <= 64 or not 1 <= bits <= 32:
                raise ValueError("COMM channels/sample depth outside study bounds")
            compression = b"NONE"
            if form == "AIFF":
                if size != 18:
                    raise ValueError("AIFF COMM must be 18 bytes")
            else:
                if not version or size < 23:
                    raise ValueError("missing AIFC FVER or truncated COMM")
                compression = bytes(chunk[18:22])
                name_size = chunk[22]
                expected = 22 + 1 + name_size + ((1 + name_size) & 1)
                if size != expected:
                    raise ValueError("invalid AIFC compression name length")
            common = {"channels": channels, "frames": frames, "bits": bits,
                      "sample_rate_hz": sample_rate(chunk[8:18]),
                      "compression": fourcc(compression),
                      "pcm_checked": compression in (b"NONE", b"sowt")}
        elif tag == b"SSND":
            if sound is not None or size < 8:
                raise ValueError("invalid or duplicate SSND")
            offset, block_size = struct.unpack_from(">II", chunk)
            if offset > size - 8:
                raise ValueError("SSND offset outside chunk")
            sound = {"data_offset": start + 8 + offset, "data_bytes": size - 8 - offset,
                     "offset": offset, "block_size": block_size, "sha256": digest}
        elif tag == b"APPL":
            if size < 4:
                raise ValueError("truncated APPL signature")
            signature = bytes(chunk[:4])
            applications.append({"signature": fourcc(signature), "offset": pos, "size": size})
            if signature == b"op-1":
                if preset is not None:
                    raise ValueError("duplicate OP-1 APPL")
                if size - 4 > MAX_JSON:
                    raise ValueError("OP-1 JSON exceeds study size limit")
                preset = parse_preset(bytes(chunk[4:]))
        pos = next_pos
    if common is None:
        raise ValueError("missing COMM")
    if sound is None and common["frames"]:
        raise ValueError("missing SSND for nonempty audio")
    if common["pcm_checked"] and sound is not None:
        required = common["frames"] * common["channels"] * ((common["bits"] + 7) // 8)
        if sound["data_bytes"] < required:
            raise ValueError("SSND shorter than declared PCM frames")
        if sound["data_bytes"] > required:
            warnings.append("SSND has extra bytes beyond declared PCM frames; not interpreted")
    if not common["pcm_checked"]:
        warnings.append("compression not supported for PCM length validation; structure only")
    if preset is None:
        warnings.append("no APPL with exact op-1 signature; not identified as an OP-1 preset")
    if any(a["signature"] != "op-1" for a in applications):
        warnings.append("other APPL signatures present; payloads not interpreted")
    return {"form": form, "common": common, "sound": sound, "applications": applications,
            "preset": preset, "chunks": chunks}, warnings
