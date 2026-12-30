# Plugin `rythmes` — un séquenceur de rythmes pour l'OP-1

Ce que c'est : un **plugin de type *feature*** pour le firmware Hundekraft (canal 3.3.3), qui
ajoute un séquenceur de batterie dans la liste des séquenceurs de la machine. Il ne flashe rien,
n'écrit rien : c'est un fichier `.knl` que l'appareil charge comme ses autres plugins.

Onglet **Studio plugins** de l'atelier pour le catalogue et la vérification d'un `.knl` ;
ici, on parle du plugin lui-même, de sa musique et de ses preuves.

## Le geste

| Ce qu'on veut | Ce qu'on touche |
|---|---|
| choisir le style | encodeur **vert** — HOUSE, TECHNO, FUNK, TRAP, AFRO, LATIN, ELECTRO, BREAK |
| changer de variation | **touches 1 à 4** = variations A à D |
| entendre sans tenir la touche | appui sur l'encodeur **bleu** (bascule tenir) |
| régler le pad d'une ligne | encodeur **bleu**, ligne choisie par **Shift + bleu** (1 à 6) |
| repartir d'une disposition connue | appui sur **vert** = STOCK, appui sur **rouge** = PACKED |
| balancer le groove | encodeur **blanc** (swing 0–100 %, appui = 50 %) |
| raccourcir les notes | **Shift + blanc** (tenue 5–100 %) |
| remplir le dernier temps | encodeur **rouge** (fills 0–3, appui = retour à la barre écrite) |

**Sur chaque touche, un nouveau séquenceur** : les quatre premières touches ne transposent pas,
elles changent de barre. C'est le geste demandé — une touche, une variation, sans menu.

## Combien il y en a, exactement

