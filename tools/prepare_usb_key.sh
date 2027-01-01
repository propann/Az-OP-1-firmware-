#!/usr/bin/env bash
# Prépare une image FAT32 "clé USB OP-1" VIERGE (tout est effacé).
# Usage: tools/prepare_usb_key.sh /chemin/usb-op1.img [taille ex: 512M] [--dirs]
#
# - par défaut : image neuve, AUCUN contenu (mkfs.vfat neuf = tout est effacé),
#   seul le label volume OP1USB est présent
# - option --dirs : recrée à la racine les dossiers LFN recordings / exports / samples,
#   chacun avec un cluster alloué (2 FATs à jour) contenant les entrées "." et ".."
# - vérifie avec fsck.vfat -vn (exit non nul si l'image n'est pas propre)
set -euo pipefail
IMG=${1:-/tmp/usb-op1.img}
SIZE=${2:-512M}
WITH_DIRS=0
for a in "$@"; do [ "$a" = "--dirs" ] && WITH_DIRS=1; done
rm -f "$IMG"
truncate -s "$SIZE" "$IMG"
mkfs.vfat -F 32 -n OP1USB "$IMG" >/dev/null
if [ "$WITH_DIRS" = 1 ]; then
python3 - "$IMG" <<'PY'
import struct, sys
img = sys.argv[1]
EOC = 0x0FFFFFFF
with open(img, 'r+b') as f:
    boot = f.read(512)
    bps       = struct.unpack_from('<H', boot, 11)[0]
    spc       = boot[13]
    reserved  = struct.unpack_from('<H', boot, 14)[0]
    nfats     = boot[16]
    fat_size  = struct.unpack_from('<I', boot, 36)[0]
    root_cluster = struct.unpack_from('<I', boot, 44)[0]
    cluster   = spc * bps
    fat_off   = reserved * bps
    data_start = (reserved + nfats * fat_size) * bps
    root_off  = data_start + (root_cluster - 2) * cluster

    # --- charge les FAT ---
    f.seek(fat_off)
    fat = bytearray(f.read(fat_size * bps))
    def fat_get(c):
        return struct.unpack_from('<I', fat, c * 4)[0] & 0x0FFFFFFF
    def fat_set(c, v):
        off = c * 4
        old = struct.unpack_from('<I', fat, off)[0]
        struct.pack_into('<I', fat, off, (old & 0xF0000000) | (v & 0x0FFFFFFF))
    def alloc_cluster():
        total = (len(fat) // 4)
        for c in range(2, total):
            if fat_get(c) == 0:
                fat_set(c, EOC)
                return c
        raise SystemExit('plus de cluster libre')
    def write_fats():
        for i in range(nfats):
            f.seek(fat_off + i * fat_size * bps)
            f.write(bytes(fat))

    # --- entrée 8.3 + checksum LFN ---
    def short_name(name):
        base, _, ext = name.upper().partition('.')
        if len(base) > 8:
            base = base[:6] + '~1'
        return (base.ljust(8) + ext.ljust(3)).encode('ascii')
    def checksum(sn):
        s = 0
        for c in sn:
            s = (((s & 1) << 7) + (s >> 1) + c) & 0xFF
        return s
    def lfn_entries(longname, cs):
        chars = list(longname) + [chr(0)]
        n = (len(chars) + 12) // 13
        out = []
        for i in range(n, 0, -1):
            seq = i | (0x40 if i == n else 0)
            chunk = chars[(i - 1) * 13: i * 13]
            chunk = chunk + [chr(0xFFFF)] * (13 - len(chunk))
            u = b''.join(c.encode('utf-16-le') for c in chunk)
            e = bytearray(32)
            e[0] = seq
            e[1:11] = u[0:10]
            e[11] = 0x0F
            e[12] = 0
            e[13] = cs
            e[14:26] = u[10:22]
            e[26:28] = b'\x00\x00'
            e[28:32] = u[22:26]
            out.append(bytes(e))
        return out
    def dir_cluster_entries(self_cluster, parent_cluster):
        # parent = racine => ".." avec cluster 0 (convention FAT, attendu par fsck.fat)
        def dot(name, clus):
            e = bytearray(32)
            e[0:11] = name
            e[11] = 0x10
            struct.pack_into('<H', e, 20, (clus >> 16) & 0xFFFF)
            struct.pack_into('<H', e, 26, clus & 0xFFFF)
            return bytes(e)
        return dot(b'.          ', self_cluster) + dot(b'..         ', parent_cluster)
    def update_fsinfo():
        # FSInfo (secteur BPB_FSInfo=48) + sauvegarde (BkBootSec=50 + FSInfo) : free_count / next_free
        tot_sec = struct.unpack_from('<I', boot, 32)[0] or struct.unpack_from('<H', boot, 19)[0]
        data_sec = reserved + nfats * fat_size
        n_clusters = (tot_sec - data_sec) // spc          # clusters réels du data area
        fsinfo_sec = struct.unpack_from('<H', boot, 48)[0]
        bkboot = struct.unpack_from('<H', boot, 50)[0]
        free = sum(1 for c in range(2, 2 + n_clusters) if fat_get(c) == 0)
        nxt = next((c for c in range(2, 2 + n_clusters) if fat_get(c) == 0), 0)
        for sec in (fsinfo_sec, bkboot + fsinfo_sec):
            f.seek(sec * bps)
            fs = bytearray(f.read(bps))
            if fs[0:4] == b'RRaA':
                struct.pack_into('<I', fs, 488, free)
                struct.pack_into('<I', fs, 492, nxt)
                f.seek(sec * bps)
                f.write(bytes(fs))

    # --- trouve la première entrée libre du répertoire racine (en gardant le label volume) ---
    f.seek(root_off)
    root = bytearray(f.read(cluster))
    pos = 0
    while pos + 32 <= len(root) and root[pos] != 0x00:
        pos += 32
    assert pos + 32 <= len(root), 'répertoire racine plein'

    for name in ['recordings', 'exports', 'samples']:
        c = alloc_cluster()
        # écrit le cluster du dossier avec "." et ".."
        f.seek(data_start + (c - 2) * cluster)
        f.write(dir_cluster_entries(c, 0) + bytes(cluster - 64))
        # entrée courte + LFN dans le root
        sn = short_name(name)
        cs = checksum(sn)
        se = bytearray(32)
        se[0:11] = sn
        se[11] = 0x10
        struct.pack_into('<H', se, 20, (c >> 16) & 0xFFFF)
        struct.pack_into('<H', se, 26, c & 0xFFFF)
        blob = b''.join(lfn_entries(name, cs)) + bytes(se)
        root[pos:pos + len(blob)] = blob
        pos += len(blob)

    f.seek(root_off)
    f.write(bytes(root))
    write_fats()
    update_fsinfo()
print('dossiers ajoutés: recordings exports samples (clusters alloués, FAT x2, . et .. présents)')
PY
else
echo "image vierge (tout effacé), label OP1USB uniquement"
fi
if command -v fsck.vfat >/dev/null; then
    fsck.vfat -vn "$IMG" > /tmp/op1-fsck.out 2>&1 || { tail -20 /tmp/op1-fsck.out; echo "ERREUR: image non propre"; exit 1; }
    tail -3 /tmp/op1-fsck.out
fi
echo "USB image prête: $IMG"
