"""Vérifie un plugin kennel comme le test du SDK, mais pour un seul plugin.

Le test du SDK (`ext/kennel/tools/kennel/test_plugin_format.py`) empaquette **tous** les plugins de
`synth_sdk/plugins`, ce qui prend des minutes ; ici on empaquette un seul dossier, on le relocalise
aux deux bases du test et on compare octet pour octet avec un lien `bfin-elf-ld` : image, entrée,
écran et bss à zéro.

    PATH=/opt/bfin-elf/bin:$PATH python3 tools/verify_knl.py --sdk /root/op1/hundekraft-3.3.3-src/ext/kennel/synth_sdk synth_sdk/plugins/rythmes

Sortie : les mesures du `.knl` (taille, sections, relocations, imports), une ligne par base, et le
code retour 1 si une comparaison échoue. Le `.knl` est écrit à côté (`--out`) : rien n'est envoyé à
la machine.

La chaîne `bfin-elf` n'existe pas sur GAMMA (voir `docs/TOOLCHAIN.md`) : ce script tourne sur la
machine Linux qui la porte. GPL-3.0-or-later avec la permission firmware OP-1.
"""
import argparse
import json
import sys
import tempfile
from pathlib import Path

BASES = (0x0299F000, 0x02A40000)
IMPORT_BASE = 0x01E00100
BASE_LD = """SECTIONS {{
  . = {base:#x};
  .text : {{ *(.text .text.*) }}
  .rodata ALIGN(4) : {{ *(.rodata .rodata.*) }}
  .data ALIGN(4) : {{ *(.data .data.*) }}
  .bss ALIGN(4) : {{ *(.bss .bss.*) }}
  /DISCARD/ : {{ *(.comment) *(.note .note.*) *(.eh_frame) }}
}}
"""


def load_sdk(sdk):
    sdk = Path(sdk)
    sys.path.insert(0, str(sdk.parent / 'tools' / 'kennel'))
    import pack                                                     # noqa: E402
    import reloc                                                    # noqa: E402
    return pack, reloc, sdk


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument('plugin', nargs='?', default=None, help='dossier du plugin (défaut : SDK/plugins/rythmes)')
    ap.add_argument('--sdk', default='/root/op1/hundekraft-3.3.3-src/ext/kennel/synth_sdk')
    ap.add_argument('--out', default=None, help='où écrire le .knl (défaut : à côté du plugin)')
    args = ap.parse_args(argv)

    pack, reloc, sdk = load_sdk(args.sdk)
    plugin = Path(args.plugin) if args.plugin else sdk / 'plugins' / 'rythmes'
    out = Path(args.out) if args.out else plugin.parent.parent / (plugin.name + '.knl')

    _gcc, ld = pack.find_toolchain()

    def tools_bin(name):
        """Le binaire binutils voisin de bfin-elf-ld (objcopy, nm)."""
        return str(Path(ld).with_name('bfin-elf-' + name))

    failures = []
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        meta = json.loads((plugin / 'plugin.json').read_text())
        objs = pack.compile_plugin(plugin, work)
        ro = pack.link_relocatable(objs, work / 'plugin.ro')
        data, info = pack.pack(meta, Path(ro).read_bytes(), plugin)
        out.write_bytes(data)
        print(f'plugin     {meta["name"]} ({plugin.name})')
        print(f'knl        {len(data)} octets -> {out}')
        for key in ('text', 'rodata', 'data', 'bss', 'relocs'):
            if key in info:
                print(f'{key:<10} {info[key]}')

        p = reloc.parse(data, api_version=pack.api_version())
        exports = {n: IMPORT_BASE + 0x40 * i for i, n in enumerate(p['imports'])}
        for base in BASES:
            img = reloc.relocate(p, base, exports)
            script = work / f'base_{base:x}.ld'
            script.write_text(BASE_LD.format(base=base))
            elf, binf = work / f'ref_{base:x}.elf', work / f'ref_{base:x}.bin'
            defsyms = [f'--defsym={n}={a:#x}' for n, a in exports.items()]
            pack.run([ld, '-T', str(script), ro, *defsyms, '-o', str(elf)])
            pack.run([tools_bin('objcopy'), '-O', 'binary', '-j', '.text', '-j', '.rodata',
                      '-j', '.data', str(elf), str(binf)])
            ref = binf.read_bytes()
            syms = {}
            for line in pack.run([tools_bin('nm'), str(elf)]).splitlines():
                parts = line.split()
                if len(parts) == 3:
                    syms[parts[2]] = int(parts[0], 16)
            ok = True
            if len(img) != p['load_size']:
                failures.append(f'{base:#x}: load_size {len(img)} != {p["load_size"]}')
                ok = False
            if p['image_size'] - len(ref) > 3:
                failures.append(f'{base:#x}: image {p["image_size"]} vs ld {len(ref)} (écart > 3)')
                ok = False
            if img[:len(ref)] != ref:
                diff = next((i for i in range(min(len(ref), len(img))) if img[i] != ref[i]), None)
                failures.append(f'{base:#x}: premier octet différent à {diff}')
                ok = False
            entry = syms.get('_' + meta['symbol'])
            if entry is None or base + p['entry_offset'] != entry:
                failures.append(f'{base:#x}: entrée {base + p["entry_offset"]:#x} != ld {entry and hex(entry)}')
                ok = False
            if meta.get('screen'):
                scr = syms.get('_' + meta['screen']['symbol'])
                if scr is None or base + p['screen_offset'] != scr:
                    failures.append(f'{base:#x}: écran désaligné')
                    ok = False
            if any(img[p['image_size']:]):
                failures.append(f'{base:#x}: bss non nul')
                ok = False
            print(f'base {base:#x}  image {p["image_size"]:>6}  ld {len(ref):>6}  '
                  f'entrée {base + p["entry_offset"]:#x}  -> {"OK" if ok else "ÉCHEC"}')

    if failures:
        print('\nÉCHECS')
        for f in failures:
            print('  ' + f)
        return 1
    print('\nRÉSULTAT  toutes les comparaisons passent')
    return 0


if __name__ == '__main__':
    sys.exit(main())