| Ce qu'on compte | Nombre |
|---|---|
| styles | **8** — HOUSE, TECHNO, FUNK, TRAP, AFRO, LATIN, ELECTRO, BREAK |
| variations par style | **4** — A, B, C, D |
| barres déjà remplies | **32** (8 × 4) |
| pas par barre | **16** doubles-croches, soit une mesure de 4/4 |
| pistes par barre | **6** — kick, snare, charleston fermé, charleston ouvert, clap, tom bas |
| frappes écrites au total | **561** (comptées par le binaire de test, `--grid`) |
| pads disponibles sur la machine | **24** (`OP1_DRUM_PADS` dans l'API drum du SDK) |

## La musique, et où elle vit

`plugins/rythmes/rythmes_grid.c` — **32 barres écrites en clair**, 16 doubles-croches par piste.
Le format est le même que celui du modèle de batterie du SDK : `x` frappe, `X` accent, `o` fantôme,
`.` silence.

Le repli en masques (deux bits par pas, donc accents et fantômes conservés) est fait une fois au
démarrage, et **la relecture doit redonner le texte d'origine** : c'est un test, pas une intention.

### Où tombent les frappes : les pads ne sont pas au même endroit d'un kit à l'autre

C'est mesuré, pas supposé : **163 kits lus, 3 459 tranches, le son le plus grave au pad 1 dans 35 kits
sur 161 seulement** — voir [`docs/ETUDE-SONS-OP1.md`](ETUDE-SONS-OP1.md) et l'outil
`tools/op1drumstudy.py`. Les 19 kits réellement présents sur l'appareil sont mesurés à part :
[`docs/ETUDE-SONS-MACHINE.md`](ETUDE-SONS-MACHINE.md) — le plus grave y tombe au pad 2 dans 3 kits
sur 18, au pad 1 dans 2.

Le guide officiel de TE ne promet rien d'autre : en mode batterie, **chaque touche reçoit une tranche
du sample** (`assigning sounds to keys`, `LIFT`/`DROP` pour recopier une position d'une touche à
l'autre), et les kits d'usine sont rangés comme leurs auteurs les ont rangés. Il n'existe donc pas
d'ordre officiel des pads à viser : l'ordre est dans le fichier du kit, et nous le lisons.


Un kit de batterie de l'OP-1 remplit **24 pads** (notes `0x35` + le pad, plus l'octave de batterie
courante : la convention du SDK, `pad + 0x35 + 12 × DRUM_OCT()`, reprise ici). Ce que contient
chaque pad dépend du **fichier du kit** : le kit d'usine place kick 1, snare 3, clap 6,
charleston 9, charleston ouvert 11, tom bas 13 ; un kit communautaire range souvent ses
échantillons à la suite depuis le premier pad. D'où deux réglages, et pas une supposition :

- **Shift + vert** — disposition : `STOCK` (kit d'usine) ou `PACKED` (rangé à la suite) ;
- **Shift + rouge** — écart de 0 à 11 pads, appliqué à toutes les pistes, borné aux 24 pads.

Les deux sont sauvegardés avec le son, et l'écran écrit `KIT STOCK +0` (ou autre) pour qu'on sache
toujours ce qui est visé. Le test couvre chaque position des deux dispositions, le décalage et la
borne : on ne devine pas un pad.

## Le firmware

`plugins/rythmes/rythmes.c` — le player, les encodeurs, les touches, l'écran, la sauvegarde.

- **Tempo** : le player avance sur le tick du séquenceur (96 par noire), donc le BPM de la machine
  et le transport de la bande sont suivis sans réglage.
- **Swing** : seules les doubles-croches impaires reculent, de 0 à 12 ticks (100 % = croches pointées).
- **Tenue** : les notes sont relâchées à `tenue %` de la double-croche — un gate court fait un
  rythme sec, un gate long fait un roulement.
- **Fills** : générés de façon déterministe sur le dernier temps (toms et caisse claire), plus
  dense quand on monte le rouge ; le pas 16 est toujours tenu pour retomber sur le temps.
- **Sauvegarde** : style, variation, swing, tenue, fills et « tenir » sont gardés dans la table
  SQLite du plugin (`rythmes`), donc on retrouve son réglage au boot suivant.
- **Écran** : `plugins/rythmes/rythmes.svg` (320 × 160, commandes `M L C Z` uniquement) porte les
  **deux batteurs** ; le code dessine la grille des 16 pas, la surbrillance du pas courant et les
  bras qui battent la mesure : kick à gauche sur 1 et 3, caisse claire à droite sur 2 et 4.

## Preuves mesurées

| Preuve | Commande | Résultat |
|---|---|---|
| grille et formats | `./build.sh test` | **492 contrôles, 0 échec** |
| 8 styles, 4 variations chacun, non vides et distinctes | inclus | oui |
| relecture identique au texte écrit | inclus | oui, 192 lignes |
| swing : pas pairs intacts, 50 % = 6 ticks, 100 % = 12 | inclus | oui |
| fills déterministes, rien à 0, pas 16 tenu | inclus | oui |
| pads : dispositions STOCK/PACKED, table réglée à la main, borne des 24 pads | inclus | oui |
| syntaxe contre les en-têtes du SDK | `./build.sh check` | **0 erreur, 0 avertissement** |

`docs/RYTHMES-GRILLES.md` est la sortie du binaire de test (`--grid`) : les 32 barres telles
qu'elles sonnent, pas une illustration.

## Ce qui reste, dans l'ordre

1. **Compiler pour Blackfin** : la chaîne `bfin-elf-gcc` 13.3.0 + binutils 2.42 n'existe pas sur
   GAMMA (recette dans `docs/TOOLCHAIN.md`, construction sur Linux). Tant qu'elle n'est pas là,
   aucun `.knl` n'est produit et **rien n'a tourné sur l'appareil**.
2. Empaqueter avec `tools/kennel/pack.py`, vérifier l'en-tête de 144 octets et le CRC32 avec
   l'onglet **Studio plugins → Vérifier un .knl** de l'atelier.
3. Charger sur la machine (mode disque, `/yaffs2/plugins`), puis vérifier sur l'appareil :
   le nom apparaît dans les séquenceurs, chaque touche change de variation, le swing s'entend,
   l'écran montre les deux batteurs et la grille. **Aucune de ces quatre choses n'est prouvée
   aujourd'hui.**
4. Écouter ce que le kit fait des pads : la disposition est celle du kit standard ; un kit
   remanié déplacera les frappes.

## Vérifier

```bash
cd plugins/rythmes
./build.sh test      # grille
./build.sh check     # syntaxe contre le SDK extrait dans repos/hundekraft-3.3.3-src
```

Le SDK attendu par défaut :
`repos/hundekraft-3.3.3-src/ext/kennel/synth_sdk` (extrait de la source 3.3.3, révision publiée
avec le firmware installé sur la machine).
