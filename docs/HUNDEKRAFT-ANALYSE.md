# Hundekraft : dépôt, format et build installé

Analyse faite le 2026-12-30 sur GAMMA. Sources : les clones git locaux, le firmware construit sur
le Bureau, et leurs fichiers de build. Aucune écriture sur l'appareil.

## Dépôts

| Dépôt | État local | Remarque |
|---|---|---|
| `Hundekraft/op1-workshop` | `main` @ `b4e7ce1` (le distant est à `72cbf4b`, clone en retard) | site + `catalog.json` + `base/manifest.json` + `variants/` + sources 3.0.x |
| `Hundekraft/op1-workshop` @ **v3.3.3** | clone superficiel séparé, `repos/Hundekraft_v3.3.3` (288 Mo) | manifest à jour : **2 patchés + 64 ajoutés** |
| `pcppcp/op1r` | `main` @ `6ce3511` | les `.op1p` de `data/plugins` sont des **SVG**, pas des binaires |

Tags disponibles : `v3.2.6`, `v3.3`, `v3.3.1`, `v3.3.2`, `v3.3.3`.
`git fetch` sur le clone existant échoue (`invalid index-pack output`) : d'où le clone superficiel
par tag, qui fonctionne.

## Le firmware construit (`hundekraft-3.3.3.op1`)

| Mesure | Valeur |
|---|---|
| Taille | 13 178 820 octets |
| SHA-256 | `f9bd095a6b9b74444c183021f89e7d5d3270924ab4597c0ec7783e6f3d6a918a` — identique à `output_sha256` du build |
| Entrée déclarée | `c5315218…` = le **2.46 stock** (celui qu'on a) |
| Conteneur | `op1-container`, CRC32 valide, **279 membres** |
| Contenu extrait | 267 fichiers |
| Vs 2.46 stock | **160 ajoutés · 2 modifiés · 105 identiques · 0 retiré** |
| Les 2 modifiés | `OP1_vdk.ldr` (core) et `content/op1_factory.db` |

Composition par extension :

| Type | Nombre | Où |
|---|---|---|
| `.svg` écrans | 125 | `content/display/` |
| `.knl` plugins kennel | **88** | `content/<id>.knl` |
| `.raw` presets | 40 | arborescence presets |
| `.opmod` mods op1r | **8** | `content/<id>.opmod` |
| `.db` | 4 | `content/` |
| `.ldr` | 2 | racine (`OP1_vdk.ldr`, `te-boot.ldr`) |

Point structurant : **les plugins voyagent dans `content/`**, pas dans `plugins/`. C'est cohérent
avec `kn_boot.c` (`DIR_CONTENT "/yaffs2/content"`), et c'est ce que fait leur assembleur.

## Le `build.json`

```json
product   : hundekraft 3.3.3   (slug hundekraft-3.3.3)
release   : id b975e5416d9c047f · op1r_commit 6b77bf3f… · experimental: true
            compiler "bfin-elf-gcc (GCC) 13.3.0"
upstream  : stock R246 · op1r kennel30-plugins · maiko "kennel utilities"
config_id : 204000000000007ff        (l'identifiant de la sélection)
config    : 4 synth (wavetable, taffy, pew, elg) · 2 fx (washer, snowglobe)
            4 utilitaires (scale, undo, file, naming) · preset_cap 1024 · hidden: ["grids"]
presets   : 443, répartis sur 22 moteurs (supersaw 12, … drift 27, mixtur 1), exceeds_cap false
```

Les presets sont aussi livrés à part : `hundekraft-3.3.3-<config>.presets.zip`, **445 entrées**
`synth/<moteur>/<nom>.aif`.

Note : `config_id` encode les choix ; deux builds avec les mêmes cases cochées donnent le même
identifiant, ce qui rend un firmware reconnaissable sans l'installer.

## Vérification contre leurs manifests

| Référence | Résultat | Lecture |
|---|---|---|
| `manifest.json` du clone 3.0 | **22/39** conformes, 17 écarts | normal : la base 3.0 décrit 37 écrans d'une autre génération |
| `manifest.json` du tag **v3.3.3** | **64/66** conformes, 2 écarts | les 64 fichiers ajoutés sont identiques au bit près |

Les **2 écarts du tag v3.3.3** sont précisément `OP1_vdk.ldr` et `content/op1_factory.db` : les deux
fichiers patchés, reconstruits pour **cette** configuration (10 plugins au lieu de la base complète).
Autrement dit : le firmware du Bureau vient bien de ce tag, et seul le cœur diffère — ce qui est
attendu, pas un défaut.

## Ce que l'application fait maintenant

- **détection du build** : un `<firmware>.op1` accompagné de son `.build.json` est reconnu, avec
  produit, version, `config_id`, nombre de plugins, presets, compilateur, commit op1r, et
  **vérification SHA-256 + taille** contre le manifest de build ;
- **catalogue** : schéma 1, familles, ids, marqueurs `0x5300..0x531f`, dépendances `needs` ;
- **manifest** : 2 patchés + 64 ajoutés comparés fichier par fichier après extraction temporaire ;
- **installation de plugin dans une étude** : la cible est désormais `content/`, comme leur
  assembleur, et non `plugins/`.

## Ce qui reste à couvrir

1. **`.opmod`** : les 8 mods op1r du build ne sont ni listés ni validés par l'atelier.
2. **`core_options`** (bit 64 « lander ») : affiché, pas interprété.
3. **presets** : le zip de 445 entrées n'a pas d'import guidé (moteur cible, collisions de noms).
4. **`hidden`** (`grids`) : la signification côté firmware n'est pas encore modélisée.
