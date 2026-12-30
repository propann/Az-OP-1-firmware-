# Le firmware OP-1 tourne dans l'émulateur

> Résultat mesuré le 2026-12-30 sur GAMMA. **Le firmware 2.45 complet démarre dans `op1emu`**,
> charge son contenu d'usine depuis le NAND, anime son interface en continu, et **l'écran
> réagit aux touches**. Les deux blocages de la feuille de route (`MT29F4G08: Unknown command
> 0x50` et « prouver l'effet du MIDI ») sont levés.

## Correction d'une fausse piste

Les captures précédentes « R. 00241 » ne montraient **pas** le firmware : c'est le menu du
`te-boot` patché de Tolsi, qui affiche la version du firmware inscrite dans le NAND. Le
firmware n'avait jamais tourné avant cette session. Les preuves ci-dessous passent par le LDR
du firmware en clair, booté directement — sans te-boot.

## La chaîne de boot qui fonctionne

| Élément | Fichier | Rôle |
|---|---|---|
| Module wasm | `op1emu-web.mjs` (158 942 o) + `.wasm` (45 589 737 o) + `.deferred.wasm` (29 078 128 o) | notre build patché (voir ci-dessous), `emu/test-050/` |
| LDR | `boot245.ldr` (2 171 560 o) = `firmware/op1_245/OP1_vdk.ldr` | **le firmware 2.45 en clair** (0 bloc chiffré), booté directement |
| NAND | `nand245.bin` (553 648 128 o) | NAND provisionné : contenu d'usine 2.45 écrit en YAFFS2 (11 826 pages, bloc 132) |
| OTP | `otp.bin` (8 192 o) | dump Tolsi **avec ECC recalculé** (voir ci-dessous) |
| Boot ROM | `bootrom.bin` (32 768 o) | inchangée |

Tout est dans `emu/test-050/` (bac à sable de preuve). Le NAND utilisé est toujours
`nand.bin` (copie de `nand245.bin` — le script l'exige à cette taille exacte). Le lancement :

```bash
cd emu/test-050
node boot.mjs --ldr boot245.ldr --frames 40 --guest-seconds 2 --out prov245.png
# touche envoyée à 5 s de temps invité (t1 = bank 3, pin 6) :
node boot.mjs --ldr boot245.ldr --tap t1 --tap-at 5 --guest-seconds 7 --out tap1.png
```

Un boot LDR est bien plus lent en temps réel qu'en temps invité : mesuré, **2 s invitées ≈ 58 s
réelles** (29×) pour les 40 frames de `prov245.png` — vérifié en rejouant la commande ci-dessus,
qui régénère un PNG **identique au bit près** (SHA-256 `accf780d…`, émulateur déterministe).

## Les trois problèmes qui bloquaient, et leur correction

### 1. `MT29F4G08: Unknown command 0x50` — corrigé et compris

`0x50` est émis par la **Boot ROM ADI** (auto-détection NAND petites pages, cf. EE-344) puis
par te-boot. Une MT29F4G08 grande page l'ignore physiquement ; mais l'émulateur empoisonnait
son état machine et gelait la lecture. Correctif dans `src/peripheral/MT29F4G08.cpp` :

- `case 0x50` traité comme un READ STATUS (la Boot ROM attend un octet lisible) ;
- les commandes inconnues ne remettent plus `addressCycle` à 0 inconditionnellement ;
- toute commande inconnue est ignorée avec un avertissement et un historique des 64 derniers
  événements NAND (ring buffer `TraceOp`/`TraceDump`).

### 2. L'OTP sans ECC — la vraie raison du « 0xD8 non programmé »

La Boot ROM **vérifie le ECC Hamming de chaque page OTP**. Notre `otp.bin` reconstruit depuis
le dump texte de Tolsi n'avait pas de pages ECC (0xE0-0xFF) : statut d'erreur, et te-boot en
déduisait que la page 0xD8 n'était pas programmée. Correction : ECC recalculé avec la formule
`OTP::CalculateEcc` de l'émulateur (page P → page ECC `0xE0 + P/8`, slot `P % 8`, u16 =
`lo | hi << 8`), écrit dans `emu/otp.bin` (sauvegarde `otp.bak-20261230-avant-ecc`). La page
0xD8 relit `01 00…` avec ECC `0x83` en slot 0 : **le firmware démarre sans intervention**.

### 3. Le NAND « formaté vide » — le firmware bouclait sur le montage YAFFS

Le dump Tolsi est un firmware 2.41 formaté vide : le firmware bootait mais bouclait
indéfiniment sur le montage YAFFS (`long245.log`). Correction : NAND provisionné avec le vrai
contenu d'usine 2.45, construit avec `mkyaffs2` (compilé pour Windows dans
`~/.cache/yaffs2utils/`) depuis `content/` extrait de l'archive d'usine, injecté par
`tools/provision_nand.py` de l'émulateur (correctif : séquence YAFFS2 par bloc acceptée au lieu
d'être rejetée).

