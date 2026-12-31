# rythmes — séquenceur de rythmes pour l'OP-1 (plugin kennel)

Un séquenceur de batterie qui arrive avec **1 488 barres déjà remplies** : 62 styles × 24 variations,
une par touche du clavier.
On choisit le style à l'encodeur vert ; en mode batterie, chaque touche du clavier lance une
barre, tout est calé sur le tempo de la machine.

| Réglage | Geste |
|---|---|
| style | encodeur **vert** — 62 styles ; le potentiomètre à l'écran montre où l'on est |
| sauter 5 styles | **Shift + appui bleu** (+5) / **Shift + appui blanc** (-5) |
| variation | en mode batterie, les 24 touches du clavier (A à X) — une touche, une barre |
| tenir la lecture | appui sur l'encodeur **bleu** (bascule) |
| **pad de la ligne** | encodeur **bleu** — la ligne en cours passe d'un pad à l'autre (1 à 24) |
| ligne à régler | **Shift + bleu** : ligne 1 à 6 (kick, snare, charleston fermé, ouvert, clap, tom) |
| disposition de départ | appui sur **vert** (STOCK) ou sur **rouge** (PACKED) |
| swing | encodeur **blanc** (0 à 100 %, appui = 50 % et tenue 70 %) |
| tenue des notes | **Shift + blanc** (5 à 100 %) |
| fills | encodeur **rouge** (0 à 3, appui = 0 : retour à la barre écrite) |

L'écran écrit `STYLE A/24` (la barre et le nombre de touches) et le rang du style (`6/62`).
Le catalogue complet — une carte par style, ses 4 squelettes, ses 6 couleurs — est dans
[`docs/RYTHMES-CARTES.md`](../../docs/RYTHMES-CARTES.md) ; les 1 488 barres telles qu'elles sonnent
sont dans [`docs/RYTHMES-GRILLES.md`](../../docs/RYTHMES-GRILLES.md).

En mode batterie, chaque ligne vise **le pad qu'on lui donne** : un kit ne place pas ses sons au
même endroit qu'un autre (mesuré : le grave tombe au pad 1 sur certains kits, au 8 ou au 20 sur
d'autres). Les six valeurs à saisir pour les kits de l'appareil sont dans
[`docs/CONVENTION-SONS-OP1.md`](../../docs/CONVENTION-SONS-OP1.md) et, en machine,
`data/convention-pads.json`. En mode synthèse le clavier garde son rôle (les notes du kit) et le
séquenceur continue sa barre : le plugin ne prend les touches qu'en mode batterie.

## Ce qui est prouvé, et comment

```bash
./build.sh test     # 29 886 contrôles de la grille, gcc natif, 0 échec
./build.sh check    # syntaxe du plugin contre les en-têtes du SDK (gcc -m32)
./rythmes_grid_test.exe --grid   # les 1 488 barres, lisibles
```

Le détail des barres est dans [`docs/RYTHMES-GRILLES.md`](../../docs/RYTHMES-GRILLES.md),
engendré par le binaire de test lui-même.

Le `.knl` existe : construit sur DELTA avec la chaîne `bfin-elf` (gcc 13.3.0, binutils 2.42),
**47 336 octets**, SHA-256 `980f7295…6b254237`, vérifié octet pour octet contre un lien
`bfin-elf-ld` à deux bases et relu par `validateKnl`. Il vit hors dépôt :
`PROJETS/OP1/build/rythmes.knl`. En revanche **rien n'a tourné sur l'appareil**, et c'est la
seule preuve qui compte à l'oreille. Le jour où l'anneau est chargé, ce qui reste à
vérifier sur la machine est listé dans `docs/PLUGIN-RYTHMES.md`.

## Empaquetage

Le packer du SDK attend le dossier dans `synth_sdk/plugins/rythmes` :

```bash
cp -r plugins/rythmes "$SDK/plugins/"
python3 tools/kennel/pack.py "$SDK/plugins/rythmes" -o rythmes.knl --toolchain <bfin-elf>
```

Le `.knl` s'installe ensuite par l'update SysEx (`plugins/<fichier>.knl`, page **Your plugins** de
l'atelier Hundekraft) : `/yaffs2/plugins` est un chemin YAFFS interne à l'updater, pas un dossier à
créer en mode disque. Comme tout plugin
du firmware Hundekraft. Rien ici ne flashe ni n'écrit dans la mémoire de l'OP-1.

## Licence

GPL-3.0-or-later avec la permission firmware OP-1, comme les plugins du SDK dont cette API
est issue. Copyright (C) 2026 Azoth.
