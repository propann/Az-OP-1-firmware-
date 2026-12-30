# Corpus de firmwares — dissection

Relevé le 2026-12-30, en lecture seule, avec `tools/op1lab.py` (inspect / unpack / compare).
Aucun fichier n'a été flashé ni déposé sur un appareil.

## Inventaire

| Fichier | Taille | Membres | Format | CRC32 | SHA-256 (16) |
|---|---|---|---|---|---|
| `firmware/op1_245.op1` | 13 027 720 | **120** | `op1-container` | valide | `d499f6a72dee13c9` |
| `firmware/op1_246.op1` | 13 039 128 | **117** | `op1-container` | valide | `c5315218f825f143` |
| `firmware/NOTRE_FIRMWARE_1/op1_246.op1` | 12 141 323 | **117** | `op1-container` | valide | `bf253bf798b3d08f` |

Les trois sont des conteneurs LZMA-ALONE (en-tête `5d 00 00 80 00`), avec un CRC32 recalculé par
`op1lab` à l'inspection.

## 2.45 → 2.46 : ce que la version change vraiment

Extraction des deux versions, puis comparaison fichier par fichier :

```
changed : OP1_vdk.ldr            (le core, seul fichier modifié)
removed : content/.DS_Store, content/audio/.DS_Store, content/display/.DS_Store
unchanged : 106
added : aucun
```

- **120 − 3 = 117 membres** : l'écart de nombre de membres entre 2.45 et 2.46 vient uniquement de
  trois fichiers `.DS_Store` (déchets macOS) supprimés du conteneur ;
- le contenu musical et l'écran n'ont **pas** bougé : 106 fichiers identiques un à un ;
- la mise à jour 2.46 est donc **un nouveau core** `OP1_vdk.ldr` posé sur la même base de contenu.

## `NOTRE_FIRMWARE_1/op1_246.op1` : une copie retouchée

Comparaison avec le 2.46 officiel :

```
changed : content/display/tape.svg, content/op1_factory.db
unchanged : 105
added / removed : aucun
```

C'est un 2.46 modifié sur deux fichiers (l'écran de la bande et la base factory), repacké : le
fichier est **898 Ko plus petit** que l'original alors que le contenu est identique — la
recompression LZMA change la taille, pas les fichiers. C'est exactement ce que produit notre
onglet Étude.

## Hundekraft 3.x : le firmware le plus avancé du corpus

`repos/Hundekraft_op1-workshop/base/manifest.json` :

| Élément | Valeur |
|---|---|
| Titre | « OP-1 R246 custom firmware (synth SDK) » |
| Base | `op1_246.op1`, SHA-256 `c5315218…` — **le stock officiel** |
| Fichiers patchés | `OP1_vdk.ldr` → `890f1b66…` · `content/op1_factory.db` → `94f4e2e0…` |
| Fichiers ajoutés | 37 |
| Inserts | `OP1_vdk.ldr.insert.bin` 158 760 o · `content_op1_factory.db.insert.bin` 14 336 o |
| Plugins fournis | 54 `.knl` par variante (`variants/7ff`, `variants/100000000000007ff`) |
| Poids des plugins | 1 661 828 o au total · min 584 o · max 305 032 o |
| Écrans | `base/files/content_display_*.svg` (un SVG par plugin) |

D'après son manifest, ce firmware ajoute : moteurs de synthèse avec écrans propres (supersaw,
fmbell, granular), écran iter lab, tape echo + clouds granular FX, quad LFO, séquenceur euclidien
6 slots, mode contrôleur OP-Z (`F0 00 20 76 00 01 03 F7`).

Autrement dit : ce n'est pas un firmware « plus récent » que 2.46, c'est **2.46 + un core patché +
des plugins**. Le core est le seul endroit où se joue la version.

## Ce que l'atelier en fait

- onglet **Firmware → Corpus local** : chaque `.op1` de l'espace est inspecté (taille, membres,
  CRC32, SHA-256) et affiché ;
- **comparer deux versions** : extraction des deux dans `study/.compare-<stamp>`, puis `compare`
  fichier par fichier ; la carte de résultat donne ajoutés / retirés / modifiés / identiques avec
  les 20 premiers chemins ;
- l'onglet **Étude** reprend l'arbre extrait pour remplacer un fichier puis reconstruire, ce qui est
  la mécanique même de `NOTRE_FIRMWARE_1`.

## Prochaines prises rapides, dans l'ordre de valeur

1. **Lire la version du core** dans `OP1_vdk.ldr` (chaîne de version ou empreinte connue) pour
   afficher « ce firmware est un 2.46 » sans comparaison manuelle.
2. **Catalogue des plugins** d'un firmware extrait : id, taille, CRC, écran SVG associé.
3. **Diff visuel** : afficher le SVG `content/display/<plugin>.svg` de part et d'autre plutôt que
   seulement le nom du fichier modifié.
4. **Empreinte du core** (SHA-256 de `OP1_vdk.ldr`) comme identité : le manifest Hundekraft donne
   déjà `890f1b66…`, ce qui permettrait de reconnaître un firmware patché à l'ouverture.
