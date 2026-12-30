import hashlib
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import patch
from tools import op1resources as r


class Resources(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.root=Path(self.temp.name)
    def tearDown(self):
        self.temp.cleanup()
    def svg(self, body):
        path=self.root/"a.svg"
        path.write_text(body,encoding="utf-8")
        return r.inspect(path)
    def test_sqlite_metadata_no_rows_defaults_or_views(self):
        path=self.root/"a.db"
        # fermer la connexion pour de vrai : `with` ne la ferme pas et Windows garde le fichier
        c = sqlite3.connect(path)
        try:
            c.execute('CREATE TABLE "a""b" (id INTEGER PRIMARY KEY, message TEXT DEFAULT "secret-default")')
            c.execute('INSERT INTO "a""b" VALUES (1,"secret-row")')
            c.execute('CREATE VIEW secret AS SELECT message FROM "a""b"')
            c.commit()
        finally:
            c.close()
        before=hashlib.sha256(path.read_bytes()).hexdigest()
        result=r.inspect(path)
        self.assertEqual(result["status"],"pass")
        self.assertEqual(result["source_sha256"],before)
        self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),before)
        self.assertEqual(result["metadata"]["tables"][0]["name"],'a"b')
        self.assertEqual(result["metadata"]["tables"][0]["columns"][1]["name"],"message")
        self.assertNotIn("secret-row",str(result))
        self.assertNotIn("secret-default",str(result))
        self.assertEqual(result["metadata"]["skipped"][0]["kind"],"view")
        self.assertFalse(any(x.exists() for x in r.sidecars(path)))
    def test_sqlite_sidecar_and_bad_header(self):
        path=self.root/"a.db";path.write_bytes(b"bad")
        self.assertEqual(r.inspect(path)["status"],"failed")
        path.with_name("a.db-wal").write_bytes(b"")
        self.assertIn("sidecar",r.inspect(path)["errors"][0])
    def test_svg_ids_dimensions_warnings(self):
        result=self.svg('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160" viewBox="0 0 320 160"><path id="a" d="M0 0 C1.12345 2 3 4 5 6"/><path id="a" d="M0 0 M1 1 L2 2"/><use href="#unknown"/></svg>')
        self.assertEqual(result["status"],"pass")
        self.assertEqual(result["metadata"]["duplicate_ids"],["a"])
        self.assertEqual(result["metadata"]["unresolved"],["unknown"])
        self.assertIn("Precision exceeds four fractional digits",result["warnings"])
        self.assertIn("Path command outside M/L/Z subset",result["warnings"])
        self.assertIn("Multiple M contours may create connector artifacts",result["warnings"])
    def test_svg_rejects_active_external_xml(self):
        start='<svg xmlns="http://www.w3.org/2000/svg">'
        for prefix,inner in [('<!DOCTYPE svg [<!ENTITY x "x">]>','&x;'), ('<?xml-stylesheet href="bad"?>',''),
                             ('','<script/>'), ('','<foreignObject/>'), ('','<image href="https://bad"/>'),
                             ('','<path onclick="x"/>'), ('','<use href="https://bad"/>'),
                             ('','<path fill="url(https://bad)"/>'), ('','<style/>'), ('','<g style="x"/>'),
                             ('','<g xmlns="urn:bad"/>')]:
            with self.subTest(inner=inner,prefix=prefix):
                self.assertEqual(self.svg(prefix+start+inner+'</svg>')["status"],"failed")
    def test_limits_and_source_unchanged(self):
        path=self.root/"a.svg"
        path.write_bytes(b'<svg xmlns="http://www.w3.org/2000/svg"/>')
        original=path.read_bytes()
        result=r.inspect(path);self.assertEqual(result["source_sha256"],hashlib.sha256(original).hexdigest())
        self.assertEqual(path.read_bytes(),original)
        with patch.object(r,"MAX_SVG",10): self.assertEqual(r.inspect(path)["status"],"failed")
        path.write_bytes(b'\xff');self.assertEqual(r.inspect(path)["status"],"failed")
        with patch.object(r,"MAX_NODES",1):
            self.assertEqual(self.svg('<svg xmlns="http://www.w3.org/2000/svg"><g/></svg>')["status"],"failed")
    def test_xml_encoding_and_dangling_sidecar(self):
        svg='<svg xmlns="http://www.w3.org/2000/svg"/>'
        self.assertEqual(self.svg('<?xml version="1.0" encoding="UTF-8"?>'+svg)["status"],"pass")
        self.assertEqual(self.svg('<?xml version="1.0" encoding="ISO-8859-1"?>'+svg)["status"],"failed")
        path=self.root/"clean.db"
        c=sqlite3.connect(path);c.execute("CREATE TABLE a(x)");c.commit();c.close()
        try:
            Path(str(path)+"-wal").symlink_to(self.root/"missing")
        except (OSError, NotImplementedError):
            self.skipTest("symlink indisponible ici (Windows sans privilege) : cas non couvert")
        self.assertEqual(r.inspect(path)["status"],"failed")

    def test_virtual_and_shadow_not_introspected(self):
        path=self.root/"virtual.db"
        c=sqlite3.connect(path)
        try:
            c.execute("CREATE VIRTUAL TABLE virtual_docs USING fts5(body)")
            c.execute("INSERT INTO virtual_docs VALUES ('secret virtual row')")
            c.commit()
        except sqlite3.OperationalError:
            self.skipTest("FTS5 not available")
        finally:
            c.close()
        result=r.inspect(path)
        self.assertEqual(result["status"],"pass")
        self.assertEqual(result["metadata"]["tables"],[])
        self.assertTrue(any(x["kind"]=="virtual" for x in result["metadata"]["skipped"]))
        self.assertTrue(any(x["kind"]=="shadow" for x in result["metadata"]["skipped"]))
        self.assertNotIn("secret virtual row",str(result))

    def test_report_limit(self):
        svg='<svg xmlns="http://www.w3.org/2000/svg"><g id="ééé"/></svg>'
        result=self.svg(svg)
        size=len((json.dumps(result,indent=2,ensure_ascii=False)+"\n").encode("utf-8"))
        with patch.object(r,"MAX_REPORT_BYTES",size):
            self.assertEqual(self.svg(svg)["status"],"pass")
        with patch.object(r,"MAX_REPORT_BYTES",size-1):
            refused=self.svg(svg)
            self.assertEqual(refused["status"],"failed")
            self.assertIsNone(refused["metadata"])

    def test_wal_header_without_sidecar(self):
        path=self.root/"wal.sqlite"
        c=sqlite3.connect(path);c.execute("PRAGMA journal_mode=WAL");c.execute("CREATE TABLE a(x)");c.commit();c.close()
        self.assertEqual(r.inspect(path)["status"],"failed")


if __name__=="__main__":unittest.main()
