#!/usr/bin/env python3
"""Prototype hors op1emu : carte SD émulée en SPI + mini FAT16.

But : prouver la séquence SPI SD (CMD0/CMD8/CMD58/ACMD41/CMD16/CMD17/CMD24)
et la lecture/écriture de blocs, puis lire/écrire un fichier dans une image FAT16.
Ce n'est PAS un driver Blackfin ; c'est la spec exécutable qu'on portera ensuite
en C dans le firmware et qu'on branchera dans op1emu via un périphérique SPI MMIO.
"""
from __future__ import annotations

import os
import struct
import subprocess
from dataclasses import dataclass

BLOCK = 512


def _crc7(data: bytes) -> int:
    crc = 0
    for b in data:
        crc ^= b
        for _ in range(8):
            crc = ((crc << 1) ^ 0x89) & 0xFF if crc & 0x80 else (crc << 1) & 0xFF
    return (crc << 1) & 0xFE


@dataclass
class SpiSdCard:
    """Modèle minimal d'une SD SPI backed par un fichier image."""

    path: str
    block: int = BLOCK
    initialized: bool = False
    ocr: int = 0xC0FF8000

    def _image(self) -> bytearray:
        with open(self.path, "rb") as f:
            return bytearray(f.read())

    def _write_image(self, data: bytearray) -> None:
        with open(self.path, "wb") as f:
            f.write(data)

    def command(self, cmd: int, arg: int = 0, crc: int | None = None) -> tuple[int, bytes]:
        """Envoie une commande SD et renvoie (R1, octets additionnels)."""
        if cmd in (0, 8):  # CMD0/CMD8 avec CRC7 valide
            crc = _crc7(bytes([0x40 | cmd]) + struct.pack(">I", arg) + b"\x00") | 1
        if crc is None:
            crc = 0xFF
        frame = bytes([0x40 | cmd]) + struct.pack(">I", arg) + bytes([crc & 0xFE | 1])
        # Ici on ne modélise pas le bus octet par octet, mais la trame complète :
        assert len(frame) == 6
        return self._handle(cmd, arg)

    def _handle(self, cmd: int, arg: int) -> tuple[int, bytes]:
        if cmd == 0:
            self.initialized = False
            return 0x01, b""
        if cmd == 8:
            if arg != 0x1AA:
                return 0x05, b""
            return 0x01, struct.pack(">I", arg)
        if cmd == 58:
            return 0x00 if self.initialized else 0x01, struct.pack(">I", self.ocr) + b"\xff\xff"
        if cmd == 55:
            return 0x01 if not self.initialized else 0x00, b""
        if cmd == 41:  # ACMD41
            if arg & 0x40000000:
                self.initialized = True
            return 0x00 if self.initialized else 0x01, b""
        if cmd == 16:
            self.block = arg
            return 0x00, b""
        if cmd == 17:
            data = self._image()
            off = arg
            if off + self.block > len(data):
                return 0x05, b""
            return 0x00, b"\xfe" + bytes(data[off : off + self.block]) + b"\x00\x00"
        if cmd == 24:
            return 0x00, b""
        raise ValueError(f"commande non gérée: {cmd}")

    def read_block(self, lba: int) -> bytes:
        r1, payload = self.command(17, lba * self.block)
        assert r1 == 0x00 and payload[:1] == b"\xfe", (r1, payload[:1])
        return payload[1 : 1 + self.block]

    def write_block(self, lba: int, data: bytes) -> None:
        assert len(data) == self.block
        r1, _ = self.command(24, lba * self.block)
        assert r1 == 0x00
        img = self._image()
        off = lba * self.block
        img[off : off + self.block] = data
        self._write_image(img)

    def init_spi(self) -> None:
        r, _ = self.command(0)
        assert r == 0x01
        r, extra = self.command(8, 0x1AA)
        assert r == 0x01 and extra == struct.pack(">I", 0x1AA)
        r, _ = self.command(58)
        assert r in (0x00, 0x01)
        for _ in range(100):
            self.command(55)
            r, _ = self.command(41, 0x40000000)
            if r == 0x00:
                break
        assert r == 0x00, "ACMD41 toujours busy"
        r, _ = self.command(16, BLOCK)
        assert r == 0x00


# ---------- mini FAT16 (lecture/écriture d'un fichier, clusters chaînés) ----------

def make_fat16_image(path: str, size_mb: int = 16) -> None:
    with open(path, "wb") as f:
        f.truncate(size_mb * 1024 * 1024)
    subprocess.run(["mkfs.vfat", "-F", "16", path], check=True, stdout=subprocess.DEVNULL)


