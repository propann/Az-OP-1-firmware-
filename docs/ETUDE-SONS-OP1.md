# Étude des kits de batterie : où sont les sons

**163 kits** lus, **3459 tranches distinctes** — médiane **24** sons par kit, maximum 24 ; **122** kits remplissent les 24 pads.

## Ce que dit le fichier

Un patch de batterie de l'OP-1 est un AIFF/AIFC. Son bloc `APPL`, de signature `op-1`, porte un JSON : `type` = `drum`, `octave`, et des tables de 24 valeurs — `start`, `end`, `pitch`, `playmode`, `reverse`, `volume`. `start` et `end` sont des **positions en trames en fixe 12.12** : diviser par 4096 donne la trame dans le SSND. Un pad sans son a `end` = `start`, ou pointe sur la tranche d'un autre pad ; d'où le comptage des tranches **distinctes**.

## Où tombent les extrêmes, kit par kit

Comparaison interne à chaque kit (161 kits comparables) : on demande au kit quel est son son le plus grave, le plus aigu, le plus court, le plus long, et on note le pad. Aucun seuil absolu n'entre ici, donc aucun réglage de l'outil ne peut fabriquer le résultat.

| Le son… | pad le plus souvent | kits | ensuite |
|---|---|---|---|
| le plus grave | **pad 1** | 35 | pad 2 (15), pad 8 (15), pad 3 (10) |
| le plus aigu | **pad 9** | 18 | pad 11 (17), pad 16 (12), pad 4 (12) |
| le plus court | **pad 9** | 19 | pad 1 (16), pad 5 (16), pad 3 (10) |
| le plus long | **pad 24** | 38 | pad 1 (14), pad 16 (11), pad 21 (10) |

## Ce que ça change pour le séquenceur

Aucune place n'est universelle : sur 161 kits comparables, le son le plus grave est sur le **pad 1** dans 35 kits, sur le pad 2 dans 15 — et le plus aigu tombe sur le **pad 9** dans 18 seulement. Un séquenceur ne peut donc pas viser des pads fixes et tomber juste : il lui faut la disposition du kit (STOCK / PACKED dans le plugin `rythmes`) plus un écart, et la mesure dit lequel choisir.

## Le détail de 6 kits

Chaque ligne est une tranche distincte du kit, mesurée dans le SSND, continu retiré. La famille est une lecture de la **fréquence dominante** (< 150 Hz : grave ; 150-500 : grave-médium ; > 2 500 : aigu), pas une identification d'instrument : un kick se cherche dans les lignes graves, une cymbale dans les aiguës.

### user — 24 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | grave | 44 Hz | 354.5 Hz | 95 % | 2 % | 205.9 ms | -10.39 dBFS |
| 2 | grave | 57 Hz | 61.4 Hz | 100 % | 0 % | 332.4 ms | -12.66 dBFS |
| 3 | perc | 1081 Hz | 2118.2 Hz | 2 % | 5 % | 209.0 ms | -10.09 dBFS |
| 4 | grave-médium | 243 Hz | 6086.3 Hz | 1 % | 57 % | 317.4 ms | -20.81 dBFS |
| 5 | aigu long | 13692 Hz | 11486.9 Hz | 0 % | 95 % | 417.8 ms | -32.1 dBFS |
| 6 | grave | 148 Hz | 1665.2 Hz | 35 % | 3 % | 337.8 ms | -12.67 dBFS |
| 7 | aigu court | 5941 Hz | 6836.3 Hz | 0 % | 31 % | 267.5 ms | -25.75 dBFS |
| 8 | aigu court | 4863 Hz | 6215.2 Hz | 0 % | 35 % | 249.2 ms | -25.31 dBFS |
| 9 | aigu court | 6726 Hz | 6452.8 Hz | 0 % | 40 % | 110.0 ms | -31.67 dBFS |
| 10 | grave | 87 Hz | 746.0 Hz | 60 % | 1 % | 308.8 ms | -26.49 dBFS |
| 11 | aigu court | 5947 Hz | 7005.7 Hz | 0 % | 57 % | 137.2 ms | -30.3 dBFS |
| 12 | grave-médium | 495 Hz | 1035.3 Hz | 0 % | 0 % | 423.3 ms | -18.93 dBFS |
| 13 | grave | 53 Hz | 56.4 Hz | 100 % | 0 % | 319.2 ms | -9.9 dBFS |
| 14 | aigu long | 7348 Hz | 9713.2 Hz | 0 % | 95 % | 881.7 ms | -27.34 dBFS |
| 15 | médium bruité | 880 Hz | 6528.6 Hz | 1 % | 65 % | 769.7 ms | -30.81 dBFS |
| 16 | aigu court | 7179 Hz | 8108.6 Hz | 0 % | 73 % | 368.0 ms | -14.14 dBFS |
| 17 | grave | 54 Hz | 114.6 Hz | 96 % | 0 % | 865.8 ms | -12.86 dBFS |
| 18 | perc | 906 Hz | 1064.1 Hz | 0 % | 0 % | 285.9 ms | -19.62 dBFS |
| 19 | perc | 1764 Hz | 3134.7 Hz | 7 % | 12 % | 356.6 ms | -27.58 dBFS |
| 20 | grave | 51 Hz | 5556.3 Hz | 12 % | 36 % | 388.0 ms | -18.32 dBFS |
| 21 | grave | 57 Hz | 141.1 Hz | 93 % | 0 % | 374.3 ms | -9.7 dBFS |
| 22 | grave | 43 Hz | 127.3 Hz | 96 % | 0 % | 649.8 ms | -15.18 dBFS |
| 23 | grave | 48 Hz | 48.8 Hz | 100 % | 0 % | 915.6 ms | -7.53 dBFS |
| 24 | grave | 40 Hz | 75.8 Hz | 97 % | 0 % | 1473.5 ms | -7.98 dBFS |

