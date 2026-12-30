# rythmes — séquenceur de rythmes pour l'OP-1 (plugin kennel)

Un séquenceur de batterie qui arrive avec **32 barres déjà remplies** : 8 styles × 4 variations.
On choisit le style à l'encodeur bleu, chaque touche lance une variation, tout est calé sur le
tempo de la machine.

| Réglage | Geste |
|---|---|
| style | encodeur **bleu** (HOUSE, TECHNO, FUNK, TRAP, AFRO, LATIN, ELECTRO, BREAK) |
| variation | touches 1 à 4 (A à D) — chaque touche est un séquenceur |
| tenir la lecture | appui sur l'encodeur **bleu** (bascule) |
| swing | encodeur **vert** (0 à 100 %, appui = 50 %) |
| tenue des notes | encodeur **blanc** (5 à 100 %, appui = 70 %) |
| fills | encodeur **rouge** (0 à 3, appui = 0 : retour à la barre écrite) |

En mode batterie, les pistes visent les pads du kit standard : kick 1, snare 3, clap 6,
closed hat 9, open hat 11, tom bas 13 (clavier compté depuis 1). En mode synthèse, la même
grille joue une pentatonique : les rythmes deviennent des motifs mélodiques.

## Ce qui est prouvé, et comment

```bash
./build.sh test     # 476 contrôles de la grille, gcc natif, 0 échec
./build.sh check    # syntaxe du plugin contre les en-têtes du SDK (gcc -m32)
./rythmes_grid_test.exe --grid   # les 32 barres, lisibles
```

Le détail des barres est dans [`docs/RYTHMES-GRILLES.md`](../../docs/RYTHMES-GRILLES.md),
engendré par le binaire de test lui-même.

Ce qui **n'est pas** prouvé ici : aucun `.knl` n'a été produit (la chaîne `bfin-elf-gcc` n'est pas
sur GAMMA), donc rien n'a tourné sur l'appareil. Le jour où l'anneau est chargé, ce qui reste à
vérifier sur la machine est listé dans `docs/PLUGIN-RYTHMES.md`.

## Empaquetage

Le packer du SDK attend le dossier dans `synth_sdk/plugins/rythmes` :

```bash
cp -r plugins/rythmes "$SDK/plugins/"
python3 tools/kennel/pack.py "$SDK/plugins/rythmes" -o rythmes.knl --toolchain <bfin-elf>
```

Le `.knl` se copie ensuite dans `/yaffs2/plugins` de l'appareil (mode disque), comme tout plugin
du firmware Hundekraft. Rien ici ne flashe ni n'écrit dans la mémoire de l'OP-1.

## Licence

GPL-3.0-or-later avec la permission firmware OP-1, comme les plugins du SDK dont cette API
est issue. Copyright (C) 2026 Azoth.