class Fat16:
    def __init__(self, path: str):
        self.path = path
        with open(path, "rb") as f:
            boot = f.read(BLOCK)
        self.bps = struct.unpack_from("<H", boot, 11)[0]
        self.spc = boot[13]
        self.reserved = struct.unpack_from("<H", boot, 14)[0]
        self.nfats = boot[16]
        self.root_entries = struct.unpack_from("<H", boot, 17)[0]
        self.total_sec = struct.unpack_from("<H", boot, 19)[0] or struct.unpack_from("<I", boot, 32)[0]
        self.fat_size = struct.unpack_from("<H", boot, 22)[0]
        self.root_dir_sec = ((self.root_entries * 32) + self.bps - 1) // self.bps
        self.fat_off = self.reserved * self.bps
        self.root_off = (self.reserved + self.nfats * self.fat_size) * self.bps
        self.data_off = self.root_off + self.root_dir_sec * self.bps
        self.cluster_size = self.spc * self.bps

    def _img(self) -> bytearray:
        with open(self.path, "rb") as f:
            return bytearray(f.read())

    def _save(self, img: bytearray) -> None:
        with open(self.path, "wb") as f:
            f.write(img)

    def _fat_entry(self, img: bytearray, cluster: int) -> int:
        return struct.unpack_from("<H", img, self.fat_off + cluster * 2)[0]

    def _set_fat(self, img: bytearray, cluster: int, value: int) -> None:
        for i in range(self.nfats):
            off = self.fat_off + i * self.fat_size * self.bps + cluster * 2
            struct.pack_into("<H", img, off, value)

    def _alloc_cluster(self, img: bytearray) -> int:
        for c in range(2, 0xFFF0):
            if self._fat_entry(img, c) == 0:
                self._set_fat(img, c, 0xFFFF)
                return c
        raise RuntimeError("FAT pleine")

    def _name83(self, name: str) -> bytes:
        base, _, ext = name.upper().rpartition(".")
        if not ext:
            base, ext = name.upper(), ""
        return base.ljust(8).encode()[:8] + ext.ljust(3).encode()[:3]

    def write_file(self, name: str, content: bytes) -> None:
        img = self._img()
        clusters: list[int] = []
        remaining = len(content)
        while remaining > 0:
            clusters.append(self._alloc_cluster(img))
            remaining -= self.cluster_size
        for a, b in zip(clusters, clusters[1:]):
            self._set_fat(img, a, b)
        # entrée racine
        root_end = self.root_off + self.root_entries * 32
        slot = None
        for off in range(self.root_off, root_end, 32):
            first = img[off]
            if first in (0x00, 0xE5):
                slot = off
                break
        assert slot is not None, "répertoire racine plein"
        entry = bytearray(32)
        entry[0:11] = self._name83(name)
        entry[11] = 0x20
        struct.pack_into("<H", entry, 26, clusters[0])
        struct.pack_into("<I", entry, 28, len(content))
        img[slot : slot + 32] = entry
        # données
        off = self.data_off
        for i, c in enumerate(clusters):
            chunk = content[i * self.cluster_size : (i + 1) * self.cluster_size]
            start = self.data_off + (c - 2) * self.cluster_size
            img[start : start + len(chunk)] = chunk
        del off
        self._save(img)

    def read_file(self, name: str) -> bytes:
        img = self._img()
        want = self._name83(name)
        for off in range(self.root_off, self.root_off + self.root_entries * 32, 32):
            if bytes(img[off : off + 11]) == want:
                cluster = struct.unpack_from("<H", img, off + 26)[0]
                size = struct.unpack_from("<I", img, off + 28)[0]
                out = bytearray()
                while 2 <= cluster < 0xFFF8:
                    start = self.data_off + (cluster - 2) * self.cluster_size
                    out += img[start : start + self.cluster_size]
                    cluster = self._fat_entry(img, cluster)
                return bytes(out[:size])
        raise FileNotFoundError(name)


# ---------- politique d'usage : NAND interne = sons, SD = enregistrements ----------

