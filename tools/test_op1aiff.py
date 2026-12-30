import hashlib
import json
from pathlib import Path
import struct
import tempfile
import unittest
from unittest.mock import patch
from tools import op1aiff as a
from tools import op1resources as r


def chunk(tag, data):
    return tag + struct.pack(">I", len(data)) + data + (b"\x00" if len(data) % 2 else b"")


def form(*chunks, kind=b"AIFF"):
    body = kind + b"".join(chunks)
    return b"FORM" + struct.pack(">I", len(body)) + body


RATE = bytes.fromhex("400eac44000000000000") # 44100 Hz
COMM = chunk(b"COMM", struct.pack(">HIH", 1, 4, 16) + RATE)
SSND = chunk(b"SSND", b"\x00"*16)
APPL = chunk(b"APPL", b'op-1{"type":"synthetic-private-value","knobs":[1,2]}')
FVER = chunk(b"FVER", bytes.fromhex("a2805140"))


class AiffTest(unittest.TestCase):
    def report(self, raw, suffix=".aif"):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/("test"+suffix)
            path.write_bytes(raw)
            result = r.inspect(path)
            self.assertEqual(path.read_bytes(), raw)
            self.assertEqual(result["source_sha256"], hashlib.sha256(raw).hexdigest())
            return result

    def test_valid_and_no_private_values(self):
        rep = self.report(form(COMM, SSND, APPL))
        self.assertEqual(rep["status"], "pass")
        m = rep["metadata"]
        self.assertEqual(m["common"]["sample_rate_hz"], 44100)
        self.assertEqual(m["sound"]["data_bytes"], 8)
        self.assertEqual(m["preset"]["fields"], ["knobs","type"])
        self.assertEqual(len(m["chunks"]), 3)
        self.assertNotIn("synthetic-private-value", json.dumps(rep))
        self.assertEqual(m["sound"]["sha256"], hashlib.sha256(b"\x00"*16).hexdigest())

    def test_false_appl_inside_sound(self):
        fake = chunk(b"SSND", b"\x00"*8 + b"APPLop-1")
        m = self.report(form(COMM, fake))["metadata"]
        self.assertIsNone(m["preset"])
        self.assertEqual(m["applications"], [])

    def test_odd_padding_and_unknown_appl(self):
        rep = self.report(form(COMM, SSND, chunk(b"JUNK", b"x"), chunk(b"APPL", b"testx"), APPL))
        self.assertEqual(rep["status"], "pass")
        self.assertEqual(rep["metadata"]["applications"][0]["signature"], "test")

    def test_truncation_form_and_padding(self):
        for raw in [form(COMM, SSND, APPL)[:-1],form(COMM, SSND, b"abc"),form(COMM, SSND, chunk(b"JUNK",b"x")[:-1]),form(COMM, SSND)+b"x"]:
            self.assertEqual(self.report(raw)["status"], "failed")

    def test_invalid_or_duplicate_preset(self):
        for bad in [b'{"x":1,"x":2}',b'{"x":NaN}',b'{"x":1e999}', b'{"x":"\\ud800"}', b'[]', b'{', b'{"x":'+b'['*40+b'0'+b']'*40+b'}']:
            self.assertEqual(self.report(form(COMM, SSND, chunk(b"APPL",b"op-1"+bad)))["status"],"failed")
        self.assertEqual(self.report(form(COMM,SSND,APPL,APPL))["status"],"failed")

    def test_invalid_pcm_and_comm(self):
        for raw in [form(COMM,chunk(b"SSND",b"\x00"*10)),form(COMM,chunk(b"SSND",struct.pack(">II",100,0)+b"\x00"*8)),form(COMM,SSND,COMM), form(COMM,SSND,SSND),form(SSND),form(COMM),form(chunk(b"COMM",struct.pack(">HIH",1,4,16)+b"\x00"*10),SSND)]:
            self.assertEqual(self.report(raw)["status"], "failed")

    def test_aifc_pcm_and_unknown_compression(self):
        for code,checked in [(b"sowt",True),(b"zzzz",False)]:
            comm=chunk(b"COMM",struct.pack(">HIH",1,4,16)+RATE+code+b"\x00\x00")
            rep=self.report(form(FVER,comm,SSND,APPL,kind=b"AIFC"),".aifc")
            self.assertEqual(rep["status"],"pass")
            self.assertEqual(rep["metadata"]["common"]["pcm_checked"],checked)
            self.assertEqual(self.report(form(comm,SSND,kind=b"AIFC"))["status"],"failed")

    def test_bounds(self):
        with patch.object(a,"MAX_CHUNKS",2):
            self.assertEqual(self.report(form(COMM,SSND,APPL))["status"],"failed")
        with patch.object(a,"MAX_JSON",4):
            self.assertEqual(self.report(form(COMM,SSND,APPL))["status"],"failed")


if __name__ == "__main__":
    unittest.main()
