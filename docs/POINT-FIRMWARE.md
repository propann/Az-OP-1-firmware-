# Point complet : ce qu'on peut faire avec un firmware OP-1

État au 2026-12-30, sur GAMMA. Chaque ligne vient d'un fichier réel : le 2.46 stock, le 2.45, notre
reconstruction, et le `hundekraft-3.3.3.op1` installé sur l'appareil (279 membres).

## 1. Anatomie d'un firmware

```
op1_246.op1  (13 039 128 o · LZMA-ALONE · tar · CRC32)
└── racine /yaffs2/
    ├── OP1_vdk.ldr       2 701 104 o  le core ADI LDR (06 50 9a ad …)
    ├── te-boot.ldr         261 604 o  le bootloader
    └── content/
        ├── op1.db, op1_factory.db, kerntable.db, tape.db   SQLite 3
        ├── display/*.svg      125 écrans (sous-ensemble M L H V C S Z)
        ├── *.knl               88 plugins : 29 binaires KNPL + 59 XML/SVG (op1r)
        ├── *.opmod              8 mods op1r (magie OPMD, v1)
        ├── audio/…            presets et samples .raw
        └── …
```

**Le point qui casse les habitudes** : l'extension ne dit pas le format. Mesuré sur leur build :
88 `.knl` = 29 `KNPL` + 59 XML/SVG, et les `.op1p` de op1r sont eux aussi du SVG.

## 2. Matrice : format par format

Légende : **Fait** = dans l'app et vérifié · **Partiel** = lu mais pas validé/écrit · **Absent**.

| Format | Ce qu'on peut en faire | État | Preuve / limite |
|---|---|---|---|
| `.op1` (conteneur) | inspecter (membres, CRC32, LZMA, taille), extraire, reconstruire, comparer, diffé | **Fait** | 117 membres, CRC valide ; aller-retour 107/107 fichiers identiques |
| `OP1_vdk.ldr` (core) | identifier par SHA-256, nommer 2.45/2.46/Hundekraft, remplacer dans une étude | **Partiel** | empreinte 2.46 `f79d299f…` = manifest Hundekraft ; exécution impossible (voir §5) |
| `te-boot.ldr` | extraire, remplacer | **Partiel** | jamais exécuté, jamais modifié |
| `content/*.knl` KNPL (29) | valider en-tête, id, type, marqueur, écran SVG, taille ≤ 512 Kio ; installer dans `content/` | **Fait** | `knlFormat.ts` + 18 tests ; installation d'étude vérifiée |
| `.knl` XML/SVG op1r (59) | reconnaître le type, ne pas prétendre le valider comme du KNPL | **Partiel** | badge `op1r-xml` ajouté ; pas de validation de schéma |
| `.opmod` (8) | reconnaître `OPMD` v1, tailles 2 872–34 728 o | **Absent** | aucune lecture de champs, aucun contrôle |
| `display/*.svg` (125) | afficher sur écran 320 × 160, choisir par firmware | **Fait** | 61 écrans listés sur un 2.46, rendu vérifié |
| `.raw` presets | — | **Absent** | 443 presets déclarés au build.json, zip de 445 entrées `synth/<moteur>/<nom>.aif` |
| `.db` (SQLite ×4) | — | **Absent** | `kerntable.db` 4 096 o, `op1.db` 37 888 o, `op1_factory.db` 121 856 o, `tape.db` 4 096 o |
| `catalog.json` (Hundekraft) | valider schéma 1, familles, ids, marqueurs `0x5300..0x531f`, dépendances | **Fait** | 4 synth · 2 fx · 4 util · 46 op1r |
| `base/manifest.json` | vérifier un firmware fichier par fichier | **Fait** | 64/66 conformes sur le tag v3.3.3 ; 2 écarts = fichiers patchés |
| `*.build.json` | produit, version, config_id, plugins, presets, compilateur, SHA entrée/sortie | **Fait** | `f9bd095a…` conforme, config `204000000000007ff` |
| `.op1p` | accepter comme plugin (taille ≤ 512 Kio) | **Partiel** | contenu réel = XML/SVG, pas de parseur |

## 3. Fonctions possibles sur un firmware, par nature