@dataclass
class StoragePolicy:
    """Routage simple, testable hors firmware.

    Logique produit visée :
    - NAND interne (`/disk`) : système + sons/samples (`/disk/content/audio`), presets ;
    - carte SD (`/sd`) : enregistrements (`/sd/recordings/take_XXXX.wav`) et exports.
    Si pas de SD, `route_recording()` renvoie None : on ne remplit pas la NAND
    avec des prises (la machine reste réservée aux sons).
    """

    internal_root: str = "/yaffs2"
    sd_root: str = "/sd"

    def internal_sound_logical(self, name: str) -> str:
        return f"{self.internal_root}/user/audio/{name}"

    def internal_sound_file83(self, name: str) -> str:
        base = name.upper().split(".")[0][:6] or "SND"
        return f"S_{base}.AIF"

    def sd_record_logical(self, take: int) -> str:
        return f"{self.sd_root}/recordings/take_{take:04d}.wav"

    def sd_record_file83(self, take: int) -> str:
        # Nom 8.3 à la racine dans le prototype FAT16 ; le vrai firmware montera
        # /sd et créera le sous-répertoire /recordings.
        return f"R{take:05d}.WAV"

    def route_recording(self, sd_present: bool, take: int) -> str | None:
        return self.sd_record_logical(take) if sd_present else None


def make_sd_image_layout(path: str, size_mb: int = 32) -> None:
    """Image SD prête à l'emploi pour le prototype : FAT16 + README racine."""
    make_fat16_image(path, size_mb)
    fat = Fat16(path)
    fat.write_file(
        "README.TXT",
        b"OP-1 SD card\n"
        b"recordings -> /recordings (prototype: Rxxxxx.WAV a la racine)\n"
        b"exports    -> /exports\n"
        b"NAND interne reservee aux sons/systeme.\n",
    )

# ---------- FAT16 avec sous-répertoires (1 niveau suffisant pour /recordings) ----------

def _fat_root_find(self, want83: bytes):
    img = self._img()
    for off in range(self.root_off, self.root_off + self.root_entries * 32, 32):
        if img[off] in (0x00, 0xE5):
            continue
        if bytes(img[off:off+11]) == want83:
            attr = img[off + 11]
            cluster = struct.unpack_from("<H", img, off + 26)[0]
            return off, attr, cluster
    return None
Fat16._root_find = _fat_root_find

def _fat_alloc_zero_cluster(self, img):
    c = self._alloc_cluster(img)
    start = self.data_off + (c - 2) * self.cluster_size
    img[start:start + self.cluster_size] = b"\x00" * self.cluster_size
    return c
Fat16._alloc_zero_cluster = _fat_alloc_zero_cluster

def _fat_dir_free_slot(self, img, cluster: int):
    start = self.data_off + (cluster - 2) * self.cluster_size
    for off in range(start, start + self.cluster_size, 32):
        if img[off] in (0x00, 0xE5):
            return off
    raise RuntimeError("sous-répertoire plein")
Fat16._dir_free_slot = _fat_dir_free_slot

def _fat_mkdir(self, path: str):
    parts = [p for p in path.split("/") if p]
    assert len(parts) == 1, "seulement /nom ici"
    name = parts[0]
    want = self._name83(name)
    if self._root_find(want):
        return
    img = self._img()
    c = self._alloc_zero_cluster(img)
    # entrées . et ..
    start = self.data_off + (c - 2) * self.cluster_size
    dot = bytearray(32); dot[0:11] = b".          "; dot[11] = 0x10; struct.pack_into("<H", dot, 26, c)
    dotdot = bytearray(32); dotdot[0:11] = b"..         "; dotdot[11] = 0x10; struct.pack_into("<H", dotdot, 26, 0)
    img[start:start+32] = dot
    img[start+32:start+64] = dotdot
    root_end = self.root_off + self.root_entries * 32
    slot = None
    for off in range(self.root_off, root_end, 32):
        if img[off] in (0x00, 0xE5):
            slot = off
            break
    assert slot is not None, "racine pleine"
    entry = bytearray(32)
    entry[0:11] = want
    entry[11] = 0x10
    struct.pack_into("<H", entry, 26, c)
    img[slot:slot+32] = entry
    self._save(img)
Fat16.mkdir = _fat_mkdir

def _fat_resolve_parent(self, parts):
    cluster = 0
    for name in parts:
        want = self._name83(name)
        found = self._root_find(want) if cluster == 0 else None
        if cluster != 0:
            # scan dir cluster
            img = self._img()
            start = self.data_off + (cluster - 2) * self.cluster_size
            for off in range(start, start + self.cluster_size, 32):
                if img[off] in (0x00, 0xE5): continue
                if bytes(img[off:off+11]) == want:
                    found = (off, img[off+11], struct.unpack_from("<H", img, off+26)[0])
                    break
        assert found and (found[1] & 0x10), f"dossier introuvable: {name}"
        cluster = found[2]
    return cluster
