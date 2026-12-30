# rythmes — les 32 barres, telles qu'elles sonnent

Fichier engendré par `plugins/rythmes/build.sh test` puis `./rythmes_grid_test.exe --grid` :
c'est la sortie du code qui joue sur la machine, pas une illustration écrite à la main.
`x` frappe, `X` frappe accentuée, `o` note fantôme, `.` silence ; 16 colonnes = 16 doubles-croches.

Les styles : HOUSE, TECHNO, FUNK, TRAP, AFRO, LATIN, ELECTRO, BREAK. Chacun a quatre
variations (A à D), soit 32 séquences déjà remplies — 561 frappes en tout, comptées par le
binaire lui-même. Les pistes visent les 24 pads de la batterie ; la disposition (STOCK ou
PACKED) et l'écart se règlent sur la machine avec Shift + vert et Shift + rouge.

```text
HOUSE A
  kick  |x...x...x...x...|
  snare |................|
  chat  |..x...x...x...x.|
  ohat  |....x.......x...|
  clap  |....x.......x...|
  tom   |................|

HOUSE B
  kick  |x...x...x...x...|
  snare |................|
  chat  |.x.x.x.x.x.x.x.x|
  ohat  |..x...x...x...x.|
  clap  |....x.......x...|
  tom   |................|

HOUSE C
  kick  |x...x...x...x...|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....x.......x...|
  tom   |..............x.|

HOUSE D
  kick  |x..x..x...x..x..|
  snare |....x.......x...|
  chat  |..x...x...x...x.|
  ohat  |....x.......x...|
  clap  |................|
  tom   |................|

TECHNO A
  kick  |x...x...x...x...|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |....x.......x...|
  tom   |................|

TECHNO B
  kick  |x...x...x...x...|
  snare |................|
  chat  |.x.x.x.x.x.x.x.x|
  ohat  |................|
  clap  |....x.......x...|
  tom   |................|

TECHNO C
  kick  |x...x...x...x...|
  snare |................|
  chat  |XxxxXxxxXxxxXxxx|
  ohat  |....x.......x...|
  clap  |....x.......x...|
  tom   |................|

TECHNO D
  kick  |x...x...x...x...|
  snare |................|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |....x.......x...|
  tom   |........x.x.....|

FUNK A
  kick  |x..x..x...x..x..|
  snare |....x..x..x.x...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |............x...|
  tom   |................|

FUNK B
  kick  |x.x...x..x...x..|
  snare |....x.o...x..x..|
  chat  |xXxXxXxXxXxXxXxX|
  ohat  |..x.......x.....|
  clap  |................|
  tom   |................|

FUNK C
  kick  |x.....x...x....x|
  snare |....x.......x..x|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

FUNK D
  kick  |x..x..x...x..x..|
  snare |....x.o..ox..x..|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..........x.....|
  clap  |................|
  tom   |................|

TRAP A
  kick  |x.......x.x.....|
  snare |........x.......|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |........x.......|
  tom   |................|

TRAP B
  kick  |x.....x...x.....|
  snare |........x.......|
  chat  |x.xxx.xxx.xxx.xx|
  ohat  |...............x|
  clap  |................|
  tom   |................|

TRAP C
  kick  |x..x....x..x....|
  snare |........x.......|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

TRAP D
  kick  |x.......x...x...|
  snare |........x.......|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |................|

AFRO A
  kick  |x..x..x...x..x..|
  snare |................|
  chat  |..x..x..x..x..x.|
  ohat  |................|
  clap  |..x..x..x..x..x.|
  tom   |....x......x....|

AFRO B
  kick  |x...x..x..x.....|
  snare |................|
  chat  |.x.x.x.x.x.x.x.x|
  ohat  |................|
  clap  |................|
  tom   |....x...x...x...|

AFRO C
  kick  |x..x..x...x..x..|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..x...x...x...x.|

AFRO D
  kick  |x.x..x....x.x...|
  snare |................|
  chat  |.x..x..x.x..x..x|
  ohat  |................|
  clap  |................|
  tom   |.....x.....x....|

LATIN A
  kick  |x...x...x...x...|
  snare |................|
  chat  |..x...x...x...x.|
  ohat  |................|
  clap  |................|
  tom   |x..x..x...x..x..|

LATIN B
  kick  |x..x..x...x..x..|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....x.......x...|
  tom   |..x..x..x..x..x.|

LATIN C
  kick  |x...x...x...x...|
  snare |................|
  chat  |.x.x.x.x.x.x.x.x|
  ohat  |................|
  clap  |................|
  tom   |x.x.x.x.x.x.x.x.|

LATIN D
  kick  |x.....x...x.....|
  snare |................|
  chat  |..x.x...x..x.x..|
  ohat  |................|
  clap  |........x.......|
  tom   |....x......x....|

ELECTRO A
  kick  |x...x...x...x...|
  snare |....x.......x...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

ELECTRO B
  kick  |x..x....x..x....|
  snare |....x.......x...|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |....x.......x...|
  clap  |................|
  tom   |................|

ELECTRO C
  kick  |x...x...x...x...|
  snare |....x.......x...|
  chat  |..x...x...x...x.|
  ohat  |................|
  clap  |................|
  tom   |............x.x.|

ELECTRO D
  kick  |x.x.x...x...x.x.|
  snare |....x.......x...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |......x.....x...|
  tom   |................|

BREAK A
  kick  |x.......x.x.....|
  snare |....x.....x.....|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x.......x.....|
  clap  |................|
  tom   |................|

BREAK B
  kick  |x.....x.x.......|
  snare |....x..x..x..x..|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |................|

BREAK C
  kick  |x..x......x.x...|
  snare |....x.......x.x.|
  chat  |x.xxx.xxx.xxx.xx|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

BREAK D
  kick  |x.......x..x....|
  snare |....x.o...x.....|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |....x.......x...|
  clap  |................|
  tom   |................|

32 barres, 561 frappes ecrites
```

Rejouer la même chose :

```bash
cd plugins/rythmes && ./build.sh test && ./rythmes_grid_test.exe --grid
```