| Fonction | Faisable ? | Comment | État |
|---|---|---|---|
| Lire la version réelle | oui, indirectement | empreinte du core comparée aux connues | **Fait** (2.45, 2.46, patché Hundekraft) |
| Remplacer un écran | oui | éditer `content/display/<id>.svg` puis repack | **Fait côté outil** (remplacer un fichier d'étude) |
| Ajouter/retirer un plugin kennel | oui | `content/<id>.knl` + repack | **Fait côté outil**, non testé sur appareil |
| Remplacer le core | oui | `OP1_vdk.ldr` d'une autre version | **Partiel** : mécanique OK, compatibilité non prouvée |
| Modifier les bases | risqué | `content/*.db` = SQLite 3 | **Absent** : schéma non documenté ici |
| Ajouter des presets | oui (par l'appareil) | zip → `synth/<moteur>/*.aif` sur la partition utilisateur | **Absent** |
| Changer le layout du loader | oui | `plugins/` **et** `content/` sont lus (`kn_boot.c`) | **Fait** : on écrit dans `content/` |
| Installer sur l'appareil | dépôt de fichier oui, flash non | copie `.op1` à la racine, puis menu de démarrage | **Partiel** : dépôt vérifié sur volume factice, jamais sur l'appareil |
| Prouver un comportement identique | **non** | il faudrait PPI + NAND dans QEMU, ou l'appareil | **Absent** (voir §5) |

## 4. Ce que le firmware ne permet pas (mesuré)

- **Pas de plugins par le disk mode** : la partition exposée ne contient que `album/ drum/ synth/
  tape/` ; `/yaffs2/plugins` et `/yaffs2/content` restent invisibles.
- **Pas de lecture de version en disk mode** : aucun `.ldr` n'est monté.
- **Pas de `.op1` installable sans l'appareil** : le déclenchement du menu de démarrage n'est pas
  documenté dans nos sources et n'a jamais été observé ici.

## 5. Émulation : où on en est vraiment

| Brique | État |
|---|---|
| QEMU `op1-bf524` (DELTA) | exécute des instructions Blackfin, charge des LDR — **pas d'affichage, ni NAND, ni DMA, ni audio** |
| Émulateur TypeScript du dépôt | CPU + bus + MMIO, mais firmware de test (`diagnostic_bf524_243.ldr`), pas l'OS |
| `OledDisplay` (Laboratoire Matériel) | canvas décoratif piloté par React, pas la mémoire de l'appareil |
| Onglet **Écran** de l'atelier | rend le **contenu réel** `content/display/*.svg`, sans exécution |

Conclusion : aucune brique ne permet aujourd'hui d'affirmer « ça se comportera pareil sur l'OP-1 ».
La seule preuve valable reste l'appareil.

## 6. Prochaines fonctions, par rapport valeur / effort

| Priorité | Fonction | Effort | Ce que ça débloque |
|---|---|---|---|
| 1 | **`.opmod`** : lire la magie, la version, les longueurs, lister les mods d'un firmware | faible | reconnaître 8 mods dans le build, éviter de les traiter comme des `.knl` |
| 2 | **Presets** : importer le zip 445 entrées vers `synth/<moteur>/` | moyen | installer 443 presets sans passer par l'appareil |
| 3 | **Bases SQLite** : lire noms et entrées de `op1.db` / `op1_factory.db` | moyen | voir les presets d'usine, préparer des remplacements |
| 4 | **Écran éditable** : modifier un SVG dans l'atelier puis repack | moyen | créer un écran de plugin sans SDK |
| 5 | **PPI + NAND dans QEMU** | élevé | un vrai framebuffer, donc un début de preuve d'exécution |
| 6 | **SysEx devupd** | élevé | installer plugins et firmware sans disk mode |

Les quatre premières tiennent dans l'atelier actuel ; les deux dernières demandent un chantier
d'ingénierie séparé, avec des jalons vérifiables (frame produite, trame acceptée).

Sur le point 6, le **transport est fait** : `src/studio/devupd.ts` fabrique les messages, suit les
réponses, repart de l'octet confirmé et attend la touche (`COMMIT` 9) ; 11 tests le vérifient
contre un appareil simulé, et les trames sont comparées à `tools/op1push.py` du SDK. Il reste à le
brancher sur le port MIDI de l'interface et à faire l'essai sur l'appareil : voir
`docs/INSTALLATION-SYSEX.md`.

## 7. État de l'atelier, en une ligne

Lecture, dissection, comparaison, vérification et préparation : **fait et vérifié**. Écriture sur
l'appareil : **dépôt de fichier seulement**. Exécution fidèle : **non**, et rien dans l'interface ne
prétend le contraire.
