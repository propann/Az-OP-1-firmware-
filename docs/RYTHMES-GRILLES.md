# rythmes — les 480 barres, telles qu'elles sonnent

Page engendrée : la table vient de `tools/op1rhythms.py` (la description des styles), le bloc de
grilles est la sortie du binaire de test (`./rythmes_grid_test.exe --grid`), pas une illustration.
`x` frappe, `X` frappe accentuée, `o` note fantôme, `.` silence ; 16 colonnes = 16 doubles-croches.

**20 styles × 24 variations = 480 séquences déjà remplies.** Une variation par touche du clavier
(24 touches) : c'est le geste du plugin. Dans un style, les 24 barres sont les 4 squelettes ×
6 couches — sec, charleston, doubles, ouvert, clap, tom et fill — donc chaque touche change la
couleur sans quitter le genre. Le tempo de référence est une indication : la machine garde le sien.

| # | Style | BPM | Famille | Ce qui fait le genre |
|---|---|---|---|---|
| 1 | **HOUSE** | 124 | four-on-the-floor | grosse caisse sur chaque temps, shaker en doubles-croches, clap sur 2 et 4 |
| 2 | **TECHNO** | 134 | driving | quatre temps secs, charleston en croches accentué sur les temps, clap 2 et 4 |
| 3 | **HARDTECH** | 150 | hard | grosse caisse martelée, doubles-croches pleines, clap en retour |
| 4 | **MELODIC** | 124 | melodic | quatre temps, charleston clairsemé, tom en fin de phrase |
| 5 | **AFROHOUS** | 122 | afro house | quatre temps avec poussées syncopées, shaker en doubles-croches, conga |
| 6 | **AMAPIANO** | 112 | amapiano | log drum (tom) syncopé, grosse caisse qui respire, shaker, clap discret |
| 7 | **AFROBEAT** | 108 | afrobeats | grosse caisse 3-3-2, congas, clap en retour, shaker |
| 8 | **DRILL** | 142 | uk drill | 808 (tom) en glissade, caisse claire sur le 3, charleston clairsemé |
| 9 | **TRAP** | 140 | trap | 808 (tom), caisse claire sur le 3, charleston en doubles-croches |
| 10 | **PHONK** | 130 | phonk | cowbell (charleston) en croches syncopées, caisse claire sur le 3, 808 |
| 11 | **JERSEY** | 140 | jersey club | grosse caisse syncopée, bed squeak (charleston) en croches, clap 2 et 4 |
| 12 | **BAILE** | 130 | baile funk | tamborzão : grosse caisse syncopée, agogô (charleston) en doubles-croches |
| 13 | **DEMBOW** | 96 | reggaeton | dembow : grosse caisse sur 1 et 3, caisse claire 3-6-11-14, clap en retour |
| 14 | **DANCEHAL** | 100 | dancehall | riddim : grosse caisse 1 et 3, cross-stick 2 et 4, percussions |
| 15 | **DNB** | 174 | drum and bass | two-step : grosse caisse 1 et 3&, caisse claire 2 et 4, charleston en croches |
| 16 | **JUNGLE** | 160 | jungle | break choppé : grosse caisse déplacée, caisse claire 2 et 4 avec fantômes, tom |
| 17 | **UKGAR** | 132 | uk garage | 2-step : grosse caisse 1 et 3&, caisse claire 2 et 4, charleston shuffle (swing) |
| 18 | **BREAK** | 136 | breakbeat | breakbeat funk : grosse caisse déplacée, caisse claire 2 et 4 et fantômes, tom |
| 19 | **BOOMBAP** | 90 | boom bap | boom bap : grosse caisse derrière le temps, caisse claire 2 et 4, charleston shuffle |
| 20 | **DISCO** | 120 | disco | disco : quatre temps, charleston ouvert sur les contretemps, clap 2 et 4, tom |

Les six pistes visent les 24 pads de la batterie ; la disposition (STOCK ou PACKED) et le pad de
chaque ligne se règlent sur la machine (appui vert / rouge, Shift + bleu puis bleu), voir
`docs/CONVENTION-SONS-OP1.md` pour les valeurs par kit.