### boombap2 — 24 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | grave-médium | 201 Hz | 6175.8 Hz | 1 % | 45 % | 148.9 ms | -5.48 dBFS |
| 2 | grave | 88 Hz | 7166.0 Hz | 3 % | 52 % | 248.6 ms | -5.12 dBFS |
| 3 | aigu court | 7680 Hz | 7988.1 Hz | 1 % | 60 % | 149.3 ms | -5.61 dBFS |
| 4 | aigu court | 13043 Hz | 8310.0 Hz | 1 % | 61 % | 149.3 ms | -5.18 dBFS |
| 5 | aigu court | 4555 Hz | 8130.9 Hz | 1 % | 60 % | 247.7 ms | -5.4 dBFS |
| 6 | aigu long | 15797 Hz | 8259.8 Hz | 1 % | 61 % | 743.0 ms | -5.8 dBFS |
| 7 | aigu court | 6744 Hz | 8178.6 Hz | 1 % | 62 % | 247.6 ms | -8.56 dBFS |
| 8 | aigu court | 6808 Hz | 8540.6 Hz | 1 % | 69 % | 247.6 ms | -10.05 dBFS |
| 9 | aigu court | 11660 Hz | 8271.3 Hz | 1 % | 63 % | 135.1 ms | -5.53 dBFS |
| 10 | aigu court | 2686 Hz | 6756.1 Hz | 2 % | 44 % | 149.3 ms | -5.04 dBFS |
| 11 | grave | 79 Hz | 7696.2 Hz | 7 % | 56 % | 50.3 ms | -5.74 dBFS |
| 12 | aigu court | 13551 Hz | 8261.1 Hz | 1 % | 61 % | 99.3 ms | -5.04 dBFS |
| 13 | médium bruité | 2150 Hz | 8171.1 Hz | 1 % | 60 % | 199.0 ms | -5.33 dBFS |
| 14 | aigu court | 6981 Hz | 8430.2 Hz | 1 % | 64 % | 234.2 ms | -8.55 dBFS |
| 15 | aigu long | 22050 Hz | 8057.5 Hz | 1 % | 61 % | 749.1 ms | -4.98 dBFS |
| 16 | grave | 124 Hz | 1856.4 Hz | 37 % | 9 % | 375.0 ms | -7.22 dBFS |
| 17 | médium bruité | 535 Hz | 3319.5 Hz | 9 % | 21 % | 246.9 ms | -7.4 dBFS |
| 18 | médium bruité | 694 Hz | 7527.7 Hz | 1 % | 55 % | 175.9 ms | -5.94 dBFS |
| 19 | aigu long | 3879 Hz | 8143.0 Hz | 1 % | 61 % | 1689.3 ms | -6.4 dBFS |
| 20 | médium bruité | 939 Hz | 5879.6 Hz | 1 % | 38 % | 1696.2 ms | -13.27 dBFS |
| 21 | médium bruité | 1947 Hz | 6986.6 Hz | 1 % | 49 % | 261.0 ms | -9.36 dBFS |
| 22 | médium bruité | 883 Hz | 5978.8 Hz | 1 % | 40 % | 970.5 ms | -11.88 dBFS |
| 23 | aigu court | 21210 Hz | 8110.7 Hz | 0 % | 63 % | 247.6 ms | -13.31 dBFS |
| 24 | médium bruité | 2334 Hz | 8316.5 Hz | 0 % | 61 % | 209.1 ms | -7.21 dBFS |

