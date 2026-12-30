# Convention des kits de batterie : où ils vivent, comment les adresser

**Campagne de récupération de kits, 2026-12-30.** Ce document donne la convention de
stockage des kits de batterie de l'OP-1 : les emplacements, les registres, les formats et
l'unité des positions — pour qu'un outil ou un séquenceur sache **où trouver un kit** et
**comment découper ses 24 tranches**, sans dépendre d'une supposition.

Mesures acoustiques des tranches (familles, fréquences, durées) : `docs/ETUDE-SONS-OP1.md`
(bibliothèque) et `docs/ETUDE-SONS-MACHINE.md` (les 19 kits de l'appareil). Ici on documente
le contenant, là le contenu.

## 1. Les deux formes d'un kit

| Forme | Où | Audio | Patch (positions des tranches) |
|---|---|---|---|
| **NAND** (contenu du firmware) | `content/audio/…` | `.raw`, PCM 16 bits LE mono 44,1 kHz, **sans en-tête** | JSON dans les bases SQLite |
| **Disque** (mode disque USB, `/drum/*.aif`) | fichiers `.aif`/`.aifc` | AIFF 16 bits mono 44,1 kHz | bloc `APPL` de signature `op-1`, même JSON |

Le même kit existe donc sous deux habillages : le `.raw` + registre SQLite est la forme
interne, le `.aif` est la forme transportable que l'appareil montre en mode disque. Le
JSON de patch est le même dans les deux (seul `drum_version` diffère : 1 dans les `.aif`
observés, 2 dans les bases du firmware 2.45).

## 2. Les trois endroits NAND

Dans tout `content/` (firmware 2.45, 2.46 et source Hundekraft vérifiés) :

| Dossier | Rôle | Contenu mesuré |
|---|---|---|
| `audio/drum/` | **les 8 slots chargés** du moteur DRUM | `drum_0.raw` … `drum_7.raw` |
| `audio/factory_drum/` | **les kits d'usine échantillonnés** | 14 fichiers `<nom>.raw`, un par kit |
| `audio/preset_drum/` | **les kits utilisateur** | vide dans tout le corpus (aucun kit enregistré) |

Preuves : `drum_0.raw` est identique octet à octet à `factory_drum/peek.raw` (md5), de même
`drum_2` = `awa beef`, `drum_4` = `neoprene`, `drum_5` = `acetate`, `drum_6` = `red maple`.
`drum_1.raw` et `drum_3.raw` font 1 058 400 octets = **exactement 529 200 échantillons =
12,000 s** : ce sont les kits `bronze` et `gallium` **rembourrés** à la taille du tampon
complet du moteur. Le slot 7 (`applefly`) est un kit `dbox` : son `.raw` ne porte pas de
tranches.

## 3. Les registres SQLite

| Base | Table | Lignes | Rôle |
|---|---|---|---|
| `op1.db` | `drum_slots` | 8 | le patch JSON chargé dans chaque slot (`id` 0-7 ↔ `audio/drum/drum_<id>.raw`) |
| `op1.db` | `drum_user` | 0 | kits utilisateur enregistrés (colonne `folder` : `drum` ou `dbox`) |
| `op1_factory.db` | `drum_presets` | 24 | **le catalogue d'usine complet** |
| `op1_factory.db` | `drum_types` | 1 | paramètres par défaut du moteur |

Les 24 kits d'usine (`drum_presets`, colonne `folder` = type de moteur) :

- **14 kits `drum`** (échantillonnés, un `.raw` chacun dans `factory_drum/`) :
  neoprene, gallium, electret, bronze, awa beef, allspice, tantalum, smartphone,
  red maple, polyimide, ghee, cork, acetate, peek.
- **10 kits `dbox`** (synthétiques, **pas d'audio**, table `dbox_data` 24 × 8) :
  applefly, cuckoos nest, dem drums, lo-fi, mat, nrm beats, opines, sub club,
  vox bass, whathump.

Les 8 slots d'usine (identiques dans 2.45, 2.46 et la source Hundekraft) :
`0=peek, 1=bronze, 2=awa beef, 3=gallium, 4=neoprene, 5=acetate, 6=red maple,
7=applefly (dbox)`.

## 4. Le patch JSON

Champs d'un kit `drum` (24 valeurs par table, une par pad) :

| Champ | Sens | Valeur neutre |
|---|---|---|
| `start[24]`, `end[24]` | bornes de la tranche du pad, en **ticks** (§5) | — |
| `pitch[24]` | accord fin du pad | 0 |
| `volume[24]`, `playmode[24]`, `reverse[24]` | réglages du pad | 8192 |
| `octave` | transposition du kit | 0 |
| `dyna_env`, `fx_*`, `lfo_*` | enveloppe et effets du kit | — |
| `name`, `type` (`drum`/`dbox`), `drum_version` | identité | — |

Un pad sans son a `end` ≤ `start` (mesuré : `end = start`), ou pointe sur la tranche d'un
autre pad — d'où le comptage des tranches **distinctes** dans l'étude des sons. Les
tranches ne sont pas forcément rangées dans l'ordre des pads : dans `bronze`, le pad 1
vit au milieu du fichier (`start[0]` = 139 273 972) et le pad 2 au début (`start[1]` = 0).
L'adressage est **par index de pad**, jamais par position dans le fichier.

Correspondance pad ↔ note MIDI (constat de la session rythmes, cf.
`docs/PLUGIN-RYTHMES.md`) : `pad + 0x35 + 12 × DRUM_OCT`, 24 pads. Aucune position de pad
n'est universelle d'un kit à l'autre — mesuré dans `docs/ETUDE-SONS-OP1.md`.

## 5. L'unité des positions : 2³¹ ticks pour 12,0 secondes

`start` et `end` sont des entiers sur l'espace d'adressage complet du moteur : **un tampon
de 12,0 s adressé sur 2³¹ ticks**. À 44 100 Hz :

```
1 échantillon = 2³¹ / 529 200 = 4057,98119 ticks
échantillons = ticks × 12,0 × 44100 / 2³¹        secondes = ticks × 12,0 / 2³¹
```

Preuves (mesures du 2026-12-30 sur le contenu 2.45) :

1. **Structurelle** : `drum_1.raw` et `drum_3.raw` = 1 058 400 octets = 529 200 échantillons
   = 12,000 s exactement — la taille du tampon complet. Les positions maximales observées
   (`end[23]` jusqu'à 1 980 655 981 dans un `.aif` de la bibliothèque) restent sous 2³¹.
2. **Acoustique** : dans `peek`, les 23 bornes `end[k]`/`start[k+1]` converties avec cette
   constante tombent **23/23** dans le silence qui sépare les tranches du `.raw`
   (amplitude < 200/32 768). L'écart mesuré entre deux tranches est de 4 058 ticks ≈ 1
   échantillon de silence.
3. **Par intersection** : la vraie constante doit satisfaire toutes les bornes de silence de
   5 kits à la fois ; l'intersection donne **u ∈ [4057,955 ; 4058,541]**, et 4057,98119 y
   entre.

**Correction d'une approximation antérieure** : « positions en trames en fixe 12.12 »
(diviser par 4096, cf. `docs/ETUDE-SONS-OP1.md`) est décalé de **−0,93 %** (4096 au lieu de
4057,98). L'écart est sans effet sur les classements de familles de l'étude des sons
(fréquences dominantes, durées — les tranches longues absorbent 1 %), mais il devient
faux dès qu'on adresse une tranche au près ou qu'on aligne deux kits. La convention
documentée ici : **× 12,0 s / 2³¹**, applicable au `.raw` comme au `.aif`.

## 6. Stabilité inter-firmwares

- Les **14 `.raw` d'usine sont identiques octet à octet** dans 2.45, 2.46 et la source
  Hundekraft (md5 comparés un à un).
- Les **8 slots sont identiques** dans les trois (`drum_slots` de chaque `op1.db`).
- Le corpus `patches/PERCU/02_ELECTRO_808_909/` contient déjà les 14 mêmes `.raw` d'usine
  (md5 identiques) : ces « kits de la campagne » sont donc des dumps du contenu d'usine.

Un séquenceur peut donc tabler sur ce socle : mêmes noms, mêmes tranches, mêmes
positions — quel que soit le firmware de la série 2.4x.

## 7. Récupérer un kit : `tools/op1kitdump.py`

```
python tools/op1kitdump.py --content <content> --list                  # inventaire
python tools/op1kitdump.py --content <content> --slot 0 --json kit.json
python tools/op1kitdump.py --content <content> --factory acetate --wav tranches/
python tools/op1kitdump.py --aif chemin/kit.aif --json kit.json --wav tranches/
```

Sortie normalisée : `name`, `type`, `drum_version`, `octave`, `source`, `audio`
(échantillons, octets), `position_unit` (constante ci-dessus), `slices[24]` — chaque tranche
avec `start`/`end` en ticks **et** en échantillons/seconde, `pitch`, `volume`, `playmode`,
`reverse`, `empty` — ou `dbox_data` pour un kit `dbox`. `--wav` écrit `pad-01.wav` …
`pad-24.wav` (les tranches qui dépassent le fichier sont coupées : le moteur adresse 12 s
entiers, le fichier peut être plus court).

Vérifié ce jour (contenu 2.45) : `peek` 24 tranches non vides, `acetate` 24 tranches /
10,65 s, `applefly` dbox sans tranches, `909_2728.aif` du corpus 24 tranches, export WAV
24 fichiers. Tests : `python tools/test_op1kitdump.py` (10 tests, kits synthétiques).

## 8. Ce qui reste ouvert

- **Nom des fichiers utilisateur** dans `preset_drum/` : `drum_user` et `preset_drum/`
  sont vides dans tout le corpus — le nommage ( `<nom>.raw` ? `<id>.raw` ?) est
  **HYPOTHÈSE** tant qu'un appareil réel n'a pas enregistré un kit.
- **Sémantique fine** de `playmode` et `pitch` (échelles exactes) : mesurable sur
  l'appareil, pas encore mesurée.
- **`drum_version` 1 vs 2** : le champ existe dans les deux formes sans différence de
  structure constatée ; à confirmer côté firmware si un outil doit écrire des kits.