```text

HOUSE A
  kick  |X...x...x...x...|
  snare |................|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

HOUSE B
  kick  |X...x...x...x...|
  snare |................|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |................|
  tom   |................|

HOUSE C
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

HOUSE D
  kick  |X...x...x...x...|
  snare |................|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

HOUSE E
  kick  |X...x...x...x...|
  snare |................|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

HOUSE F
  kick  |X...x...x...x...|
  snare |................|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

HOUSE G
  kick  |X...x...x..xx...|
  snare |....o.......o...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

HOUSE H
  kick  |X...x...x..xx...|
  snare |....o.......o...|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |................|
  tom   |................|

HOUSE I
  kick  |X...x...x..xx...|
  snare |....o.......o...|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

HOUSE J
  kick  |X...x...x..xx...|
  snare |....o.......o...|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

HOUSE K
  kick  |X...x...x..xx...|
  snare |....o.......o...|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

HOUSE L
  kick  |X...x...x..xx...|
  snare |....o.......o...|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

HOUSE M
  kick  |X..xx...x...x...|
  snare |........o.......|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

HOUSE N
  kick  |X..xx...x...x...|
  snare |........o.......|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |................|
  tom   |................|

HOUSE O
  kick  |X..xx...x...x...|
  snare |........o.......|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

HOUSE P
  kick  |X..xx...x...x...|
  snare |........o.......|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

HOUSE Q
  kick  |X..xx...x...x...|
  snare |........o.......|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

HOUSE R
  kick  |X..xx...x...x...|
  snare |........o.......|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

HOUSE S
  kick  |X...x...x...x..x|
  snare |....o..o....o...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

HOUSE T
  kick  |X...x...x...x..x|
  snare |....o..o....o...|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |................|
  tom   |................|

HOUSE U
  kick  |X...x...x...x..x|
  snare |....o..o....o...|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

HOUSE V
  kick  |X...x...x...x..x|
  snare |....o..o....o...|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

HOUSE W
  kick  |X...x...x...x..x|
  snare |....o..o....o...|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

HOUSE X
  kick  |X...x...x...x..x|
  snare |....o..o....o...|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

TECHNO A
  kick  |X...x...x...x...|
  snare |................|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

TECHNO B
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

TECHNO C
  kick  |X...x...x...x...|
  snare |................|
  chat  |XxxxXxxxXxxxXxxx|
  ohat  |................|
  clap  |................|
  tom   |................|

TECHNO D
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

TECHNO E
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

TECHNO F
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

TECHNO G
  kick  |X...x...x...x..x|
  snare |....o.......o...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

TECHNO H
  kick  |X...x...x...x..x|
  snare |....o.......o...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

TECHNO I
  kick  |X...x...x...x..x|
  snare |....o.......o...|
  chat  |XxxxXxxxXxxxXxxx|
  ohat  |................|
  clap  |................|
  tom   |................|

TECHNO J
  kick  |X...x...x...x..x|
  snare |....o.......o...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

TECHNO K
  kick  |X...x...x...x..x|
  snare |....o.......o...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

TECHNO L
  kick  |X...x...x...x..x|
  snare |....o.......o...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

TECHNO M
  kick  |X..xx...x...x...|
  snare |........o.......|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

TECHNO N
  kick  |X..xx...x...x...|
  snare |........o.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

TECHNO O
  kick  |X..xx...x...x...|
  snare |........o.......|
  chat  |XxxxXxxxXxxxXxxx|
  ohat  |................|
  clap  |................|
  tom   |................|

TECHNO P
  kick  |X..xx...x...x...|
  snare |........o.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

TECHNO Q
  kick  |X..xx...x...x...|
  snare |........o.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

TECHNO R
  kick  |X..xx...x...x...|
  snare |........o.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

TECHNO S
  kick  |X...x...x.x.x...|
  snare |....o..o....o...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

TECHNO T
  kick  |X...x...x.x.x...|
  snare |....o..o....o...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

TECHNO U
  kick  |X...x...x.x.x...|
  snare |....o..o....o...|
  chat  |XxxxXxxxXxxxXxxx|
  ohat  |................|
  clap  |................|
  tom   |................|

TECHNO V
  kick  |X...x...x.x.x...|
  snare |....o..o....o...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

TECHNO W
  kick  |X...x...x.x.x...|
  snare |....o..o....o...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

TECHNO X
  kick  |X...x...x.x.x...|
  snare |....o..o....o...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

HARDTECH A
  kick  |X...x...x...x...|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

HARDTECH B
  kick  |X...x...x...x...|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

HARDTECH C
  kick  |X...x...x...x...|
  snare |....X.......X...|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |................|

HARDTECH D
  kick  |X...x...x...x...|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

HARDTECH E
  kick  |X...x...x...x...|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

HARDTECH F
  kick  |X...x...x...x...|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

HARDTECH G
  kick  |X...x...x...x..x|
  snare |....X.......X..o|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

HARDTECH H
  kick  |X...x...x...x..x|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

HARDTECH I
  kick  |X...x...x...x..x|
  snare |....X.......X..o|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |................|

HARDTECH J
  kick  |X...x...x...x..x|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

HARDTECH K
  kick  |X...x...x...x..x|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

HARDTECH L
  kick  |X...x...x...x..x|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

HARDTECH M
  kick  |X..xx..xx..xx..x|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

HARDTECH N
  kick  |X..xx..xx..xx..x|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

HARDTECH O
  kick  |X..xx..xx..xx..x|
  snare |....X.......X...|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |................|

HARDTECH P
  kick  |X..xx..xx..xx..x|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

HARDTECH Q
  kick  |X..xx..xx..xx..x|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

HARDTECH R
  kick  |X..xx..xx..xx..x|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

HARDTECH S
  kick  |X...x.x.x...x.x.|
  snare |....X...o...X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

HARDTECH T
  kick  |X...x.x.x...x.x.|
  snare |....X...o...X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

HARDTECH U
  kick  |X...x.x.x...x.x.|
  snare |....X...o...X...|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |................|

HARDTECH V
  kick  |X...x.x.x...x.x.|
  snare |....X...o...X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

HARDTECH W
  kick  |X...x.x.x...x.x.|
  snare |....X...o...X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

HARDTECH X
  kick  |X...x.x.x...x.x.|
  snare |....X...o...X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

MELODIC A
  kick  |X...x...x...x...|
  snare |................|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

MELODIC B
  kick  |X...x...x...x...|
  snare |................|
  chat  |..x.x...x.x...x.|
  ohat  |................|
  clap  |................|
  tom   |................|

MELODIC C
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.x.xx.xx.x.xx.x|
  ohat  |................|
  clap  |................|
  tom   |................|

MELODIC D
  kick  |X...x...x...x...|
  snare |................|
  chat  |..x.x...x.x...x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

MELODIC E
  kick  |X...x...x...x...|
  snare |................|
  chat  |..x.x...x.x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |................|

MELODIC F
  kick  |X...x...x...x...|
  snare |................|
  chat  |..x.x...x.x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |............xxxX|

MELODIC G
  kick  |X...x...x.....x.|
  snare |............o...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

MELODIC H
  kick  |X...x...x.....x.|
  snare |............o...|
  chat  |..x.x...x.x...x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

MELODIC I
  kick  |X...x...x.....x.|
  snare |............o...|
  chat  |x.x.xx.xx.x.xx.x|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

MELODIC J
  kick  |X...x...x.....x.|
  snare |............o...|
  chat  |..x.x...x.x...x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..............x.|

MELODIC K
  kick  |X...x...x.....x.|
  snare |............o...|
  chat  |..x.x...x.x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |..............x.|

MELODIC L
  kick  |X...x...x.....x.|
  snare |............o...|
  chat  |..x.x...x.x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |............xxxX|

MELODIC M
  kick  |X.......x...x...|
  snare |........o.......|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

MELODIC N
  kick  |X.......x...x...|
  snare |........o.......|
  chat  |..x.x...x.x...x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

MELODIC O
  kick  |X.......x...x...|
  snare |........o.......|
  chat  |x.x.xx.xx.x.xx.x|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

MELODIC P
  kick  |X.......x...x...|
  snare |........o.......|
  chat  |..x.x...x.x...x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..............x.|

MELODIC Q
  kick  |X.......x...x...|
  snare |........o.......|
  chat  |..x.x...x.x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |..............x.|

MELODIC R
  kick  |X.......x...x...|
  snare |........o.......|
  chat  |..x.x...x.x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |............xxxX|

MELODIC S
  kick  |X...x...x...x..x|
  snare |....o.......o...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

MELODIC T
  kick  |X...x...x...x..x|
  snare |....o.......o...|
  chat  |..x.x...x.x...x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

MELODIC U
  kick  |X...x...x...x..x|
  snare |....o.......o...|
  chat  |x.x.xx.xx.x.xx.x|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

MELODIC V
  kick  |X...x...x...x..x|
  snare |....o.......o...|
  chat  |..x.x...x.x...x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..............x.|

MELODIC W
  kick  |X...x...x...x..x|
  snare |....o.......o...|
  chat  |..x.x...x.x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |..............x.|

MELODIC X
  kick  |X...x...x...x..x|
  snare |....o.......o...|
  chat  |..x.x...x.x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |............xxxX|

AFROHOUS A
  kick  |X...x...x...x...|
  snare |................|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS B
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS C
  kick  |X...x...x...x...|
  snare |................|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS D
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS E
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...x...x...x.|

AFROHOUS F
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...x...x.xxxX|

AFROHOUS G
  kick  |X..x..x...x..x..|
  snare |....o.......o...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS H
  kick  |X..x..x...x..x..|
  snare |....o.......o...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS I
  kick  |X..x..x...x..x..|
  snare |....o.......o...|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS J
  kick  |X..x..x...x..x..|
  snare |....o.......o...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS K
  kick  |X..x..x...x..x..|
  snare |....o.......o...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...x...x...x.|

AFROHOUS L
  kick  |X..x..x...x..x..|
  snare |....o.......o...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...x...x.xxxX|

AFROHOUS M
  kick  |X...x..x..x...x.|
  snare |.........o......|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS N
  kick  |X...x..x..x...x.|
  snare |.........o......|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS O
  kick  |X...x..x..x...x.|
  snare |.........o......|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS P
  kick  |X...x..x..x...x.|
  snare |.........o......|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS Q
  kick  |X...x..x..x...x.|
  snare |.........o......|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...x...x...x.|

AFROHOUS R
  kick  |X...x..x..x...x.|
  snare |.........o......|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...x...x.xxxX|

AFROHOUS S
  kick  |X..x.x...x..x.x.|
  snare |....o..o....o...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS T
  kick  |X..x.x...x..x.x.|
  snare |....o..o....o...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS U
  kick  |X..x.x...x..x.x.|
  snare |....o..o....o...|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS V
  kick  |X..x.x...x..x.x.|
  snare |....o..o....o...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..x...x...x...x.|

AFROHOUS W
  kick  |X..x.x...x..x.x.|
  snare |....o..o....o...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...x...x...x.|

AFROHOUS X
  kick  |X..x.x...x..x.x.|
  snare |....o..o....o...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...x...x.xxxX|

AMAPIANO A
  kick  |X...x...x...x...|
  snare |................|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |x..x..x...x.x...|

AMAPIANO B
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |................|
  tom   |x..x..x...x.x...|

AMAPIANO C
  kick  |X...x...x...x...|
  snare |................|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |................|
  tom   |x..x..x...x.x...|

AMAPIANO D
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |x..x..x...x.x...|

AMAPIANO E
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |x..x..x...x.x...|

AMAPIANO F
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |x..x..x...x.xxxX|

AMAPIANO G
  kick  |X.....x..x......|
  snare |........o.......|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |x..x..x...x.x..x|

AMAPIANO H
  kick  |X.....x..x......|
  snare |........o.......|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |................|
  tom   |x..x..x...x.x..x|

AMAPIANO I
  kick  |X.....x..x......|
  snare |........o.......|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |................|
  tom   |x..x..x...x.x..x|

AMAPIANO J
  kick  |X.....x..x......|
  snare |........o.......|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |x..x..x...x.x..x|

AMAPIANO K
  kick  |X.....x..x......|
  snare |........o.......|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |x..x..x...x.x..x|

AMAPIANO L
  kick  |X.....x..x......|
  snare |........o.......|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |x..x..x...x.xxxX|

AMAPIANO M
  kick  |X..x......x..x..|
  snare |....o...........|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |x..x..x..x..x...|

AMAPIANO N
  kick  |X..x......x..x..|
  snare |....o...........|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |................|
  tom   |x..x..x..x..x...|

AMAPIANO O
  kick  |X..x......x..x..|
  snare |....o...........|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |................|
  tom   |x..x..x..x..x...|

AMAPIANO P
  kick  |X..x......x..x..|
  snare |....o...........|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |x..x..x..x..x...|

AMAPIANO Q
  kick  |X..x......x..x..|
  snare |....o...........|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |x..x..x..x..x...|

AMAPIANO R
  kick  |X..x......x..x..|
  snare |....o...........|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |x..x..x..x..xxxX|

AMAPIANO S
  kick  |X.....x...x...x.|
  snare |................|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x..x..x..x..x.|

AMAPIANO T
  kick  |X.....x...x...x.|
  snare |................|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |................|
  tom   |..x..x..x..x..x.|

AMAPIANO U
  kick  |X.....x...x...x.|
  snare |................|
  chat  |xoxoxoxoxoxoxoxo|
  ohat  |................|
  clap  |................|
  tom   |..x..x..x..x..x.|

AMAPIANO V
  kick  |X.....x...x...x.|
  snare |................|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..x..x..x..x..x.|

AMAPIANO W
  kick  |X.....x...x...x.|
  snare |................|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x..x..x..x.|

AMAPIANO X
  kick  |X.....x...x...x.|
  snare |................|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x..x..xxxxX|

AFROBEAT A
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT B
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT C
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT D
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |......x...x.....|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT E
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x..x..|

AFROBEAT F
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x.xxxX|

AFROBEAT G
  kick  |X..x..x.x.x..x..|
  snare |....X..o....X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT H
  kick  |X..x..x.x.x..x..|
  snare |....X..o....X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT I
  kick  |X..x..x.x.x..x..|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT J
  kick  |X..x..x.x.x..x..|
  snare |....X..o....X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |......x...x.....|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT K
  kick  |X..x..x.x.x..x..|
  snare |....X..o....X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x..x..|

AFROBEAT L
  kick  |X..x..x.x.x..x..|
  snare |....X..o....X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x.xxxX|

AFROBEAT M
  kick  |X...x..x..x...x.|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT N
  kick  |X...x..x..x...x.|
  snare |....X.......X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT O
  kick  |X...x..x..x...x.|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT P
  kick  |X...x..x..x...x.|
  snare |....X.......X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |......x...x.....|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT Q
  kick  |X...x..x..x...x.|
  snare |....X.......X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x..x..|

AFROBEAT R
  kick  |X...x..x..x...x.|
  snare |....X.......X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x.xxxX|

AFROBEAT S
  kick  |X.x..x....x.x...|
  snare |....X..o..o.X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT T
  kick  |X.x..x....x.x...|
  snare |....X..o..o.X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT U
  kick  |X.x..x....x.x...|
  snare |....X..o..o.X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT V
  kick  |X.x..x....x.x...|
  snare |....X..o..o.X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |......x...x.....|
  clap  |................|
  tom   |..x..x....x..x..|

AFROBEAT W
  kick  |X.x..x....x.x...|
  snare |....X..o..o.X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x..x..|

AFROBEAT X
  kick  |X.x..x....x.x...|
  snare |....X..o..o.X...|
  chat  |x.oxx.oxx.oxx.ox|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x.xxxX|

DRILL A
  kick  |X.......x.x.....|
  snare |........x.......|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |x..x......x..x..|

DRILL B
  kick  |X.......x.x.....|
  snare |........x.......|
  chat  |..x...x...x...x.|
  ohat  |................|
  clap  |................|
  tom   |x..x......x..x..|

DRILL C
  kick  |X.......x.x.....|
  snare |........x.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |x..x......x..x..|

DRILL D
  kick  |X.......x.x.....|
  snare |........x.......|
  chat  |..x...x...x...x.|
  ohat  |..............x.|
  clap  |................|
  tom   |x..x......x..x..|

DRILL E
  kick  |X.......x.x.....|
  snare |........x.......|
  chat  |..x...x...x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x..x......x..x..|

DRILL F
  kick  |X.......x.x.....|
  snare |........x.......|
  chat  |..x...x...x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x..x......x.xxxX|

DRILL G
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |x..x......x..x.x|

DRILL H
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |..x...x...x...x.|
  ohat  |................|
  clap  |................|
  tom   |x..x......x..x.x|

DRILL I
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |x..x......x..x.x|

DRILL J
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |..x...x...x...x.|
  ohat  |..............x.|
  clap  |................|
  tom   |x..x......x..x.x|

DRILL K
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |..x...x...x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x..x......x..x.x|

DRILL L
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |..x...x...x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x..x......x.xxxX|

DRILL M
  kick  |X..x....x..x....|
  snare |........x....o..|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |x.....x...x.....|

DRILL N
  kick  |X..x....x..x....|
  snare |........x....o..|
  chat  |..x...x...x...x.|
  ohat  |................|
  clap  |................|
  tom   |x.....x...x.....|

DRILL O
  kick  |X..x....x..x....|
  snare |........x....o..|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |x.....x...x.....|

DRILL P
  kick  |X..x....x..x....|
  snare |........x....o..|
  chat  |..x...x...x...x.|
  ohat  |..............x.|
  clap  |................|
  tom   |x.....x...x.....|

DRILL Q
  kick  |X..x....x..x....|
  snare |........x....o..|
  chat  |..x...x...x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x.....x...x.....|

DRILL R
  kick  |X..x....x..x....|
  snare |........x....o..|
  chat  |..x...x...x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x.....x...x.xxxX|

DRILL S
  kick  |X.......x...x...|
  snare |........x.......|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |x..x......x..x..|

DRILL T
  kick  |X.......x...x...|
  snare |........x.......|
  chat  |..x...x...x...x.|
  ohat  |................|
  clap  |................|
  tom   |x..x......x..x..|

DRILL U
  kick  |X.......x...x...|
  snare |........x.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |x..x......x..x..|

DRILL V
  kick  |X.......x...x...|
  snare |........x.......|
  chat  |..x...x...x...x.|
  ohat  |..............x.|
  clap  |................|
  tom   |x..x......x..x..|

DRILL W
  kick  |X.......x...x...|
  snare |........x.......|
  chat  |..x...x...x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x..x......x..x..|

DRILL X
  kick  |X.......x...x...|
  snare |........x.......|
  chat  |..x...x...x...x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x..x......x.xxxX|

TRAP A
  kick  |X.......x.x.....|
  snare |........x.......|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |x........x......|

TRAP B
  kick  |X.......x.x.....|
  snare |........x.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |x........x......|

TRAP C
  kick  |X.......x.x.....|
  snare |........x.......|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |x........x......|

TRAP D
  kick  |X.......x.x.....|
  snare |........x.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..............x.|
  clap  |................|
  tom   |x........x......|

TRAP E
  kick  |X.......x.x.....|
  snare |........x.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x........x......|

TRAP F
  kick  |X.......x.x.....|
  snare |........x.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x........x..xxxX|

TRAP G
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |x........x......|

TRAP H
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |x........x......|

TRAP I
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |x........x......|

TRAP J
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..............x.|
  clap  |................|
  tom   |x........x......|

TRAP K
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x........x......|

TRAP L
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x........x..xxxX|

TRAP M
  kick  |X..x....x..x....|
  snare |........x.......|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |x........x......|

TRAP N
  kick  |X..x....x..x....|
  snare |........x.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |x........x......|

TRAP O
  kick  |X..x....x..x....|
  snare |........x.......|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |x........x......|

TRAP P
  kick  |X..x....x..x....|
  snare |........x.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..............x.|
  clap  |................|
  tom   |x........x......|

TRAP Q
  kick  |X..x....x..x....|
  snare |........x.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x........x......|

TRAP R
  kick  |X..x....x..x....|
  snare |........x.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x........x..xxxX|

TRAP S
  kick  |X.......x...x...|
  snare |........x....o..|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |x........x.....x|

TRAP T
  kick  |X.......x...x...|
  snare |........x....o..|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |x........x.....x|

TRAP U
  kick  |X.......x...x...|
  snare |........x....o..|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |x........x.....x|

TRAP V
  kick  |X.......x...x...|
  snare |........x....o..|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..............x.|
  clap  |................|
  tom   |x........x.....x|

TRAP W
  kick  |X.......x...x...|
  snare |........x....o..|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x........x.....x|

TRAP X
  kick  |X.......x...x...|
  snare |........x....o..|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |........x.......|
  tom   |x........x..xxxX|

PHONK A
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |....x.......x...|

PHONK B
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |x.xx..x.x.xx..x.|
  ohat  |................|
  clap  |................|
  tom   |....x.......x...|

PHONK C
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |....x.......x...|

PHONK D
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |x.xx..x.x.xx..x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |....x.......x...|

PHONK E
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |x.xx..x.x.xx..x.|
  ohat  |................|
  clap  |........x.......|
  tom   |....x.......x...|

PHONK F
  kick  |X.....x...x.....|
  snare |........x.......|
  chat  |x.xx..x.x.xx..x.|
  ohat  |................|
  clap  |........x.......|
  tom   |....x.......xxxX|

PHONK G
  kick  |X...x.....x.....|
  snare |........x.......|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |....x.......x...|

PHONK H
  kick  |X...x.....x.....|
  snare |........x.......|
  chat  |x.xx..x.x.xx..x.|
  ohat  |................|
  clap  |................|
  tom   |....x.......x...|

PHONK I
  kick  |X...x.....x.....|
  snare |........x.......|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |....x.......x...|

PHONK J
  kick  |X...x.....x.....|
  snare |........x.......|
  chat  |x.xx..x.x.xx..x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |....x.......x...|

PHONK K
  kick  |X...x.....x.....|
  snare |........x.......|
  chat  |x.xx..x.x.xx..x.|
  ohat  |................|
  clap  |........x.......|
  tom   |....x.......x...|

PHONK L
  kick  |X...x.....x.....|
  snare |........x.......|
  chat  |x.xx..x.x.xx..x.|
  ohat  |................|
  clap  |........x.......|
  tom   |....x.......xxxX|

PHONK M
  kick  |X.......x...x...|
  snare |........x...X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |....x.......x...|

PHONK N
  kick  |X.......x...x...|
  snare |........x...X...|
  chat  |x.xx..x.x.xx..x.|
  ohat  |................|
  clap  |................|
  tom   |....x.......x...|

PHONK O
  kick  |X.......x...x...|
  snare |........x...X...|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |....x.......x...|

PHONK P
  kick  |X.......x...x...|
  snare |........x...X...|
  chat  |x.xx..x.x.xx..x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |....x.......x...|

PHONK Q
  kick  |X.......x...x...|
  snare |........x...X...|
  chat  |x.xx..x.x.xx..x.|
  ohat  |................|
  clap  |........x.......|
  tom   |....x.......x...|

PHONK R
  kick  |X.......x...x...|
  snare |........x...X...|
  chat  |x.xx..x.x.xx..x.|
  ohat  |................|
  clap  |........x.......|
  tom   |....x.......xxxX|

PHONK S
  kick  |X..x..x.....x...|
  snare |........x.......|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |....x.......x...|

PHONK T
  kick  |X..x..x.....x...|
  snare |........x.......|
  chat  |x.xx..x.x.xx..x.|
  ohat  |................|
  clap  |................|
  tom   |....x.......x...|

PHONK U
  kick  |X..x..x.....x...|
  snare |........x.......|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |....x.......x...|

PHONK V
  kick  |X..x..x.....x...|
  snare |........x.......|
  chat  |x.xx..x.x.xx..x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |....x.......x...|

PHONK W
  kick  |X..x..x.....x...|
  snare |........x.......|
  chat  |x.xx..x.x.xx..x.|
  ohat  |................|
  clap  |........x.......|
  tom   |....x.......x...|

PHONK X
  kick  |X..x..x.....x...|
  snare |........x.......|
  chat  |x.xx..x.x.xx..x.|
  ohat  |................|
  clap  |........x.......|
  tom   |....x.......xxxX|

JERSEY A
  kick  |X...x...x...x...|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

JERSEY B
  kick  |X...x...x...x...|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

JERSEY C
  kick  |X...x...x...x...|
  snare |....X.......X...|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |................|

JERSEY D
  kick  |X...x...x...x...|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

JERSEY E
  kick  |X...x...x...x...|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

JERSEY F
  kick  |X...x...x...x...|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

JERSEY G
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

JERSEY H
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

JERSEY I
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |................|

JERSEY J
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

JERSEY K
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

JERSEY L
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

JERSEY M
  kick  |X...x..x..x...x.|
  snare |....X...o...X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

JERSEY N
  kick  |X...x..x..x...x.|
  snare |....X...o...X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

JERSEY O
  kick  |X...x..x..x...x.|
  snare |....X...o...X...|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |................|

JERSEY P
  kick  |X...x..x..x...x.|
  snare |....X...o...X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

JERSEY Q
  kick  |X...x..x..x...x.|
  snare |....X...o...X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

JERSEY R
  kick  |X...x..x..x...x.|
  snare |....X...o...X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

JERSEY S
  kick  |X..x.x..x..x.x..|
  snare |....X.......X..o|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

JERSEY T
  kick  |X..x.x..x..x.x..|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

JERSEY U
  kick  |X..x.x..x..x.x..|
  snare |....X.......X..o|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |................|

JERSEY V
  kick  |X..x.x..x..x.x..|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

JERSEY W
  kick  |X..x.x..x..x.x..|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

JERSEY X
  kick  |X..x.x..x..x.x..|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

BAILE A
  kick  |X..x..x...x..x..|
  snare |................|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE B
  kick  |X..x..x...x..x..|
  snare |................|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |................|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE C
  kick  |X..x..x...x..x..|
  snare |................|
  chat  |xx.xxx.xxx.xxx.x|
  ohat  |................|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE D
  kick  |X..x..x...x..x..|
  snare |................|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE E
  kick  |X..x..x...x..x..|
  snare |................|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x.x.....x.x...|

BAILE F
  kick  |X..x..x...x..x..|
  snare |................|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x.x.....x.xxxX|

BAILE G
  kick  |X..x..x.x.x..x..|
  snare |....o.......o...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE H
  kick  |X..x..x.x.x..x..|
  snare |....o.......o...|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |................|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE I
  kick  |X..x..x.x.x..x..|
  snare |....o.......o...|
  chat  |xx.xxx.xxx.xxx.x|
  ohat  |................|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE J
  kick  |X..x..x.x.x..x..|
  snare |....o.......o...|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE K
  kick  |X..x..x.x.x..x..|
  snare |....o.......o...|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x.x.....x.x...|

BAILE L
  kick  |X..x..x.x.x..x..|
  snare |....o.......o...|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x.x.....x.xxxX|

BAILE M
  kick  |X.x..x..x.x..x..|
  snare |................|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE N
  kick  |X.x..x..x.x..x..|
  snare |................|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |................|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE O
  kick  |X.x..x..x.x..x..|
  snare |................|
  chat  |xx.xxx.xxx.xxx.x|
  ohat  |................|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE P
  kick  |X.x..x..x.x..x..|
  snare |................|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE Q
  kick  |X.x..x..x.x..x..|
  snare |................|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x.x.....x.x...|

BAILE R
  kick  |X.x..x..x.x..x..|
  snare |................|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x.x.....x.xxxX|

BAILE S
  kick  |X..x..x...x...x.|
  snare |....o..o....o...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE T
  kick  |X..x..x...x...x.|
  snare |....o..o....o...|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |................|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE U
  kick  |X..x..x...x...x.|
  snare |....o..o....o...|
  chat  |xx.xxx.xxx.xxx.x|
  ohat  |................|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE V
  kick  |X..x..x...x...x.|
  snare |....o..o....o...|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..x.x.....x.x...|

BAILE W
  kick  |X..x..x...x...x.|
  snare |....o..o....o...|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x.x.....x.x...|

BAILE X
  kick  |X..x..x...x...x.|
  snare |....o..o....o...|
  chat  |x.xx.x.xx.xx.x.x|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x.x.....x.xxxX|

DEMBOW A
  kick  |X.......x.......|
  snare |...x..x....x..x.|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

DEMBOW B
  kick  |X.......x.......|
  snare |...x..x....x..x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

DEMBOW C
  kick  |X.......x.......|
  snare |...x..x....x..x.|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

DEMBOW D
  kick  |X.......x.......|
  snare |...x..x....x..x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

DEMBOW E
  kick  |X.......x.......|
  snare |...x..x....x..x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

DEMBOW F
  kick  |X.......x.......|
  snare |...x..x....x..x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

DEMBOW G
  kick  |X.......x....x..|
  snare |...x..x....x..x.|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

DEMBOW H
  kick  |X.......x....x..|
  snare |...x..x....x..x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

DEMBOW I
  kick  |X.......x....x..|
  snare |...x..x....x..x.|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

DEMBOW J
  kick  |X.......x....x..|
  snare |...x..x....x..x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

DEMBOW K
  kick  |X.......x....x..|
  snare |...x..x....x..x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

DEMBOW L
  kick  |X.......x....x..|
  snare |...x..x....x..x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

DEMBOW M
  kick  |X.....x.x.......|
  snare |...xX.x....xX.x.|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

DEMBOW N
  kick  |X.....x.x.......|
  snare |...xX.x....xX.x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

DEMBOW O
  kick  |X.....x.x.......|
  snare |...xX.x....xX.x.|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

DEMBOW P
  kick  |X.....x.x.......|
  snare |...xX.x....xX.x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

DEMBOW Q
  kick  |X.....x.x.......|
  snare |...xX.x....xX.x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

DEMBOW R
  kick  |X.....x.x.......|
  snare |...xX.x....xX.x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

DEMBOW S
  kick  |X.......x.....x.|
  snare |...x..x..x.x..x.|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |................|

DEMBOW T
  kick  |X.......x.....x.|
  snare |...x..x..x.x..x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

DEMBOW U
  kick  |X.......x.....x.|
  snare |...x..x..x.x..x.|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |................|

DEMBOW V
  kick  |X.......x.....x.|
  snare |...x..x..x.x..x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |................|

DEMBOW W
  kick  |X.......x.....x.|
  snare |...x..x..x.x..x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |................|

DEMBOW X
  kick  |X.......x.....x.|
  snare |...x..x..x.x..x.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

DANCEHAL A
  kick  |X.......x.......|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL B
  kick  |X.......x.......|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL C
  kick  |X.......x.......|
  snare |....X.......X...|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL D
  kick  |X.......x.......|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL E
  kick  |X.......x.......|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x..x..|

DANCEHAL F
  kick  |X.......x.......|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x.xxxX|

DANCEHAL G
  kick  |X.....x.x.......|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL H
  kick  |X.....x.x.......|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL I
  kick  |X.....x.x.......|
  snare |....X.......X...|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL J
  kick  |X.....x.x.......|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL K
  kick  |X.....x.x.......|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x..x..|

DANCEHAL L
  kick  |X.....x.x.......|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x.xxxX|

DANCEHAL M
  kick  |X.......x....x..|
  snare |....X..o....X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL N
  kick  |X.......x....x..|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL O
  kick  |X.......x....x..|
  snare |....X..o....X...|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL P
  kick  |X.......x....x..|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL Q
  kick  |X.......x....x..|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x..x..|

DANCEHAL R
  kick  |X.......x....x..|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x.xxxX|

DANCEHAL S
  kick  |X..x....x.......|
  snare |....X.......X..o|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL T
  kick  |X..x....x.......|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL U
  kick  |X..x....x.......|
  snare |....X.......X..o|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL V
  kick  |X..x....x.......|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..x..x....x..x..|

DANCEHAL W
  kick  |X..x....x.......|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x..x..|

DANCEHAL X
  kick  |X..x....x.......|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x..x....x.xxxX|

DNB A
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DNB B
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DNB C
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DNB D
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..............x.|
  clap  |................|
  tom   |..............x.|

DNB E
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

DNB F
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

DNB G
  kick  |X.........x...x.|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DNB H
  kick  |X.........x...x.|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DNB I
  kick  |X.........x...x.|
  snare |....X.......X...|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DNB J
  kick  |X.........x...x.|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..............x.|
  clap  |................|
  tom   |..............x.|

DNB K
  kick  |X.........x...x.|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

DNB L
  kick  |X.........x...x.|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

DNB M
  kick  |X.......x.x.....|
  snare |....X..o....X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DNB N
  kick  |X.......x.x.....|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DNB O
  kick  |X.......x.x.....|
  snare |....X..o....X...|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DNB P
  kick  |X.......x.x.....|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..............x.|
  clap  |................|
  tom   |..............x.|

DNB Q
  kick  |X.......x.x.....|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

DNB R
  kick  |X.......x.x.....|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

DNB S
  kick  |X.........x.xx..|
  snare |....X.......X.o.|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DNB T
  kick  |X.........x.xx..|
  snare |....X.......X.o.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DNB U
  kick  |X.........x.xx..|
  snare |....X.......X.o.|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DNB V
  kick  |X.........x.xx..|
  snare |....X.......X.o.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..............x.|
  clap  |................|
  tom   |..............x.|

DNB W
  kick  |X.........x.xx..|
  snare |....X.......X.o.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

DNB X
  kick  |X.........x.xx..|
  snare |....X.......X.o.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

JUNGLE A
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE B
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE C
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |x.xxx.xxx.xxx.xx|
  ohat  |................|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE D
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |...........x....|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE E
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...o...x...o.|

JUNGLE F
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...o...x.xxxX|

JUNGLE G
  kick  |X.....x...x.....|
  snare |....X..o....X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE H
  kick  |X.....x...x.....|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE I
  kick  |X.....x...x.....|
  snare |....X..o....X...|
  chat  |x.xxx.xxx.xxx.xx|
  ohat  |................|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE J
  kick  |X.....x...x.....|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |...........x....|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE K
  kick  |X.....x...x.....|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...o...x...o.|

JUNGLE L
  kick  |X.....x...x.....|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...o...x.xxxX|

JUNGLE M
  kick  |X.........x..x..|
  snare |....X.......X.o.|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE N
  kick  |X.........x..x..|
  snare |....X.......X.o.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE O
  kick  |X.........x..x..|
  snare |....X.......X.o.|
  chat  |x.xxx.xxx.xxx.xx|
  ohat  |................|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE P
  kick  |X.........x..x..|
  snare |....X.......X.o.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |...........x....|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE Q
  kick  |X.........x..x..|
  snare |....X.......X.o.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...o...x...o.|

JUNGLE R
  kick  |X.........x..x..|
  snare |....X.......X.o.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...o...x.xxxX|

JUNGLE S
  kick  |X..x......x.....|
  snare |....X..o..o.X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE T
  kick  |X..x......x.....|
  snare |....X..o..o.X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE U
  kick  |X..x......x.....|
  snare |....X..o..o.X...|
  chat  |x.xxx.xxx.xxx.xx|
  ohat  |................|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE V
  kick  |X..x......x.....|
  snare |....X..o..o.X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |...........x....|
  clap  |................|
  tom   |..x...o...x...o.|

JUNGLE W
  kick  |X..x......x.....|
  snare |....X..o..o.X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...o...x...o.|

JUNGLE X
  kick  |X..x......x.....|
  snare |....X..o..o.X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..x...o...x.xxxX|

UKGAR A
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

UKGAR B
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

UKGAR C
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

UKGAR D
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..............x.|

UKGAR E
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

UKGAR F
  kick  |X.........x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

UKGAR G
  kick  |X.........x...x.|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

UKGAR H
  kick  |X.........x...x.|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

UKGAR I
  kick  |X.........x...x.|
  snare |....X.......X...|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

UKGAR J
  kick  |X.........x...x.|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..............x.|

UKGAR K
  kick  |X.........x...x.|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

UKGAR L
  kick  |X.........x...x.|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

UKGAR M
  kick  |X.......x.x.....|
  snare |....X..o....X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

UKGAR N
  kick  |X.......x.x.....|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

UKGAR O
  kick  |X.......x.x.....|
  snare |....X..o....X...|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

UKGAR P
  kick  |X.......x.x.....|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..............x.|

UKGAR Q
  kick  |X.......x.x.....|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

UKGAR R
  kick  |X.......x.x.....|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

UKGAR S
  kick  |X.........x....x|
  snare |....X.......X..o|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

UKGAR T
  kick  |X.........x....x|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

UKGAR U
  kick  |X.........x....x|
  snare |....X.......X..o|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

UKGAR V
  kick  |X.........x....x|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..............x.|

UKGAR W
  kick  |X.........x....x|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

UKGAR X
  kick  |X.........x....x|
  snare |....X.......X..o|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

BREAK A
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK B
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK C
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |x.xxx.xxx.xxx.xx|
  ohat  |................|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK D
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |.....x......x...|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK E
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..o...o...o...o.|

BREAK F
  kick  |X..x..x...x..x..|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..o...o...o.xxxX|

BREAK G
  kick  |X.....x..x...x..|
  snare |....X..o....X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK H
  kick  |X.....x..x...x..|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK I
  kick  |X.....x..x...x..|
  snare |....X..o....X...|
  chat  |x.xxx.xxx.xxx.xx|
  ohat  |................|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK J
  kick  |X.....x..x...x..|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |.....x......x...|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK K
  kick  |X.....x..x...x..|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..o...o...o...o.|

BREAK L
  kick  |X.....x..x...x..|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..o...o...o.xxxX|

BREAK M
  kick  |X..x......x.x...|
  snare |....X.....x.....|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK N
  kick  |X..x......x.x...|
  snare |....X.....x.....|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK O
  kick  |X..x......x.x...|
  snare |....X.....x.....|
  chat  |x.xxx.xxx.xxx.xx|
  ohat  |................|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK P
  kick  |X..x......x.x...|
  snare |....X.....x.....|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |.....x......x...|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK Q
  kick  |X..x......x.x...|
  snare |....X.....x.....|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..o...o...o...o.|

BREAK R
  kick  |X..x......x.x...|
  snare |....X.....x.....|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..o...o...o.xxxX|

BREAK S
  kick  |X.......x..x....|
  snare |....X.o.....X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK T
  kick  |X.......x..x....|
  snare |....X.o.....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK U
  kick  |X.......x..x....|
  snare |....X.o.....X...|
  chat  |x.xxx.xxx.xxx.xx|
  ohat  |................|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK V
  kick  |X.......x..x....|
  snare |....X.o.....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |.....x......x...|
  clap  |................|
  tom   |..o...o...o...o.|

BREAK W
  kick  |X.......x..x....|
  snare |....X.o.....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..o...o...o...o.|

BREAK X
  kick  |X.......x..x....|
  snare |....X.o.....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..o...o...o.xxxX|

BOOMBAP A
  kick  |X......x..x.....|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

BOOMBAP B
  kick  |X......x..x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

BOOMBAP C
  kick  |X......x..x.....|
  snare |....X.......X...|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

BOOMBAP D
  kick  |X......x..x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..............x.|

BOOMBAP E
  kick  |X......x..x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

BOOMBAP F
  kick  |X......x..x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

BOOMBAP G
  kick  |X.....x...x.....|
  snare |....X.......X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

BOOMBAP H
  kick  |X.....x...x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

BOOMBAP I
  kick  |X.....x...x.....|
  snare |....X.......X...|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

BOOMBAP J
  kick  |X.....x...x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..............x.|

BOOMBAP K
  kick  |X.....x...x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

BOOMBAP L
  kick  |X.....x...x.....|
  snare |....X.......X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

BOOMBAP M
  kick  |X..x......x..x..|
  snare |....X..o....X...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

BOOMBAP N
  kick  |X..x......x..x..|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

BOOMBAP O
  kick  |X..x......x..x..|
  snare |....X..o....X...|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

BOOMBAP P
  kick  |X..x......x..x..|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..............x.|

BOOMBAP Q
  kick  |X..x......x..x..|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

BOOMBAP R
  kick  |X..x......x..x..|
  snare |....X..o....X...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

BOOMBAP S
  kick  |X......x.....x..|
  snare |....X.......X.o.|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

BOOMBAP T
  kick  |X......x.....x..|
  snare |....X.......X.o.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

BOOMBAP U
  kick  |X......x.....x..|
  snare |....X.......X.o.|
  chat  |x.xxx.x.x.xxx.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

BOOMBAP V
  kick  |X......x.....x..|
  snare |....X.......X.o.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..............x.|

BOOMBAP W
  kick  |X......x.....x..|
  snare |....X.......X.o.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

BOOMBAP X
  kick  |X......x.....x..|
  snare |....X.......X.o.|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

DISCO A
  kick  |X...x...x...x...|
  snare |................|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DISCO B
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DISCO C
  kick  |X...x...x...x...|
  snare |................|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DISCO D
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..............x.|

DISCO E
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

DISCO F
  kick  |X...x...x...x...|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

DISCO G
  kick  |X...x...x..xx...|
  snare |........o.......|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DISCO H
  kick  |X...x...x..xx...|
  snare |........o.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DISCO I
  kick  |X...x...x..xx...|
  snare |........o.......|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DISCO J
  kick  |X...x...x..xx...|
  snare |........o.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..............x.|

DISCO K
  kick  |X...x...x..xx...|
  snare |........o.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

DISCO L
  kick  |X...x...x..xx...|
  snare |........o.......|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

DISCO M
  kick  |X..xx...x...x...|
  snare |....o.......o...|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DISCO N
  kick  |X..xx...x...x...|
  snare |....o.......o...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DISCO O
  kick  |X..xx...x...x...|
  snare |....o.......o...|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DISCO P
  kick  |X..xx...x...x...|
  snare |....o.......o...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..............x.|

DISCO Q
  kick  |X..xx...x...x...|
  snare |....o.......o...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

DISCO R
  kick  |X..xx...x...x...|
  snare |....o.......o...|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

DISCO S
  kick  |X...x...x...x..x|
  snare |................|
  chat  |................|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DISCO T
  kick  |X...x...x...x..x|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DISCO U
  kick  |X...x...x...x..x|
  snare |................|
  chat  |xxxxxxxxxxxxxxxx|
  ohat  |................|
  clap  |................|
  tom   |..............x.|

DISCO V
  kick  |X...x...x...x..x|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |..x...x...x...x.|
  clap  |................|
  tom   |..............x.|

DISCO W
  kick  |X...x...x...x..x|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |..............x.|

DISCO X
  kick  |X...x...x...x..x|
  snare |................|
  chat  |x.x.x.x.x.x.x.x.|
  ohat  |................|
  clap  |....X.......X...|
  tom   |............xxxX|

480 barres, 8483 frappes ecrites
```
