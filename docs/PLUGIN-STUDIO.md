# Studio plugins OP-1

Onglet **Studio plugins** de l'atelier : catalogue, création, écran, vérification et
préparation. Le module métier est dans `src/studio/`, testé par **71 tests unitaires**
(`vitest`). Rien n'exécute de plugin, rien ne flashe, rien ne sort du navigateur sans
action explicite.

## Ce que l'outil sait faire

| Onglet | Capacité réelle | Ce qu'il ne fait pas |
|---|---|---|
| Bibliothèque | convertit le catalogue local (351 entrées, 5 instantanés) en entrées de flux ; lit un flux JSON distant borné, sur liste d'hôtes fermée | télécharger un paquet de plugin, l'installer, l'exécuter |
| Créer | génère un squelette constructible : `plugin.json` conforme, source C, SVG d'écran vide, README avec la commande de packaging | compiler (le compilateur n'est pas dans le navigateur) |
| Écran | canevas 320 × 160 au pixel, outils pixel/trait/rectangle/remplissage/gomme, annuler, grille, zone sûre, export SVG compatible R246 et en-tête C | éditer du texte (police non embarquée), importer un PNG |
| Vérifier un `.knl` | relit l'en-tête de 144 octets, recalcule le CRC32, contrôle le sous-ensemble SVG, les tailles et les tables | exécuter, certifier « installable » |
| Préparer | plan ordonné en 6 étapes, blocages (arène, dépendances, conflits) et réserves (empreinte absente, arène inconnue) | mesurer la mémoire réellement libre du firmware |

## Sources vérifiées (et non supposées)

Tout le format vient du SDK Hundekraft 3.3.3 (`source/hundekraft-3.3.3-source.tar.gz`,
révision `72cbf4b8`), jamais d'une reconstitution :

- `ext/kennel/docs/plugin-format.md` — en-tête de 144 octets, magic `KNPL`, CRC32,
  règles de nommage, SVG en tête de fichier, chunks d'art par panneau ;
- `ext/kennel/synth_sdk/kennel/kn_load.c` — `header_offset()` : l'en-tête est à
  l'offset 0, **ou après le SVG** et ses chunks, aligné sur 4 ;
- `ext/kennel/synth_sdk/kennel/kn_boot.c` — `svg_err()` : seules les commandes
  **M L H V C S Z** sont acceptées et aucun nombre ne peut porter **plus de 4
  décimales** (au-delà, le parseur panique et l'OP-1 se fige) ;
- `ext/kennel/docs/screen-art.md` — canevas logique **320 × 160**, panneaux
  400 × 200 (défaut), 376 × 188 (C2/B), 320 × 156 (8 bits), et la marge basse de l'OLED ;
- `ext/kennel/synth_sdk/display/pixel_svg.py` — rectangles disjoints, un seul `M`/`Z`
  par tracé ;
- palette encodeurs et zone sûre 8/8/16/8 : tokens publics du *OP-1 Design Kit*
  (squarewave-studio, brouillon v0.2.0) — utilisés comme repères, pas comme vérité firmware.

## Garde-fous

- Aucun paquet n'est téléchargé : le catalogue ne contient que des liens.
- Un flux distant n'est lu que sur `github.com`, `api.github.com`,
  `raw.githubusercontent.com`, `oplug1.dev`, en https, sans identifiants, sans `..`,
  borné à 256 Kio et 400 entrées.
- Un `.knl` n'est lu qu'en mémoire, borné à 512 Kio ; les erreurs sont explicites,
  jamais corrigées en silence (le loader du firmware fait de même).
- Les sommes de mémoire sont **déclarées** : ni l'allocation réelle, ni la mémoire
  noyau, ni l'alignement ne sont mesurés. L'outil ne rend aucun verdict
  d'installabilité.

## Vérifier

```bash
npm run test        # 258 tests, dont 71 sur src/studio
npm run lint        # tsc --noEmit
npm run build
```

Le squelette généré se compile ensuite avec la chaîne décrite dans
`docs/TOOLCHAIN.md` :

```bash
python3 tools/kennel/pack.py synth_sdk/plugins/<id> -o <id>.knl --toolchain <chaîne bfin-elf>
```

## Limites connues

- Pas d'outil texte : la police de l'OP-1 n'est pas embarquée, et les libellés d'un
  écran se dessinent de toute façon au runtime par les helpers natifs du SDK.
- Pas d'import PNG/SVG : la chaîne du SDK (`art_trace.py`, `svgart.py`) reste la
  référence pour tracer une artwork ; l'atelier part du pixel.
- Un seul calque, une seule couleur : l'OP-1 est monochrome côté écran logique.
- Le canevas n'est pas persisté : recharger la page efface le dessin.