## Preuves mesurées

| Preuve | Fichier | Mesure |
|---|---|---|
| Splash du firmware | `d245.png` | écran affiche `2.45` au boot |
| UI animée en continu | `prov245.png` | 40 frames sur 2 s de temps invité, contenu différent à chaque frame |
| **Touche → écran** | `tap1.png` | après `--tap t1` à 5 s : 6 246 pixels allumés (7,8 %) vs 4 396 (5,5 %) avant, SHA-256 différents (`accf780d…` → `cf59cc6c…`) ; l'écran passe d'un motif répété à une interface structurée (boîtes arrondies, icônes, barre de défilement, barre d'état) |

La touche `t1` est une touche du clavier musical (bank 3, pin 6 dans `gui/ui.json`) : le
firmware l'a traitée et a changé d'écran. C'est le chemin exact qu'empruntera le MIDI.

## Le correctif complet

`patches/op1emu-050-tolerant-nand-et-windows.patch` (5 fichiers, s'applique sur `op1emu`
`build-main` @ 2649570) :

| Fichier | Correctif |
|---|---|
| `src/peripheral/MT29F4G08.cpp` | `0x50` = READ STATUS, commandes inconnues tolérées + trace 64 événements |
| `src/cpu/twi.cpp` | journal I2C par périphérique (`OP1EMU_I2C_TRACE`), pour lire l'expander clavier |
| `src/cpu/otp.cpp` | journal des lectures de pages OTP |
| `web/tools/split-module.mjs` | compatibilité Windows (`fileURLToPath`, `pathToFileURL`) — le POST_BUILD échouait sinon avec `ERR_INVALID_MODULE_SPECIFIER` |
| `tools/provision_nand.py` | séquence YAFFS2 multi-blocs acceptée |

La copie de travail patchée est `patches/op1emu-build/` (branche `build-main`, build complet
dans `build-wasm/`, rebuild incrémental ~2-3 min).

## Recommander l'émulateur sous Windows

Le build web exige la chaîne épinglée par `bcore` — **pas** l'emsdk 7.0.5 de `emu/emsdk` :

```bash
# chaîne : ~/.cache/bcore-wasm/ (emsdk 4.0.9 + LLVM 23.1.2) — ext/bcore/tools/wasm/setup.sh
export EMSDK=/c/Users/azoth/.cache/bcore-wasm/emsdk-4.0.9; source $EMSDK/emsdk_env.sh
NODEBIN=$(cygpath -m "$(command -v node)")
LLVMDIR=$(cygpath -m /c/Users/azoth/.cache/bcore-wasm/llvm-23.1.2/lib/cmake/llvm)
FATFS=$(cygpath -m /c/Users/azoth/.cache/fatfs-src)   # ff16.zip téléchargé à la main

emcmake cmake -S . -B build-wasm -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DLLVM_DIR="$LLVMDIR" -DCMAKE_CROSSCOMPILING_EMULATOR="$NODEBIN" \
  -DFETCHCONTENT_SOURCE_DIR_FATFS="$FATFS"
cmake --build build-wasm --target op1emu-web -j 8
node web/tools/split-module.mjs build-wasm/web "$(cygpath -m $EMSDK/upstream/bin/wasm-split.exe)"
```

## Dans l'application (mesuré le 2026-12-30)

Le firmware 2.45 tourne désormais **dans l'onglet Écran de l'atelier** :

```bash
OP1_EMU_DIR=C:/Users/azoth/PROJETS/OP1/emu/test-050 OP1_EMU_LDR=boot245.ldr npm run desktop
# puis « démarrer l'émulateur » dans l'onglet Écran
```

Sans `OP1_EMU_LDR`, l'atelier boote `boot.ldr` (te-boot) du dossier — le comportement
d'origine est inchangé. Mesuré en vérification sans fenêtre (`OP1_SMOKE=1 OP1_EMU_TEST=1`) :
**132 images** reçues, écran final **5 540 pixels allumés (6,9 %)** avec barre de texte et
interface structurée — l'UI animée du firmware, pas le menu te-boot. La régression du mode
officiel est vérifiée (te-boot : images reçues, exit 0).

### Pourquoi un processus Node fils (et non un fil d'exécution)

Le V8 d'Electron 33 crashe en natif sur ce module : tas vivant à ~1,1 Go puis
`JavaScript heap out of memory` — deux fois le RSS total du même boot sous Node 26
(539 Mo). Reproduit avec le module monolithique et avec `--liftoff-only` ; le module
officiel, lui, tient dans le fil. L'émulateur tourne donc dans un **processus `node` fils**
(JSON sur stdio), ce qui lui donne le V8 de Node **et** isole l'atelier : un crash de
l'émulateur ne tue plus l'application. `node` doit être sur le `PATH` (ou `OP1_EMU_NODE`
pointe dessus) ; les frames transitent en base64, ~160 Ko par image à 12/s.

Crochets de vérification : `OP1_EMU_TEST=1` (démarre l'émulateur, attend `OP1_EMU_FRAMES`
images — défaut 3 — ou `OP1_EMU_WAIT_MS` ms, écrit la dernière image en PNG via `OP1_EMU_SHOT`
et le rapport dans `smoke.json`), `OP1_EMU_KEEP=1` (laisse tourner), `OP1_EMU_LDR` (loader),
`OP1_EMU_DIR` (dossier), `OP1_EMU_NODE` (binaire node), `OP1_EMU_DIAG` (journal tas du fils).

## Ce qui reste hors de portée

- **L'identification des écrans** : les captures prouvent le changement d'écran, mais le
  décodeur de police ne reconnaît pas encore les glyphes de tous les écrans du firmware.
- **L'audio émulé** n'est pas prouvé (critère de `EMULATION_STATUS.md`).
- **Le clavier dans l'app** : les touches arrivent au firmware par `op1_key` (preuve
  headless `tap1.png`), mais le parcours complet depuis l'onglet Écran reste à vérifier.