Fat16._resolve_parent = _fat_resolve_parent

def _fat_write_chain(self, img, content: bytes) -> int:
    clusters = []
    remaining = len(content)
    while remaining > 0:
        clusters.append(self._alloc_cluster(img))
        remaining -= self.cluster_size
    for a, b in zip(clusters, clusters[1:]):
        self._set_fat(img, a, b)
    for i, c in enumerate(clusters):
        chunk = content[i*self.cluster_size:(i+1)*self.cluster_size]
        start = self.data_off + (c - 2) * self.cluster_size
        img[start:start+len(chunk)] = chunk
    return clusters[0]
Fat16._write_chain = _fat_write_chain

def _fat_write_file_path(self, path: str, content: bytes):
    parts = [p for p in path.split("/") if p]
    assert parts, "chemin vide"
    img = self._img()
    first = self._write_chain(img, content)
    if len(parts) == 1:
        # racine
        root_end = self.root_off + self.root_entries * 32
        slot = None
        for off in range(self.root_off, root_end, 32):
            if img[off] in (0x00, 0xE5):
                slot = off
                break
        assert slot is not None, "racine pleine"
        entry = bytearray(32)
        entry[0:11] = self._name83(parts[0])
        entry[11] = 0x20
        struct.pack_into("<H", entry, 26, first)
        struct.pack_into("<I", entry, 28, len(content))
        img[slot:slot+32] = entry
    else:
        parent = self._resolve_parent(parts[:-1])
        slot = self._dir_free_slot(img, parent)
        entry = bytearray(32)
        entry[0:11] = self._name83(parts[-1])
        entry[11] = 0x20
        struct.pack_into("<H", entry, 26, first)
        struct.pack_into("<I", entry, 28, len(content))
        img[slot:slot+32] = entry
    self._save(img)
Fat16.write_file_path = _fat_write_file_path

def _fat_read_file_path(self, path: str) -> bytes:
    parts = [p for p in path.split("/") if p]
    assert parts
    img = self._img()
    if len(parts) == 1:
        want = self._name83(parts[0])
        for off in range(self.root_off, self.root_off + self.root_entries * 32, 32):
            if bytes(img[off:off+11]) == want:
                cluster = struct.unpack_from("<H", img, off+26)[0]
                size = struct.unpack_from("<I", img, off+28)[0]
                out = bytearray()
                while 2 <= cluster < 0xFFF8:
                    start = self.data_off + (cluster-2)*self.cluster_size
                    out += img[start:start+self.cluster_size]
                    cluster = self._fat_entry(img, cluster)
                return bytes(out[:size])
        raise FileNotFoundError(path)
    parent = self._resolve_parent(parts[:-1])
    want = self._name83(parts[-1])
    start = self.data_off + (parent-2)*self.cluster_size
    for off in range(start, start+self.cluster_size, 32):
        if img[off] in (0x00, 0xE5): continue
        if bytes(img[off:off+11]) == want and not (img[off+11] & 0x10):
            cluster = struct.unpack_from("<H", img, off+26)[0]
            size = struct.unpack_from("<I", img, off+28)[0]
            out = bytearray()
            while 2 <= cluster < 0xFFF8:
                s = self.data_off + (cluster-2)*self.cluster_size
                out += img[s:s+self.cluster_size]
                cluster = self._fat_entry(img, cluster)
            return bytes(out[:size])
    raise FileNotFoundError(path)
Fat16.read_file_path = _fat_read_file_path


def make_sd_image_layout(path: str, size_mb: int = 32) -> None:
    """Image SD prête : FAT16 + /recordings + /exports + README racine."""
    make_fat16_image(path, size_mb)
    fat = Fat16(path)
    fat.mkdir("/recordings")
    fat.mkdir("/exports")
    fat.write_file(
        "README.TXT",
        b"OP-1 SD card\n"
        b"recordings -> /recordings/take_XXXX.wav\n"
        b"exports    -> /exports\n"
        b"NAND interne reservee aux sons/systeme.\n",
    )

# double chemin : SD prioritaire, USB MSC en plan B
def usb_record_logical(self, take: int) -> str:
    return f"/usb/recordings/take_{take:04d}.wav"

def route_recording_multi(self, sd_present: bool, usb_present: bool, take: int) -> str | None:
    if sd_present:
        return self.sd_record_logical(take)
    if usb_present:
        return self.usb_record_logical(take)
    return None

StoragePolicy.usb_record_logical = usb_record_logical
StoragePolicy.route_recording_multi = route_recording_multi
