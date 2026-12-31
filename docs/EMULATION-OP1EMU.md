# Le firmware OP-1 tourne dans l'émulateur

> Résultat mesuré le 2026-12-30 sur GAMMA. **Le firmware 2.45 complet démarre dans `op1emu`**,
> charge son contenu d'usine depuis le NAND, dessine son interface — **dans l'atelier comme en
> headless**. Le blocage NAND (`MT29F4G08: Unknown command 0x50`) est levé. **Les touches
> atteignent le firmware** (soirée du 2026-12-30 : trois défauts MCP23017 corrigés selon
> l'audit, temporisation des taps réparée — voir « Le clavier ») : l'interruption cascade
> jusqu'à l'ISR, le firmware lit la touche pressée, et l'écran change au tap `synth`.
> **L'audio sort** : la note jouée (`synth` puis `c4`) est dans le flux SPORT — attaque au
> bon instant, enveloppe, série harmonique d'un do (voir « L'audio sort »).
> **Le 2.46 et Hundekraft atteignent leur UI** sur machine au calme (voir leur section).

## Correction d'une fausse piste

Les captures précédentes « R. 00241 » ne montraient **pas** le firmware : c'est le menu du
`te-boot` patché de Tolsi, qui affiche la version du firmware inscrite dans le NAND. Le
firmware n'avait jamais tourné avant cette session. Les preuves ci-dessous passent par le LDR
du firmware en clair, booté directement — sans te-boot.

## Le firmware 2.46 / Hundekraft : blocs chiffrés, déchiffrés (2026-12-30 soir)

Le 2.45 boote, le 2.46 double-faute (`CEC: double fault at 0x01000a74`) — **Hundekraft aussi**,
puisque sa base est R246. La cause : les blocs L1 du 2.46 portent les drapeaux
`BFLAG_CALLBACK|BFLAG_INDIRECT` (0x2400) que le 2.45 n'a pas — **46 blocs chiffrés XTEA**.
La Boot ROM les déchiffre via le callback `0xFFA1007E` de te-boot stage-1 ; le chargeur de
l'émulateur écrit le texte chiffré tel quel, le CPU exécute du chiffré → double fault.

La carte empirique (diff 2.46 vs 2.45, bloc à bloc) montre le chiffre exact : **les 8 premiers
octets de chaque tranche de 24**, alignés **par bloc** (p0 = 0 — le modèle de
`sualk/op1-decryptor` était le bon ; le « flux continu » de `docs/BOOT.md` §4, lu dans la
décompilation, ne se produit pas). Hors fenêtre, les octets du 2.46 sont identiques au 2.45 en
clair — c'est l'oracle qui a servi à valider la clé.

La clé vient de l'OTP (ligne `!0xd0` du dump Tolsi) : `c78a072a70a862345921a081159ce97b`,
quatre u32 pris **dans l'ordre affiché** (groupes d'octets permutés — le Blackfin lit les mots
OTP inversés). Validée à **31/40 fenêtres exactes** contre le 2.45 en clair.

`tools/ldr_decrypt.py` (dans le hub OP-1) déchiffre et retire les drapeaux, en recollant la
somme d'en-tête :

```bash
cd PROJETS/OP1
python -I tools/ldr_decrypt.py c78a072a70a862345921a081159ce97b \
  firmware/NOTRE_FIRMWARE_1/SOURCE_MODIFIEE/OP1_vdk.ldr emu/test-hk/boot-hk.ldr
```

Résultat mesuré : le 2.46 **et** Hundekraft démarrent (plus de double fault), le splash se
dessine. Le NAND de Hundekraft se provisionne depuis son `content/` avec le même outil que le
2.45 (`tools/provision_nand.py --content-dir …`, bloc 132 — 0,5 s).