- **L'hybride 2.46** (`analysis/OP1_vdk_246_hybridL1.ldr`) **crashe** — `Data alignment fault
  PC=01a9c554 ADDR=818181a1` sur les tranches incertaines (pattern 0x81). Réservé à
  l'analyse, ne pas l'utiliser pour booter.
- **Aucune écriture sur l'appareil** : pas de flash, pas d'écriture OTP. L'OTP corrigé est
  celui de l'émulateur uniquement.

## Reproduire

Les binaires (572 Mo + 553 Mo de NAND) ne sont pas dans le dépôt. En plus de la recette
précédente (module officiel, dump Tolsi), il faut :

1. construire l'émulateur patché (chaîne ci-dessus) et copier
   `op1emu-web.mjs/.wasm/.deferred.wasm` dans `emu/test-050/` ;
2. copier `firmware/op1_245/OP1_vdk.ldr` en `boot245.ldr` ;
3. provisionner `nand245.bin` : `python tools/provision_nand.py …` (mkyaffs2 sur le `content/`
   d'usine 2.45, injecté au bloc 132 du NAND) ;
4. recalculer l'ECC OTP (`OTP::CalculateEcc`, layout ci-dessus) dans `otp.bin` ;
5. lancer les deux boots de preuve ci-dessus.
