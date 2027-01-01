# Démo — voir l'émulateur OP-1 fonctionner — 2027-01-01

![bannière démo](assets/demo-banner-20270101.png)

Trois captures réelles de l'émulateur **op1emu** (ADSP-BF524 émulé) en train de faire
tourner du code OP-1 : firmware officiel R246 (capture upstream MIT), hundekraft et
te-boot (nos ateliers). Voir `docs/assets/README.md` pour la provenance de chaque image.

## Run frais headless (aucun fichier sensible)

`tools/demo_emulation.sh` construit un **LDR synthétique** (boucle infinie
`jump.s -2` à `0xFFA00000`), boote l'émulateur en `--headless --deterministic` sur une
NAND vide en snapshot, puis exécute un script de commandes. Log : `docs/assets/demo-run-20270101.log`.

```bash
tools/demo_emulation.sh /tmp/op1emu-run/build/op1emu /tmp/demo.log
```

Extrait du log (run du 2027-01-01 23:49 UTC, RC=0) :

```text
[info] Headless mode: commands from script.txt
[info] NAND flash image opened read-only (snapshot mode; guest writes will be discarded)
keys → a3 a3# a4 … play rec … (tous les boutons OP-1 listés)
[info] Headless input queued: tap play
[info] Headless input queued: tap rec
[info] Stopping CPU thread... / CPU thread exiting   (arrêt propre)
```

→ L'émulateur boote, décode et exécute le LDR, la file d'événements clavier fonctionne
(`keys`, `tap play`, `tap rec` acceptés), le CPU s'arrête proprement. **Aucun OTP /
NAND réel / te-boot.ldr utilisé** : l'émulateur crée lui-même un `otp.bin` synthétique
et la NAND absente est lue comme effacée en mode snapshot.

## Captures écran (assets)

| Image | Contenu |
|---|---|
| `assets/emulateur-firmware-officiel.png` | vrai firmware OP-1 booté dans op1emu (upstream, MIT) |
| `assets/emulateur-hundekraft-atelier.png` | hundekraft à l'UI dans notre atelier |
| `assets/emulateur-teboot-atelier.png` | te-boot dans notre atelier |
| `assets/demo-banner-20270101.png` | bannière composite (PIL) |

Note : la commande `screenshot` headless exige une frame complète (PPI configuré par le
firmware) ; avec un LDR nu aucune frame n'est produite, d'où l'utilisation des captures
réelles ci-dessus + le log du run synthétique.

## Dans notre application (Electron)

L'app du dépôt (`electron/emulator.cjs`) embarque le module wasm d'op1emu (45 Mo) et le
démarre à la demande depuis `OP1_EMU_DIR` (NAND 528 Mo + LDR + OTP de la machine) dans un
processus fils Node dédié. Lancement manuel uniquement, jamais au démarrage.