**Ils atteignent leur UI (mesuré le 2026-12-30 soir, machine au calme)** : à 2,5 s invité le
Hundekraft rend 53 frames et son écran fait 5 847 px allumés répartis sur toute la largeur
(l'accueil, même gabarit que le 2.45 : 6 246 px) — contre 390 px pour le splash. Le blocage
« splash à 12 s » des runs précédents n'est **pas** une propriété du firmware : il est
**sporadique et sensible à la charge**. Trois runs bloqués ce soir-là tournaient avec un run
op1emu zombie de 11 h de CPU et des builds en parallèle ; machine nettoyée, six runs
d'affilée (245, 246, HK × NAND 245/HK, vieux et nouveau wasm) progressent tous normalement.
Le forum amont rapporte la même classe de blocages écran noir chez des utilisateurs —
lancer les boots sur une machine au calme et ne pas conclure d'un seul run bloqué.

## Le banc de firmwares (cases à cocher, à la op1-workshop)

L'onglet *Écran* propose la liste de ce qu'on peut booter : cochez, démarrez, regardez. Les
entrées vivent dans `emu/profiles.json` (hors dépôt, propre à la machine) :

```json
[
  { "id": "hk", "label": "Hundekraft — NOTRE_FIRMWARE_1", "note": "…",
    "dir": "test-hk", "ldr": "boot-hk.ldr" },
  { "id": "stock245", "label": "Firmware usine 2.45", "note": "…",
    "dir": "test-050", "ldr": "boot245.ldr" },
  { "id": "teboot", "label": "te-boot (menu de diagnostic)", "note": "…",
    "dir": ".", "ldr": "boot.ldr" }
]
```

Chaque profil hérite du dossier d'émulation (`OP1_EMU_DIR`, sinon l'espace de l'app) : `dir`
relatif, `ldr` nom du loader, disponibilité vérifiée (fichiers, taille exacte du NAND). Le
bouton « démarrer l'émulateur » boote le profil coché ; en vérification sans fenêtre,
`OP1_EMU_PROFILE=hk` démarre ce profil via le crochet `OP1_EMU_TEST`. Une case cochée en
exclut une autre : on ne boote qu'un firmware à la fois.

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
```

Attention : le boucle de `boot.mjs` s'arrête à la première des deux bornes — `--frames`
(défaut **3**) ou `--guest-seconds` (défaut 20). Pour atteindre 5 s de temps invité, il faut
un `--frames` élevé (les frames affluent à ~20/s invité au boot) — sinon le run s'arrête à
3 frames (0,77 s) et un `--tap` programmé à 5 s **ne part jamais**. (C'est ainsi que l'ancienne
« preuve » `tap1.png` avait été mal étiquetée.)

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
| UI dessinée en continu | `prov245.png` | 40 frames sur 2 s de temps invité, contenu différent à chaque frame |
| Firmware dans l'app | `app-fw245.png` | 132 images sous Electron sans fenêtre, écran final 5 540 px structuré |

> **Correction du 2026-12-30 (soir)** : ce document affirmait « touche → écran prouvé » sur la
> base de `tap1.png` (6 246 px vs 4 396 px). **C'était faux** : la comparaison n'était pas
> contrôlée (deux instants différents du boot, sans run témoin). Les expériences contrôlées
> ci-dessous montrent que le firmware **ne voit pas** les touches.

## Le clavier : les touches atteignent le firmware (corrigé le 2026-12-30 soir)

> Historique : l'expérience A/B ci-dessous (début de soirée) mesurait « l'écran ne bouge
> pas » — juste, à l'époque. Deux causes se cumulaient : les trois défauts du modèle
> MCP23017 (audit `docs/AUDIT-EMULATION-BF524-2026-12-30.md`) et une temporisation de tap
> fausse dans nos harnais. Corrigés tous les deux, la chaîne complète vit — preuves en
> fin de section.

Expérience A/B en harnais (processus fils, `boot245.ldr`, émulateur déterministe) :
`t1` (bank 3, pin 6) pressé à ~5,1 s invité, relâché 150 puis 600 ms plus tard ; écran haché
avant puis après ; **run témoin sans touche** :

| Run | Touche | Écran avant (5,1 s) | Écran après (~8,6 s) |
|---|---|---|---|
| t1, 150 ms | appuyée-relâchée | `a9aa6ed5…` (5 207 px) | `a9aa6ed5…` — identique |
| t1, 600 ms | appuyée-relâchée | `a9aa6ed5…` (5 207 px) | `a9aa6ed5…` — identique |
| tape (3,4), 150 ms | appuyée-relâchée | `a9aa6ed5…` (5 207 px) | `a9aa6ed5…` — identique |
| **témoin** | aucune | `a9aa6ed5…` (5 207 px) | `a9aa6ed5…` — identique |

La touche est **délivrée** au cœur (`tap bank=3 pin=6 à 5,27 s invitées` dans le journal du
fils, événements `op1_key` confirmés), mais l'écran ne bouge pas plus que dans le run témoin.

**Pourquoi (trace I2C, mesurée)** : à l'exécution, le firmware ne lit en boucle que deux ports
d'expander — `0x27` GPIOA (reg `0x09`) et `0x20` GPIOB (reg `0x12`), toutes les ~9 ms invitées.
Les puces `0x21`-`0x26` — où vivent les touches du clavier (`t1` = bank 3 = `0x23`) — ne sont
**jamais relues après l'init** : elles sont armées en interruption (GPINTEN écrit au boot), et
le firmware attend leurs **INT** pour relire INTCAP/INTF. Après un tap, **aucune lecture
d'INTCAP/INTF n'a lieu** : l'interruption n'arrive pas jusqu'à lui.

Le chaînon manquant est côté émulateur : `cpu.cpp` câble les INTA des expanders vers l'expander
2 puis une porte OU vers le port G du Blackfin, mais ce câblage est **un FIXME deviné en
amont** (« figure out how gpio2 INTA and gpio0 INTA are connected to portG #0 »). Le clavier
fonctionne dans te-boot (qui **sonde** directement les puces — preuve : le menu navigue), pas
dans le firmware (qui ne s'appuie **que** sur les interruptions).

**Ce qu'il faut faire** : instrumenter la chaîne INT (`SetPinInput` → INTF/INTCAP →
`ForwardConnections` → porte OU → Port G0 → SIC) pour trouver où le signal meurt, puis corriger
le câblage dans `src/cpu/cpu.cpp` et reconstruire le module wasm.

En attendant, tout ce qui passe par les touches — le MIDI de l'app vers le firmware, les
preuves d'interaction — reste **non prouvé** pour le firmware (il l'est pour le menu te-boot).

### Fait : la chaîne vit, du press à l'écran (2026-12-30 soir)

L'instrumentation demandée ci-dessus a été faite (`ForwardInterrupt` journalise chaque INT ;
`op1_pc()` exporte le PC du guest). Le signal ne mourait pas dans le câblage `cpu.cpp` —
le câblage deviné est bon — mais **dans le modèle de puce MCP23017** : les trois défauts
prouvés par l'audit (BANK=1 mal décodé, ODR inversé, INTCAP n'acquittant pas) cassaient la
cascade dès le premier étage. S'y ajoutait une **temporisation de tap fausse dans nos deux
harnais** : `op1_key(bank, pin, pressed, delayMs)` prend un délai **relatif** (« après le
prochain regard du CPU ») ; `boot.mjs` et `electron/emulator-worker.cjs` lui passaient
l'horloge invité courante — le tap atterrissait 3,5 s invité **après** la fin du run.
Les « touches délivrées mais sans effet » du paragraphe précédent n'ont donc jamais
touché une puce.

Après les correctifs (patch `a17ca22`, wasm reconstruit), boot 2.45, `--tap t1` à 3,5 s
invité, machine au calme — mesuré dans le journal :

1. `MCP23: INTA ACTIVE` — le press arme l'interruption de l'expander de t1 ;
2. cascade immédiate `MCP22: INTA ACTIVE` (l'expander collecteur voit son entrée 0 tomber) ;
3. **l'ISR du firmware lit** : `I2C read @0x22 : fe` (INTF/INTCAP — bit 0 bas = l'entrée de
   cascade), puis `I2C read @0x23 : bf` — **bit 6 bas = T1 pressée** ; l'acquittement
   (lecture GPIO/INTCAP, défaut 3 corrigé) repasse les INT au repos, le release les réarme ;
4. au tap `synth` (bank 3, pin 2), **l'écran change** : 1 050 px concentrés (l'écran
   synth) contre 6 246 px pleins (l'accueil) pour le run témoin sans touche.

Le firmware voit donc les touches par la voie interruptions — comme sur l'appareil — et le
MIDI de l'app vers le firmware a maintenant un chemin prouvé jusqu'à l'ISR. Reste à
vérifier chaque geste (un tap simple peut être ignoré selon l'écran — l'amont documente le
même comportement) et à brancher le banc de l'atelier sur ce chemin.

### L'audio sort : la note jouée est dans le flux (2026-12-30, tard)

`boot245.ldr`, `--seq synth,c4 --seq-at 3,5 --seq-gap 2` (les deux taps atterrissent,
harnais corrigé), 10 s invité, machine au calme — le module livre le SPORT en float32
stéréo (`onAudio`), accumulé au lieu d'être jeté (`emu/test-pc/dump-audio.mjs`) :

- **Le flux démarre au press de synth** : premier échantillon à 3,502 s invité — l'instant
  du tap. 287 682 frames sur 6,52 s.
- **Silence absolu jusqu'à la note** : RMS 0,00000 sur 0→2,00 s dans le flux (le moteur
  synth stream son silence), puis **attaque à 2,10 s** — c4 a été pressée à 2,05 s dans le
  flux (5,55 s invité), pic RMS à 2,20 s, décroissance 2,30→2,50 s. Une enveloppe de note.
- **C'est un do** : Goertzel sur la fenêtre de la note — fondamentale 130,81 Hz dominante
  (puissance 1 418), puis 261,6 (385), 392,4 (268), 523,2 (239) : la série harmonique
  1×/2×/3×/4× d'un do à 130,8 Hz — le c4 joué une octave dessous (réglage d'octave du
  préset synth d'usine). Pas du bruit : une note du moteur synth du firmware.

La chaîne fonctionnelle complète est donc prouvée : boot → interface → touche → INT →
écran synth → note → **audio sortant**. `emu/test-pc/note.wav` (575 364 échantillons,
6,52 s) en garde l'écoute.

### Ça marche dans l'atelier (l'app), audio compris (2026-12-30, nuit)

Le banc de l'onglet Écran exécute la même chaîne **dans notre logiciel** — preuve par le
smoke automatique (`OP1_SMOKE=1`, fenêtre cachée) : profil `stock245` coché, 250 images
rendues, tap `synth` (bank 3, pin 2) à la 200ᵉ image, et l'écran **a changé dans la
fenêtre de l'atelier** : empreinte avant `a9aa6ed5…` (5 207 px allumés = l'accueil) →
après `8b54e53b…`/`19c94c21…` (972-976 px = l'écran synth). Capture :
`emu/test-050/app-synth-tap.png`.

**Le SPORT est câblé jusqu'aux haut-parleurs du panneau** : le worker attache l'anneau
(20 ms) et expédie le float32 stéréo par salves (~100 ms invité) sur le même chemin que
les images (worker → processus principal → `emulator:audio` → `onEmulatorAudio`) ; le
panneau le planifie sur un `AudioContext` 44,1 kHz, repris au clic « démarrer
l'émulateur » (le geste utilisateur l'autorise). L'état affiche le flux : « N salve(s)
SPORT ». Preuve du transport (`tools/test-worker-audio.mjs`) : worker seul, boot, tap
synth à 61 images → **11 salves, 50 700 frames SPORT cumulées** sur stdout.

### Vitesse : où on en est vraiment

Le « 10× ralenti » de la journée était **le boot** (l'orage de compilation JIT : ~50-90 s
réels pour les premières secondes invité). En **régime établi**, mesuré sur 30 s invité
(machine calme, points tous les 200 tranches de 100 ms) :

| Réglage | Guest par 20 s réels | Facteur |
|---|---|---|
| par défaut (tier froid seul) | 10,4 puis 13,0 s | 1,92× puis 1,54× |
| **tier chaud** (`op1_tiering(100,0)` + pipeline léger, activé dans le worker) | 14,5 s | **1,38×** |

Le tier chaud coûte un boot un peu plus long (recompilations tier-1) et gagne ~10 % en
régime établi. Conséquence pour le son : le SPORT coule à ~73 % du temps réel — la note
sort **à la bonne hauteur, par tronçons** (la file du panneau se vide entre deux salves) ;
à 1× elle serait continue. Le chemin vers le temps réel : le binaire natif (le build
profilage est Linux-only ; un build natif Windows simple n'a jamais été essayé) et la
puissance machine.

## Le correctif complet

`native/patches/op1emu-050-tolerant-nand-et-windows.patch` (7 fichiers, s'applique sur `op1emu`
`build-main` @ 2649570 — commité aussi dans la copie de travail `patches/op1emu-build/`
@ `b4a2c44` puis `a17ca22`) :

| Fichier | Correctif |
|---|---|
| `src/peripheral/MT29F4G08.cpp` | `0x50` = READ STATUS, commandes inconnues tolérées + trace 64 événements |
| `src/cpu/twi.cpp` | journal I2C par périphérique (`OP1EMU_I2C_TRACE`), pour lire l'expander clavier |
| `src/cpu/otp.cpp` | journal des lectures de pages OTP |
| `src/peripheral/mcp230xx.cpp` | conforme DS20001952D : BANK=1 décale le port B de 0x10 (pointeur séquentiel 0x0A→0x10), ODR actif **bas** (INTPOL ignoré), GPIO **ou** INTCAP acquittent ; journal `MCPxx: INTA/B ACTIVE/repos` |
| `web/src/op1_web.cpp` | export `op1_pc()` : le PC du guest au point de rendement (échantillonnage des blocages) |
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

- **L'identification des écrans** : le décodeur de police ne reconnaît pas encore les glyphes
  de tous les écrans du firmware.
- **L'audio émulé** n'est pas prouvé (critère de `EMULATION_STATUS.md`).
- **Les touches vers le firmware** : délivrées au cœur, mais le firmware ne les voit pas —
  la chaîne INT des expanders doit être corrigée dans op1emu (voir « Le clavier »). Le MIDI
  de l'app et le clavier jouable restent sans effet sur le firmware **jusqu'à cette
  correction** ; ils fonctionnent dans le menu te-boot.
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