### 20871223_2052 — 24 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | aigu court | 7771 Hz | 7881.3 Hz | 1 % | 57 % | 152.4 ms | -4.89 dBFS |
| 2 | aigu court | 16306 Hz | 8357.1 Hz | 1 % | 63 % | 154.2 ms | -4.83 dBFS |
| 3 | médium bruité | 2186 Hz | 6616.3 Hz | 2 % | 47 % | 221.4 ms | -4.66 dBFS |
| 4 | aigu court | 3307 Hz | 7674.5 Hz | 1 % | 56 % | 309.0 ms | -4.92 dBFS |
| 5 | médium bruité | 2460 Hz | 7596.1 Hz | 1 % | 55 % | 347.9 ms | -4.81 dBFS |
| 6 | grave-médium | 231 Hz | 4770.8 Hz | 2 % | 28 % | 390.4 ms | -6.76 dBFS |
| 7 | aigu court | 19353 Hz | 7849.6 Hz | 1 % | 58 % | 177.0 ms | -5.14 dBFS |
| 8 | médium bruité | 1192 Hz | 7360.6 Hz | 1 % | 53 % | 637.8 ms | -7.24 dBFS |
| 9 | aigu court | 13941 Hz | 8602.8 Hz | 0 % | 63 % | 96.1 ms | -8.32 dBFS |
| 10 | médium bruité | 689 Hz | 8079.3 Hz | 1 % | 59 % | 249.6 ms | -4.85 dBFS |
| 11 | médium bruité | 1623 Hz | 8104.1 Hz | 1 % | 60 % | 431.3 ms | -5.1 dBFS |
| 12 | grave | 62 Hz | 7715.8 Hz | 1 % | 57 % | 876.6 ms | -4.83 dBFS |
| 13 | grave | 97 Hz | 7980.8 Hz | 2 % | 59 % | 772.4 ms | -5.1 dBFS |
| 14 | aigu court | 6782 Hz | 8083.5 Hz | 0 % | 62 % | 100.9 ms | -5.61 dBFS |
| 15 | aigu long | 14468 Hz | 8357.2 Hz | 1 % | 62 % | 618.6 ms | -5.35 dBFS |
| 16 | aigu long | 8166 Hz | 8262.2 Hz | 1 % | 62 % | 433.2 ms | -4.84 dBFS |
| 17 | aigu court | 14193 Hz | 8193.0 Hz | 1 % | 60 % | 209.7 ms | -5.46 dBFS |
| 18 | aigu court | 10758 Hz | 8254.9 Hz | 1 % | 61 % | 255.1 ms | -4.83 dBFS |
| 19 | aigu court | 11161 Hz | 7855.5 Hz | 1 % | 58 % | 212.6 ms | -4.95 dBFS |
| 20 | aigu court | 12768 Hz | 8135.8 Hz | 1 % | 60 % | 247.8 ms | -4.87 dBFS |
| 21 | aigu court | 21535 Hz | 8121.0 Hz | 1 % | 60 % | 217.3 ms | -5.25 dBFS |
| 22 | aigu court | 10779 Hz | 8141.7 Hz | 1 % | 61 % | 357.4 ms | -4.8 dBFS |
| 23 | grave | 48 Hz | 7808.7 Hz | 4 % | 57 % | 1442.2 ms | -4.84 dBFS |
| 24 | aigu court | 17035 Hz | 8113.2 Hz | 1 % | 61 % | 379.5 ms | -5.04 dBFS |

