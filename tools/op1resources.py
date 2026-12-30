#!/usr/bin/env python3
"""Read-only local resource inventory; never render SVG or read user rows."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import sqlite3
import stat
import tempfile
import xml.etree.ElementTree as ET

if __package__:
    from .op1aiff import MAX_AIFF, inspect_aiff
else:
    from op1aiff import MAX_AIFF, inspect_aiff

MAX_SQLITE = 64 * 1024 * 1024
MAX_SVG = 1024 * 1024
MAX_NODES = 4096
MAX_TABLES = 256
MAX_COLUMNS = 256
MAX_REPORT_BYTES = 4 * 1024 * 1024
SVG_NS = "http://www.w3.org/2000/svg"
XLINK_NS = "http://www.w3.org/1999/xlink"
SUPPORTED = {"svg", "g", "path", "line", "circle", "polyline"}
SUPPORTED_ATTRS = {"id", "viewBox", "width", "height", "x", "y", "x1", "x2", "y1", "y2",
                   "cx", "cy", "r", "d", "points", "fill", "stroke", "stroke-width"}


def sidecars(path):
    return [Path(str(path) + suffix) for suffix in ("-wal", "-shm", "-journal")]


def read_snapshot(path, limit, sqlite=False):
    if path.is_symlink() or not stat.S_ISREG(path.stat().st_mode):
        raise ValueError("regular non-symlink input required")
    before = path.stat()
    if before.st_size > limit:
        raise ValueError("resource exceeds study size limit")
    if sqlite and any(p.exists() or p.is_symlink() for p in sidecars(path)):
        raise ValueError("SQLite sidecar WAL/SHM/journal present; use a clean snapshot")
    with path.open("rb") as stream:
        raw = stream.read(limit + 1)
    after = path.stat()
    identity = lambda s: (s.st_dev, s.st_ino, s.st_size, s.st_mtime_ns, s.st_ctime_ns)
    if len(raw) > limit or len(raw) != before.st_size or identity(before) != identity(after):
        raise ValueError("source changed or exceeds limit")
    if sqlite and any(p.exists() or p.is_symlink() for p in sidecars(path)):
        raise ValueError("sidecar appeared while reading; use a clean snapshot")
    return raw


def inspect_sqlite(raw):
    if not raw.startswith(b"SQLite format 3\x00"):
        raise ValueError("SQLite header not recognized")
    if len(raw) < 100 or raw[18] != 1 or raw[19] != 1:
        raise ValueError("SQLite WAL mode or incompatible header; provide rollback-mode clean snapshot")
    with tempfile.TemporaryDirectory(prefix="az-resources-") as tmp:
        snapshot = Path(tmp) / "snapshot.sqlite"
        snapshot.write_bytes(raw)
        conn = sqlite3.connect(snapshot.as_uri() + "?mode=ro&immutable=1", uri=True)
        try:
            if sqlite3.sqlite_version_info < (3, 37, 0):
                raise ValueError("SQLite >=3.37 required for table_list")
            if hasattr(conn, "enable_load_extension"):
                conn.enable_load_extension(False)
            conn.execute("PRAGMA query_only=ON")
            conn.execute("PRAGMA trusted_schema=OFF")
            if conn.execute("PRAGMA trusted_schema").fetchone() != (0,):
                raise ValueError("trusted_schema OFF unavailable")
            if hasattr(conn, "setlimit"):
                for name, value in (("SQLITE_LIMIT_LENGTH", 1024*1024), ("SQLITE_LIMIT_SQL_LENGTH", 8192),
                                    ("SQLITE_LIMIT_COLUMN", 1024), ("SQLITE_LIMIT_ATTACHED", 0)):
                    conn.setlimit(getattr(sqlite3, name), value)
            ticks = 0
            def progress():
                nonlocal ticks
                ticks += 1
                return int(ticks > 5000)
            conn.set_progress_handler(progress, 1000)
            entries = conn.execute("PRAGMA main.table_list").fetchmany(MAX_TABLES + 2)
            if len(entries) > MAX_TABLES + 1:
                raise ValueError("too many schema entries")
            tables = []
            skipped = []
            for schema, name, kind, ncol, *_ in entries:
                if schema != "main" or name.startswith("sqlite_"):
                    continue
                if len(name)>1024 or "\x00" in name:
                    raise ValueError("table name exceeds bounds")
                if kind != "table":
                    skipped.append({"name": name, "kind": kind})
                    continue
                if ncol > MAX_COLUMNS or len(name) > 1024 or "\x00" in name:
                    raise ValueError("table metadata exceeds bounds")
                # Only quote a name discovered from SQLite itself; never accept SQL input.
                quoted = '"' + name.replace('"','""') + '"'
                cols = conn.execute("PRAGMA main.table_xinfo(" + quoted + ")").fetchmany(MAX_COLUMNS + 1)
                if len(cols) > MAX_COLUMNS:
                    raise ValueError("too many columns")
                if any(len(str(c[1])) > 1024 or len(str(c[2])) > 1024 for c in cols):
                    raise ValueError("column metadata exceeds bounds")
                tables.append({"name": name, "columns":[{"name": c[1], "type": c[2], "not_null":bool(c[3]),
                    "primary_key":c[5], "hidden":c[6]} for c in cols]})
            return {"tables":tables, "skipped":skipped}, ["Schema only: no user rows, DDL, defaults or views inspected"]
        finally:
            conn.close()


def inspect_svg(raw):
    text = raw.decode("utf-8", errors="strict")
    if re.search(r"<!\s*(?:DOCTYPE|ENTITY)", text, re.I):
        raise ValueError("DTD or entity declaration forbidden")
    declaration = re.match(r"^\ufeff?\s*<\?xml\s+([^?]*)\?>",text)
    if declaration:
        encoding = re.search(r"encoding\s*=\s*(['\"])([^'\"]+)\1",declaration.group(1),re.I)
        if encoding and encoding.group(2).lower() not in ("utf-8","utf8"):
            raise ValueError("only UTF-8 XML declaration supported")
    body = re.sub(r"^\ufeff?\s*<\?xml\s+[^?]*\?>", "", text, count=1)
    if "<?" in body:
        raise ValueError("processing instructions forbidden")
    root = ET.fromstring(text)
    if root.tag != "{"+SVG_NS+"}svg":
        raise ValueError("SVG root namespace required")
    ids = set()
    duplicates = set()
    refs = set()
    warnings = set()
    count = 0
    stack = [(root, 1)]
    while stack:
        node, depth = stack.pop()
        count += 1
        if count > MAX_NODES or depth > 64:
            raise ValueError("SVG node/depth limit exceeded")
        if not node.tag.startswith("{"+SVG_NS+"}"):
            raise ValueError("foreign SVG namespace forbidden")
        tag = node.tag.split("}",1)[1]
        if tag.lower() in {"script","foreignobject","style","iframe","object","embed","image","audio","video","animate","set","animatetransform","animatemotion","discard"}:
            raise ValueError("active or external-resource SVG element forbidden: " + tag)
        if tag not in SUPPORTED:
            warnings.add("Element not in conservative R246 subset: " + tag)
        if len(node.attrib)>128:
            raise ValueError("too many SVG attributes")
        for key,value in node.attrib.items():
            local = key.split("}",1)[-1]
            if key.startswith("{") and key != "{"+XLINK_NS+"}href":
                raise ValueError("unexpected namespaced attribute")
            if local.lower().startswith("on") or local.lower()=="style":
                raise ValueError("event/style attribute forbidden")
            if len(value)>65536 or len(local)>128:
                raise ValueError("SVG attribute bounds exceeded")
            if local == "id":
                if not value or len(value)>256:
                    raise ValueError("invalid SVG id")
                if value in ids: duplicates.add(value)
                ids.add(value)
            if local.lower() in ("src", "srcset", "base"):
                raise ValueError("external resource attribute forbidden")
            if local == "href":
                if not re.fullmatch(r"#[A-Za-z0-9_.:-]{1,256}",value):
                    raise ValueError("external href forbidden")
                refs.add(value[1:])
            if "url" in value.lower():
                matches = re.findall(r"url\(\s*#([A-Za-z0-9_.:-]{1,256})\s*\)",value)
                stripped = re.sub(r"url\(\s*#[A-Za-z0-9_.:-]{1,256}\s*\)","",value)
                if not matches or "url" in stripped.lower():
                    raise ValueError("external or unsupported resource URL")
                refs.update(matches)
            if local not in SUPPORTED_ATTRS:
                warnings.add("Attribute not in conservative R246 subset: "+local)
            if re.search(r"\.\d{5,}",value):
                warnings.add("Precision exceeds four fractional digits")
            if local == "d":
                # Exponent e/E may be part of a number, not a path command.
                commands = re.findall(r"[A-DF-Za-df-z]",value)
                if any(c not in "MLZmlz" for c in commands):
                    warnings.add("Path command outside M/L/Z subset")
                if sum(c in "Mm" for c in commands)>1:
                    warnings.add("Multiple M contours may create connector artifacts")
        stack.extend((child,depth+1) for child in list(node))
    if len(refs)>4096 or len(warnings)>4090:
        raise ValueError("too many SVG references/diagnostics")
    if duplicates: warnings.add("Duplicate ids")
    if refs-ids: warnings.add("Unresolved fragment references")
    return {"node_count":count,"dimensions":{k:root.get(k) for k in ("width","height","viewBox")},
            "ids":sorted(ids),"duplicate_ids":sorted(duplicates),"references":sorted(refs),
            "unresolved":sorted(refs-ids)}, sorted(warnings)


def inspect(path):
    kind = {"svg":"svg","db":"sqlite","sqlite":"sqlite","sqlite3":"sqlite","aif":"aiff","aiff":"aiff","aifc":"aiff"}.get(path.suffix.lower().lstrip("."),"unknown")
    result = {"schema":1,"kind":"op1-resource-report","resource_type":kind,"status":"failed",
              "source_sha256":None,"size":None,"metadata":None,"errors":[],"warnings":[]}
    try:
        if kind=="unknown": raise ValueError("unsupported resource extension")
        raw=read_snapshot(path,{"svg":MAX_SVG,"sqlite":MAX_SQLITE,"aiff":MAX_AIFF}[kind],kind=="sqlite")
        result["size"]=len(raw)
        result["source_sha256"]=hashlib.sha256(raw).hexdigest()
        result["metadata"],result["warnings"] = {"svg":inspect_svg,"sqlite":inspect_sqlite,"aiff":inspect_aiff}[kind](raw)
        # Measure the exact UTF-8 output (including indentation/newline).
        result["status"]="pass"
        if len((json.dumps(result,indent=2,ensure_ascii=False)+"\n").encode("utf-8")) > MAX_REPORT_BYTES:
            result["metadata"],result["warnings"] = None,[]
            raise ValueError("resource metadata exceeds report limit")
    except (OSError,ValueError,sqlite3.Error,ET.ParseError,UnicodeError) as err:
        result["status"]="failed"
        result["metadata"]=None
        result["errors"].append(str(err)[:2048])
    return result


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command",choices=["inspect"])
    parser.add_argument("path",type=Path)
    args=parser.parse_args()
    report=inspect(args.path)
    print(json.dumps(report,indent=2,ensure_ascii=False))
    return 0 if report["status"]=="pass" else 2


if __name__=="__main__":
    raise SystemExit(main())
