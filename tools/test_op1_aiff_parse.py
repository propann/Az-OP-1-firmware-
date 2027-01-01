#!/usr/bin/env python3
"""Parseur AIFF indépendant (pur Python) : vérifie un fichier .aif généré par le writer C.
Usage: test_op1_aiff_parse.py [fichier.aif]  (défaut /tmp/test_op1_aiff.aif)
Vérifie: FORM/AIFF, COMM (canaux, trames, 16 bits, taux 80-bit == 44100), SSND (offset/block 0),
échantillons 16 bits big-endian. Exit non nul si invalide."""
import struct, sys
path = sys.argv[1] if len(sys.argv) > 1 else '/tmp/test_op1_aiff.aif'
data = open(path, 'rb').read()
assert data[0:4] == b'FORM' and data[8:12] == b'AIFF', 'magic FORM/AIFF'
assert struct.unpack('>I', data[4:8])[0] == len(data) - 8, 'taille FORM'
pos, chunks = 12, {}
while pos + 8 <= len(data):
    cid = data[pos:pos+4]; csize = struct.unpack('>I', data[pos+4:pos+8])[0]
    chunks[cid] = data[pos+8:pos+8+csize]; pos += 8 + csize + (csize & 1)
comm = chunks[b'COMM']
ch, frames, bits = struct.unpack('>hIh', comm[0:8])
exp = struct.unpack('>H', comm[8:10])[0]
mant = struct.unpack('>Q', comm[10:18])[0]
rate = mant * 2.0 ** (exp - 16383 - 63)
ssnd = chunks[b'SSND']
off, blk = struct.unpack('>II', ssnd[0:8])
assert off == 0 and blk == 0, 'SSND offset/blockSize'
assert bits == 16, '16 bits'
assert abs(rate - 44100) < 0.01, f'taux {rate}'
samples = struct.unpack('>%dh' % frames, ssnd[8:8+frames*ch*2])
print(f'AIFF parse OK: canaux={ch} trames={frames} bits={bits} rate={rate:.1f} max={max(samples)}')
print('test_op1_aiff_parse OK')