### po-12 — 17 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 8 | médium bruité | 2336 Hz | 6708.6 Hz | 1 % | 45 % | 423.5 ms | -4.72 dBFS |
| 9 | aigu court | 4761 Hz | 7946.0 Hz | 1 % | 58 % | 178.7 ms | -5.37 dBFS |
| 10 | aigu long | 4737 Hz | 8061.4 Hz | 1 % | 60 % | 579.1 ms | -5.52 dBFS |
| 11 | aigu court | 3629 Hz | 8079.0 Hz | 1 % | 60 % | 340.8 ms | -5.63 dBFS |
| 12 | aigu court | 16760 Hz | 8495.4 Hz | 3 % | 69 % | 22.5 ms | -31.77 dBFS |
| 13 | aigu court | 17299 Hz | 8214.6 Hz | 1 % | 69 % | 27.6 ms | -31.08 dBFS |
| 14 | aigu court | 17042 Hz | 8089.3 Hz | 3 % | 69 % | 37.1 ms | -32.15 dBFS |
| 15 | aigu court | 16962 Hz | 8026.9 Hz | 1 % | 67 % | 43.3 ms | -31.87 dBFS |
| 16 | aigu court | 11732 Hz | 8399.5 Hz | 1 % | 64 % | 133.7 ms | -8.18 dBFS |
| 17 | médium bruité | 1750 Hz | 8143.7 Hz | 1 % | 61 % | 219.4 ms | -7.2 dBFS |
| 18 | médium bruité | 2363 Hz | 6166.6 Hz | 0 % | 38 % | 548.1 ms | -5.88 dBFS |
| 19 | grave-médium | 371 Hz | 8023.0 Hz | 1 % | 59 % | 472.3 ms | -6.59 dBFS |
| 20 | aigu court | 16867 Hz | 8033.9 Hz | 0 % | 60 % | 103.7 ms | -10.7 dBFS |
| 21 | aigu court | 16837 Hz | 8382.9 Hz | 1 % | 72 % | 80.5 ms | -31.76 dBFS |
| 22 | aigu court | 17027 Hz | 9150.9 Hz | 1 % | 72 % | 126.9 ms | -11.57 dBFS |
| 23 | médium bruité | 2236 Hz | 5464.4 Hz | 1 % | 34 % | 193.7 ms | -9.24 dBFS |
| 24 | silence | 0 Hz | 0.0 Hz | 0 % | 0 % | 0.2 ms | -96.0 dBFS |

### user — 24 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | grave | 42 Hz | 45.8 Hz | 100 % | 0 % | 240.6 ms | -9.16 dBFS |
| 2 | grave | 46 Hz | 48.2 Hz | 100 % | 0 % | 539.8 ms | -11.43 dBFS |
| 3 | grave | 44 Hz | 47.3 Hz | 100 % | 0 % | 366.5 ms | -9.82 dBFS |
| 4 | grave | 54 Hz | 61.4 Hz | 100 % | 0 % | 277.5 ms | -11.09 dBFS |
| 5 | grave | 41 Hz | 120.7 Hz | 92 % | 0 % | 338.0 ms | -15.3 dBFS |
| 6 | grave | 40 Hz | 57.8 Hz | 98 % | 0 % | 652.2 ms | -9.29 dBFS |
| 7 | grave | 62 Hz | 76.0 Hz | 96 % | 0 % | 678.2 ms | -9.11 dBFS |
| 8 | grave | 51 Hz | 57.4 Hz | 100 % | 0 % | 680.2 ms | -11.18 dBFS |
| 9 | grave | 110 Hz | 140.4 Hz | 88 % | 0 % | 713.7 ms | -8.69 dBFS |
| 10 | grave | 70 Hz | 89.1 Hz | 95 % | 0 % | 418.5 ms | -4.22 dBFS |
| 11 | grave | 51 Hz | 67.0 Hz | 100 % | 0 % | 495.3 ms | -6.72 dBFS |
| 12 | grave | 40 Hz | 58.7 Hz | 99 % | 0 % | 487.9 ms | -4.84 dBFS |
| 13 | grave | 129 Hz | 147.6 Hz | 96 % | 0 % | 681.1 ms | -8.14 dBFS |
| 14 | grave | 40 Hz | 76.1 Hz | 97 % | 0 % | 557.3 ms | -5.25 dBFS |
| 15 | grave | 138 Hz | 225.5 Hz | 41 % | 0 % | 196.2 ms | -10.58 dBFS |
| 16 | grave | 66 Hz | 981.3 Hz | 70 % | 5 % | 211.9 ms | -11.23 dBFS |
| 17 | grave | 132 Hz | 153.0 Hz | 92 % | 0 % | 577.2 ms | -9.94 dBFS |
| 18 | grave | 62 Hz | 64.1 Hz | 99 % | 0 % | 610.1 ms | -12.59 dBFS |
| 19 | grave | 102 Hz | 111.5 Hz | 99 % | 0 % | 494.9 ms | -12.27 dBFS |
| 20 | grave-médium | 164 Hz | 173.8 Hz | 33 % | 0 % | 381.2 ms | -11.63 dBFS |
| 21 | grave-médium | 324 Hz | 349.2 Hz | 0 % | 0 % | 333.6 ms | -11.92 dBFS |
| 22 | grave | 51 Hz | 64.6 Hz | 98 % | 0 % | 523.1 ms | -7.38 dBFS |
| 23 | grave | 51 Hz | 66.2 Hz | 97 % | 0 % | 627.7 ms | -6.61 dBFS |
| 24 | grave | 132 Hz | 165.4 Hz | 85 % | 0 % | 743.0 ms | -6.58 dBFS |

