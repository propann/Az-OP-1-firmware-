# Audit complet du chantier OP-1 — 2027-01-01 — toutes les mesures de cette session

## 1. Dépôt git & remote

| Contrôle | Résultat |
|---|---|
| Branche | `feat/plugin-studio`, working-tree propre après commit des derniers artefacts de décompilation |
| Derniers commits locaux | `a83b13e` (audit décompilation), + commit de finalisation sauts hors fonction |
| Remote `propann/Az-OP-1-firmware-` branche `feat/plugin-studio` | ✅HEAD `c5f1a00` ; vérification par `get_file_contents` : `docs/AUDIT-DECOMPILATION-20270101.md`, `docs/VERIFICATION-EMULATION-20270101-SOIR.md`, `docs/ETAT-CHANTIER-20270101.md`, `tools/prepare_usb_key.sh` **présents et intégraux** |
| `main`, tags, `recovery/*`, upstream `op1emu/` | non modifiés (audit : upstream HEAD inchangé `2649570`, patches appliqués uniquement en copie jetable) |

## 2. Sécurité / contenus sensibles

Scan `git ls-files` sur `otp|nand|te-boot|*.ldr|*.key|*.cert|*.pem|.env|secret|dump` :
aucun fichier sensible tracké (seuls des noms d'outils/patches : `op1kitdump.py`, `dump-audio.mjs`, patch « tolerant-nand » — des outils, pas des dumps). ✅
OTP / dump NAND / te-boot.ldr / clés : jamais ouverts ni copiés. ✅

## 3. Patches op1emu (applicabilité)

Sur arbre **pristine** (`git archive HEAD` de l'upstream) :
- `git apply --check patches/op1emu-spi-sd-20270101.patch` → ✅ OK
- `git apply --check patches/op1emu-usb-record-20270101.patch` → ✅ OK

## 4. Tests hôte firmware SD/USB

`bash tools/run_sd_tests.sh` → RC=0, **`ALL SD TESTS OK`** ✅
(proto FAT16 5/5, 7 tests C hôte, simu WAV crc `9e545b90`, policy multi SD→USB, USB MSC `/usb`, patches présents)

## 5. Émulateur (copie jetable `/tmp/op1emu-run`)

- `ctest -R 'spi-sd|headless|register|dtest'` → **100% tests passed out of 4** ✅
- `./op1-usb-storage-test` → **OK** ✅
- `./op1-usb-record-test` → **OK (5044 octets, /usb/recordings/take_0001.wav)** ✅

## 6. Clé USB

`usb-op1.img` (512 Mo) : `fsck.vfat -vn` → **RC=0, image propre et vierge** (label `OP1USB` seul) ✅

## 7. Workbench — intégrité complète

`manifest.tsv` : **5798/5798 entrées vérifiées** (taille + SHA-256 recalculés fichier par fichier, 0 incorrect, 0 manquant) ✅

## 8. Décompilation (audit séparé, voir `AUDIT-DECOMPILATION-20270101.md`)

sha256 entrées = rapport ✅ ; 4788/4788 fonctions C ✅ ; 798/798 blocs, 23 314 335 o mappés ✅ ;
reproductibilité ok ✅ ; hundekraft bcore==Ghidra ✅ ; statut `ok_with_limits` confirmé ✅

## Verdict global

| Domaine | Statut |
|---|---|
| Code firmware stockage (hôte) | ✅ 100 % vert |
| Émulation op1emu patché (SD/USB) | ✅ 100 % vert |
| Clé USB préparée | ✅ vierge, fsck propre |
| Décompilation officielle + hundekraft | ✅ structurellement complète, auditée |
| Dépôt local + remote | ✅ propre, synchronisé, sans contenu sensible |
| Workbench | ✅ 5798/5798 intègres |
| 🔶 Reste | test hardware réel (USB trappe OTG pin4 ID→GND / SD interne), aucun flash |
