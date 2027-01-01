#!/usr/bin/env bash
# Démo headless de l'émulateur op1emu — aucun fichier sensible requis.
# Construit un LDR synthétique (boucle infinie à 0xFFA00000), boote l'émulateur
# en --headless --deterministic sur une NAND vide (snapshot), exécute un script
# de commandes (keys / tap play / tap rec), capture le log.
# Usage: tools/demo_emulation.sh [chemin/build/op1emu] [sortie.log]
set -euo pipefail
OP1EMU=${1:-/tmp/op1emu-run/build/op1emu}
LOG=${2:-/tmp/op1-demo-run.log}
WORK=$(mktemp -d /tmp/op1-demo-XXXX)
mkdir -p "$WORK/gui"
ln -sf "$(dirname "$OP1EMU")/../gui/ui.json" "$WORK/gui/ui.json" 2>/dev/null || true
cd "$WORK"
python3 - <<'PY'
import struct
BFLAG_FIRST=0x4000; BFLAG_FINAL=0x8000; BASE=0xFFA00000
loop=struct.pack('<H', 0x27FF)*4          # jump.s -2 : boucle infinie
hdr=struct.pack('<IIII', BFLAG_FIRST|BFLAG_FINAL, BASE, len(loop), 0)
open('demo.ldr','wb').write(hdr+loop)
PY
cat > script.txt <<'EOS'
keys
wait 1500
tap play 100
wait 800
tap rec 100
wait 800
quit
EOS
"$OP1EMU" missing.nand demo.ldr --nand-snapshot --headless --deterministic --input-script script.txt 2>&1 | tee "$LOG"
echo "démo terminée, log: $LOG (workdir: $WORK)"