### user — 24 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | grave | 81 Hz | 89.0 Hz | 98 % | 0 % | 296.6 ms | -14.12 dBFS |
| 2 | grave | 58 Hz | 62.0 Hz | 100 % | 0 % | 242.5 ms | -12.75 dBFS |
| 3 | grave | 99 Hz | 107.5 Hz | 91 % | 0 % | 182.4 ms | -16.2 dBFS |
| 4 | grave | 60 Hz | 78.8 Hz | 96 % | 0 % | 184.6 ms | -16.17 dBFS |
| 5 | perc | 1913 Hz | 2657.4 Hz | 0 % | 5 % | 332.5 ms | -19.04 dBFS |
| 6 | grave-médium | 180 Hz | 1628.7 Hz | 1 % | 1 % | 293.8 ms | -18.92 dBFS |
| 7 | aigu long | 3426 Hz | 4091.6 Hz | 0 % | 1 % | 1053.2 ms | -22.7 dBFS |
| 8 | perc | 1269 Hz | 1526.0 Hz | 0 % | 1 % | 301.8 ms | -18.05 dBFS |
| 9 | médium bruité | 1815 Hz | 4275.5 Hz | 0 % | 22 % | 209.9 ms | -20.7 dBFS |
| 10 | grave-médium | 202 Hz | 1652.2 Hz | 1 % | 1 % | 227.7 ms | -16.11 dBFS |
| 11 | aigu court | 4363 Hz | 5037.5 Hz | 0 % | 27 % | 215.2 ms | -22.17 dBFS |
| 12 | perc | 1588 Hz | 1956.1 Hz | 0 % | 1 % | 393.5 ms | -17.98 dBFS |
| 13 | perc | 1227 Hz | 3218.0 Hz | 0 % | 15 % | 678.1 ms | -26.84 dBFS |
| 14 | perc | 1243 Hz | 1696.1 Hz | 1 % | 1 % | 227.7 ms | -16.11 dBFS |
| 15 | aigu court | 8881 Hz | 8369.8 Hz | 0 % | 71 % | 278.1 ms | -22.35 dBFS |
| 16 | aigu court | 4302 Hz | 7198.8 Hz | 0 % | 47 % | 261.3 ms | -20.48 dBFS |
| 17 | aigu court | 13064 Hz | 11559.3 Hz | 0 % | 91 % | 227.0 ms | -21.22 dBFS |
| 18 | aigu court | 10618 Hz | 10042.7 Hz | 0 % | 83 % | 312.9 ms | -20.93 dBFS |
| 19 | aigu court | 7197 Hz | 7284.9 Hz | 0 % | 68 % | 371.1 ms | -23.68 dBFS |
| 20 | grave | 137 Hz | 146.0 Hz | 96 % | 0 % | 1052.6 ms | -14.98 dBFS |
| 21 | grave | 86 Hz | 90.6 Hz | 100 % | 0 % | 1816.3 ms | -12.92 dBFS |
| 22 | grave | 110 Hz | 116.3 Hz | 99 % | 0 % | 990.7 ms | -7.67 dBFS |
| 23 | grave | 116 Hz | 117.0 Hz | 99 % | 0 % | 990.7 ms | -7.66 dBFS |
| 24 | perc | 1475 Hz | 1521.8 Hz | 1 % | 1 % | 742.8 ms | -33.07 dBFS |

