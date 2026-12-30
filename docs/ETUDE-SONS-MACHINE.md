# Étude des kits de batterie : où sont les sons

**19 kits** lus, **369 tranches distinctes** — médiane **24** sons par kit, maximum 24 ; **13** kits remplissent les 24 pads.

## Ce que dit le fichier

Un patch de batterie de l'OP-1 est un AIFF/AIFC. Son bloc `APPL`, de signature `op-1`, porte un JSON : `type` = `drum`, `octave`, et des tables de 24 valeurs — `start`, `end`, `pitch`, `playmode`, `reverse`, `volume`. `start` et `end` sont des **positions en trames en fixe 12.12** : diviser par 4096 donne la trame dans le SSND. Un pad sans son a `end` = `start`, ou pointe sur la tranche d'un autre pad ; d'où le comptage des tranches **distinctes**.

## Où tombent les extrêmes, kit par kit

Comparaison interne à chaque kit (18 kits comparables) : on demande au kit quel est son son le plus grave, le plus aigu, le plus court, le plus long, et on note le pad. Aucun seuil absolu n'entre ici, donc aucun réglage de l'outil ne peut fabriquer le résultat.

| Le son… | pad le plus souvent | kits | ensuite |
|---|---|---|---|
| le plus grave | **pad 2** | 3 | pad 19 (2), pad 1 (2), pad 23 (2) |
| le plus aigu | **pad 2** | 3 | pad 8 (3), pad 5 (2), pad 20 (2) |
| le plus court | **pad 9** | 4 | pad 19 (2), pad 18 (2), pad 10 (1) |
| le plus long | **pad 16** | 4 | pad 17 (2), pad 14 (2), pad 20 (2) |

## Ce que ça change pour le séquenceur

Aucune place n'est universelle : sur 18 kits comparables, le son le plus grave est sur le **pad 2** dans 3 kits, sur le pad 19 dans 2 — et le plus aigu tombe sur le **pad 2** dans 3 seulement. Un séquenceur ne peut donc pas viser des pads fixes et tomber juste : il lui faut la disposition du kit (STOCK / PACKED dans le plugin `rythmes`) plus un écart, et la mesure dit lequel choisir.

## Le détail de 19 kits

Chaque ligne est une tranche distincte du kit, mesurée dans le SSND, continu retiré. La famille est une lecture de la **fréquence dominante** (< 150 Hz : grave ; 150-500 : grave-médium ; > 2 500 : aigu), pas une identification d'instrument : un kick se cherche dans les lignes graves, une cymbale dans les aiguës.

### mfdoom77 — 19 sons, dernier pad rempli : 19

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | aigu long | 2912 Hz | 8208.7 Hz | 1 % | 60 % | 527.6 ms | -9.04 dBFS |
| 2 | aigu long | 6153 Hz | 8200.0 Hz | 1 % | 61 % | 560.5 ms | -7.9 dBFS |
| 3 | aigu court | 11027 Hz | 8242.2 Hz | 0 % | 61 % | 235.6 ms | -5.8 dBFS |
| 4 | aigu long | 22050 Hz | 8106.2 Hz | 1 % | 59 % | 838.2 ms | -5.6 dBFS |
| 5 | aigu court | 11026 Hz | 8254.4 Hz | 1 % | 61 % | 205.1 ms | -5.45 dBFS |
| 6 | aigu long | 22050 Hz | 8135.3 Hz | 1 % | 60 % | 468.2 ms | -5.76 dBFS |
| 7 | aigu long | 11025 Hz | 8218.6 Hz | 1 % | 60 % | 705.2 ms | -5.45 dBFS |
| 8 | grave-médium | 374 Hz | 7835.7 Hz | 1 % | 58 % | 705.2 ms | -5.35 dBFS |
| 9 | grave-médium | 374 Hz | 7835.7 Hz | 1 % | 58 % | 774.9 ms | -5.29 dBFS |
| 10 | aigu long | 21598 Hz | 8021.5 Hz | 1 % | 60 % | 865.0 ms | -6.35 dBFS |
| 11 | grave-médium | 412 Hz | 7854.3 Hz | 1 % | 58 % | 840.9 ms | -6.42 dBFS |
| 12 | aigu long | 16319 Hz | 8031.8 Hz | 1 % | 59 % | 469.2 ms | -5.29 dBFS |
| 13 | aigu long | 21956 Hz | 8078.5 Hz | 1 % | 60 % | 712.9 ms | -4.82 dBFS |
| 14 | aigu long | 9154 Hz | 8143.9 Hz | 1 % | 60 % | 778.5 ms | -5.05 dBFS |
| 15 | aigu long | 21956 Hz | 8114.1 Hz | 1 % | 61 % | 712.9 ms | -4.89 dBFS |
| 16 | aigu long | 16123 Hz | 8110.4 Hz | 1 % | 60 % | 877.5 ms | -5.03 dBFS |
| 17 | grave-médium | 151 Hz | 6729.3 Hz | 4 % | 48 % | 928.8 ms | -5.0 dBFS |
| 18 | médium bruité | 560 Hz | 6043.7 Hz | 1 % | 40 % | 834.4 ms | -4.8 dBFS |
| 19 | médium bruité | 2220 Hz | 5771.8 Hz | 2 % | 36 % | 184.2 ms | -5.24 dBFS |

### bronze — 24 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | aigu court | 4640 Hz | 6700.7 Hz | 1 % | 47 % | 317.2 ms | -4.93 dBFS |
| 2 | aigu long | 14486 Hz | 8450.1 Hz | 1 % | 63 % | 767.5 ms | -4.8 dBFS |
| 3 | aigu court | 22050 Hz | 8227.1 Hz | 1 % | 63 % | 219.0 ms | -6.43 dBFS |
| 4 | grave-médium | 342 Hz | 7928.7 Hz | 1 % | 59 % | 187.1 ms | -5.16 dBFS |
| 5 | médium bruité | 1340 Hz | 4741.1 Hz | 2 % | 27 % | 602.0 ms | -8.75 dBFS |
| 6 | aigu court | 6635 Hz | 8181.7 Hz | 1 % | 61 % | 239.5 ms | -5.47 dBFS |
| 7 | aigu long | 16529 Hz | 8157.2 Hz | 1 % | 61 % | 648.6 ms | -5.76 dBFS |
| 8 | médium bruité | 503 Hz | 4184.0 Hz | 2 % | 21 % | 392.0 ms | -5.09 dBFS |
| 9 | grave | 41 Hz | 7894.7 Hz | 1 % | 58 % | 122.9 ms | -6.01 dBFS |
| 10 | aigu long | 6691 Hz | 7664.0 Hz | 1 % | 60 % | 918.0 ms | -4.89 dBFS |
| 11 | aigu court | 19027 Hz | 8163.7 Hz | 1 % | 59 % | 240.2 ms | -5.29 dBFS |
| 12 | aigu long | 6412 Hz | 8178.7 Hz | 1 % | 62 % | 835.9 ms | -4.93 dBFS |
| 13 | grave-médium | 431 Hz | 5315.6 Hz | 2 % | 33 % | 360.0 ms | -5.03 dBFS |
| 14 | aigu long | 12072 Hz | 8124.9 Hz | 1 % | 61 % | 1368.7 ms | -6.06 dBFS |
| 15 | médium bruité | 2325 Hz | 5508.7 Hz | 2 % | 34 % | 343.7 ms | -5.69 dBFS |
| 16 | aigu court | 3847 Hz | 7306.4 Hz | 1 % | 51 % | 293.4 ms | -5.05 dBFS |
| 17 | grave | 87 Hz | 6946.0 Hz | 7 % | 52 % | 205.8 ms | -4.74 dBFS |
| 18 | aigu long | 14578 Hz | 8060.6 Hz | 1 % | 60 % | 760.3 ms | -4.74 dBFS |
| 19 | aigu court | 11077 Hz | 8111.7 Hz | 1 % | 60 % | 248.5 ms | -5.79 dBFS |
| 20 | aigu long | 11722 Hz | 7946.3 Hz | 1 % | 58 % | 449.8 ms | -5.25 dBFS |
| 21 | médium bruité | 1451 Hz | 7657.3 Hz | 1 % | 56 % | 326.7 ms | -4.84 dBFS |
| 22 | grave-médium | 285 Hz | 6974.4 Hz | 1 % | 50 % | 252.9 ms | -4.92 dBFS |
| 23 | grave-médium | 340 Hz | 7564.3 Hz | 1 % | 55 % | 309.1 ms | -4.99 dBFS |
| 24 | aigu court | 13493 Hz | 7921.7 Hz | 1 % | 59 % | 366.1 ms | -5.04 dBFS |

### awa beef — 24 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | grave | 109 Hz | 5351.6 Hz | 2 % | 33 % | 311.0 ms | -4.81 dBFS |
| 2 | grave-médium | 272 Hz | 2771.5 Hz | 9 % | 13 % | 312.1 ms | -6.05 dBFS |
| 3 | aigu long | 4161 Hz | 6615.6 Hz | 1 % | 44 % | 413.0 ms | -7.85 dBFS |
| 4 | grave-médium | 208 Hz | 6105.5 Hz | 3 % | 43 % | 254.6 ms | -6.37 dBFS |
| 5 | médium bruité | 977 Hz | 4891.0 Hz | 3 % | 29 % | 418.5 ms | -8.34 dBFS |
| 6 | aigu long | 3060 Hz | 6750.0 Hz | 1 % | 46 % | 499.0 ms | -7.78 dBFS |
| 7 | aigu court | 6670 Hz | 7951.0 Hz | 0 % | 59 % | 309.3 ms | -5.3 dBFS |
| 8 | aigu court | 18304 Hz | 8139.1 Hz | 1 % | 61 % | 158.8 ms | -5.3 dBFS |
| 9 | aigu court | 8626 Hz | 7421.1 Hz | 1 % | 56 % | 318.0 ms | -9.63 dBFS |
| 10 | aigu court | 8634 Hz | 7320.1 Hz | 0 % | 54 % | 311.4 ms | -10.39 dBFS |
| 11 | aigu long | 19531 Hz | 8257.8 Hz | 1 % | 62 % | 752.5 ms | -7.28 dBFS |
| 12 | aigu court | 3520 Hz | 7582.0 Hz | 1 % | 55 % | 311.7 ms | -7.35 dBFS |
| 13 | aigu court | 3488 Hz | 7233.2 Hz | 1 % | 53 % | 194.4 ms | -7.2 dBFS |
| 14 | aigu long | 20648 Hz | 8195.6 Hz | 0 % | 61 % | 871.5 ms | -6.5 dBFS |
| 15 | médium bruité | 929 Hz | 7956.4 Hz | 1 % | 58 % | 979.5 ms | -5.49 dBFS |
| 16 | aigu long | 6377 Hz | 8108.1 Hz | 1 % | 60 % | 1195.4 ms | -5.92 dBFS |
| 17 | médium bruité | 592 Hz | 8035.0 Hz | 1 % | 60 % | 503.1 ms | -5.46 dBFS |
| 18 | grave-médium | 314 Hz | 7586.3 Hz | 1 % | 56 % | 140.2 ms | -7.43 dBFS |
| 19 | grave-médium | 192 Hz | 6292.3 Hz | 3 % | 43 % | 161.3 ms | -5.03 dBFS |
| 20 | grave-médium | 247 Hz | 7213.4 Hz | 1 % | 53 % | 173.8 ms | -5.87 dBFS |
| 21 | aigu long | 10928 Hz | 8276.6 Hz | 1 % | 62 % | 844.4 ms | -6.21 dBFS |
| 22 | grave | 43 Hz | 4272.4 Hz | 8 % | 28 % | 377.2 ms | -6.64 dBFS |
| 23 | médium bruité | 1238 Hz | 4936.5 Hz | 1 % | 29 % | 498.9 ms | -10.7 dBFS |
| 24 | médium bruité | 1052 Hz | 5467.0 Hz | 1 % | 35 % | 454.0 ms | -8.69 dBFS |

### gallium — 24 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | médium bruité | 1303 Hz | 4103.6 Hz | 2 % | 22 % | 338.5 ms | -4.86 dBFS |
| 2 | grave-médium | 297 Hz | 6286.3 Hz | 1 % | 42 % | 229.1 ms | -4.88 dBFS |
| 3 | aigu court | 14952 Hz | 8206.4 Hz | 0 % | 62 % | 188.1 ms | -4.94 dBFS |
| 4 | aigu court | 13143 Hz | 8056.8 Hz | 1 % | 60 % | 153.3 ms | -5.04 dBFS |
| 5 | aigu court | 5872 Hz | 8134.3 Hz | 1 % | 59 % | 157.9 ms | -4.92 dBFS |
| 6 | aigu court | 3861 Hz | 7972.5 Hz | 1 % | 57 % | 104.6 ms | -4.88 dBFS |
| 7 | aigu court | 8951 Hz | 7979.6 Hz | 1 % | 58 % | 273.3 ms | -5.05 dBFS |
| 8 | aigu court | 3794 Hz | 6499.8 Hz | 2 % | 45 % | 237.2 ms | -4.99 dBFS |
| 9 | médium bruité | 2096 Hz | 8240.4 Hz | 1 % | 61 % | 163.1 ms | -5.02 dBFS |
| 10 | aigu court | 7248 Hz | 7785.7 Hz | 2 % | 57 % | 42.5 ms | -5.78 dBFS |
| 11 | aigu court | 5064 Hz | 8254.5 Hz | 1 % | 62 % | 223.4 ms | -4.91 dBFS |
| 12 | aigu court | 14649 Hz | 8583.5 Hz | 0 % | 63 % | 71.7 ms | -5.71 dBFS |
| 13 | aigu court | 12171 Hz | 7554.3 Hz | 1 % | 56 % | 265.0 ms | -4.92 dBFS |
| 14 | grave-médium | 185 Hz | 4684.0 Hz | 2 % | 27 % | 367.2 ms | -5.4 dBFS |
| 15 | aigu court | 3617 Hz | 8292.4 Hz | 1 % | 61 % | 335.1 ms | -5.4 dBFS |
| 16 | aigu court | 12858 Hz | 8227.6 Hz | 1 % | 61 % | 165.0 ms | -5.62 dBFS |
| 17 | aigu court | 3980 Hz | 7885.5 Hz | 1 % | 57 % | 145.2 ms | -4.94 dBFS |
| 18 | médium bruité | 1117 Hz | 7035.1 Hz | 1 % | 50 % | 98.5 ms | -5.55 dBFS |
| 19 | grave | 51 Hz | 8206.2 Hz | 1 % | 62 % | 331.8 ms | -4.88 dBFS |
| 20 | aigu long | 16540 Hz | 8752.4 Hz | 1 % | 65 % | 709.5 ms | -4.8 dBFS |
| 21 | médium bruité | 1677 Hz | 8083.2 Hz | 1 % | 60 % | 217.0 ms | -5.15 dBFS |
| 22 | aigu court | 6177 Hz | 8246.8 Hz | 1 % | 60 % | 318.8 ms | -4.86 dBFS |
| 23 | aigu court | 18451 Hz | 7897.7 Hz | 1 % | 58 % | 321.0 ms | -5.03 dBFS |
| 24 | aigu long | 4277 Hz | 7961.3 Hz | 1 % | 59 % | 664.0 ms | -6.27 dBFS |

### neoprene — 24 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | médium bruité | 1796 Hz | 7424.5 Hz | 1 % | 55 % | 141.4 ms | -4.9 dBFS |
| 2 | médium bruité | 702 Hz | 8082.4 Hz | 1 % | 61 % | 155.3 ms | -5.69 dBFS |
| 3 | aigu court | 15866 Hz | 8238.4 Hz | 1 % | 61 % | 264.5 ms | -4.83 dBFS |
| 4 | aigu court | 15590 Hz | 8107.9 Hz | 1 % | 60 % | 339.4 ms | -5.19 dBFS |
| 5 | aigu court | 21378 Hz | 8158.7 Hz | 1 % | 60 % | 186.1 ms | -5.34 dBFS |
| 6 | aigu court | 14462 Hz | 8145.9 Hz | 1 % | 61 % | 218.3 ms | -4.98 dBFS |
| 7 | aigu court | 6224 Hz | 8070.7 Hz | 1 % | 59 % | 262.5 ms | -5.0 dBFS |
| 8 | aigu long | 9103 Hz | 7908.0 Hz | 1 % | 59 % | 400.5 ms | -5.09 dBFS |
| 9 | aigu court | 16880 Hz | 7997.3 Hz | 1 % | 60 % | 104.7 ms | -5.59 dBFS |
| 10 | aigu court | 10419 Hz | 7937.5 Hz | 1 % | 59 % | 262.7 ms | -4.76 dBFS |
| 11 | aigu court | 7713 Hz | 8185.9 Hz | 1 % | 62 % | 247.3 ms | -5.09 dBFS |
| 12 | aigu court | 7994 Hz | 7999.6 Hz | 1 % | 60 % | 179.1 ms | -4.82 dBFS |
| 13 | aigu court | 21381 Hz | 8028.0 Hz | 1 % | 58 % | 298.3 ms | -4.86 dBFS |
| 14 | aigu court | 15242 Hz | 7915.3 Hz | 2 % | 58 % | 110.6 ms | -5.12 dBFS |
| 15 | médium bruité | 879 Hz | 8137.2 Hz | 1 % | 60 % | 254.9 ms | -5.06 dBFS |
| 16 | médium bruité | 2211 Hz | 8149.3 Hz | 1 % | 60 % | 317.1 ms | -5.23 dBFS |
| 17 | aigu court | 4146 Hz | 7876.7 Hz | 1 % | 58 % | 281.7 ms | -5.52 dBFS |
| 18 | aigu court | 10102 Hz | 7896.2 Hz | 1 % | 58 % | 391.0 ms | -5.6 dBFS |
| 19 | médium bruité | 2453 Hz | 8212.8 Hz | 1 % | 61 % | 264.2 ms | -5.54 dBFS |
| 20 | grave | 44 Hz | 4193.5 Hz | 28 % | 29 % | 90.3 ms | -4.49 dBFS |
| 21 | médium bruité | 754 Hz | 7840.0 Hz | 1 % | 58 % | 148.6 ms | -4.85 dBFS |
| 22 | grave-médium | 281 Hz | 8208.9 Hz | 1 % | 61 % | 178.0 ms | -5.01 dBFS |
| 23 | médium bruité | 583 Hz | 8172.3 Hz | 1 % | 61 % | 224.5 ms | -4.89 dBFS |
| 24 | aigu court | 9499 Hz | 7378.7 Hz | 1 % | 53 % | 374.3 ms | -5.38 dBFS |

### acetate — 24 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | aigu court | 3425 Hz | 7859.1 Hz | 1 % | 59 % | 301.6 ms | -4.85 dBFS |
| 2 | grave | 67 Hz | 1801.1 Hz | 32 % | 9 % | 381.5 ms | -5.12 dBFS |
| 3 | aigu long | 4918 Hz | 7188.0 Hz | 1 % | 51 % | 600.5 ms | -7.3 dBFS |
| 4 | aigu long | 4527 Hz | 6882.9 Hz | 1 % | 43 % | 675.7 ms | -10.64 dBFS |
| 5 | médium bruité | 1297 Hz | 7405.3 Hz | 1 % | 53 % | 584.0 ms | -5.44 dBFS |
| 6 | aigu court | 5014 Hz | 8014.8 Hz | 1 % | 59 % | 134.2 ms | -5.62 dBFS |
| 7 | aigu court | 15428 Hz | 8227.3 Hz | 1 % | 62 % | 255.1 ms | -4.97 dBFS |
| 8 | aigu court | 12934 Hz | 8160.7 Hz | 1 % | 61 % | 138.5 ms | -5.28 dBFS |
| 9 | grave | 44 Hz | 7999.1 Hz | 2 % | 57 % | 68.9 ms | -4.83 dBFS |
| 10 | aigu long | 2810 Hz | 8072.6 Hz | 1 % | 60 % | 532.2 ms | -4.85 dBFS |
| 11 | grave | 57 Hz | 8058.5 Hz | 3 % | 58 % | 140.2 ms | -5.05 dBFS |
| 12 | aigu long | 3814 Hz | 7786.8 Hz | 1 % | 56 % | 637.1 ms | -8.44 dBFS |
| 13 | aigu court | 6745 Hz | 7787.1 Hz | 1 % | 58 % | 369.6 ms | -8.78 dBFS |
| 14 | aigu long | 12409 Hz | 8250.3 Hz | 1 % | 61 % | 979.2 ms | -5.0 dBFS |
| 15 | médium bruité | 1080 Hz | 7298.9 Hz | 1 % | 52 % | 366.6 ms | -5.36 dBFS |
| 16 | aigu long | 14635 Hz | 8213.8 Hz | 1 % | 61 % | 1016.6 ms | -4.96 dBFS |
| 17 | aigu court | 8302 Hz | 8064.1 Hz | 1 % | 60 % | 177.6 ms | -6.66 dBFS |
| 18 | médium bruité | 2229 Hz | 8078.4 Hz | 1 % | 59 % | 471.6 ms | -4.88 dBFS |
| 19 | aigu long | 5752 Hz | 8123.3 Hz | 1 % | 61 % | 527.6 ms | -5.87 dBFS |
| 20 | aigu long | 18080 Hz | 8608.5 Hz | 1 % | 64 % | 751.4 ms | -5.33 dBFS |
| 21 | aigu court | 13058 Hz | 8086.9 Hz | 1 % | 59 % | 253.9 ms | -6.54 dBFS |
| 22 | médium bruité | 1596 Hz | 6338.2 Hz | 2 % | 43 % | 380.5 ms | -4.96 dBFS |
| 23 | aigu court | 21325 Hz | 8366.6 Hz | 1 % | 61 % | 327.7 ms | -5.7 dBFS |
| 24 | aigu long | 2931 Hz | 7229.9 Hz | 2 % | 52 % | 480.1 ms | -5.83 dBFS |

### red maple — 24 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | médium bruité | 1742 Hz | 6834.5 Hz | 2 % | 49 % | 204.3 ms | -5.67 dBFS |
| 2 | grave-médium | 286 Hz | 5808.3 Hz | 2 % | 38 % | 247.8 ms | -4.78 dBFS |
| 3 | médium bruité | 2416 Hz | 7643.7 Hz | 1 % | 56 % | 289.4 ms | -5.32 dBFS |
| 4 | aigu court | 22010 Hz | 8101.2 Hz | 0 % | 60 % | 126.4 ms | -5.19 dBFS |
| 5 | médium bruité | 912 Hz | 7047.6 Hz | 1 % | 49 % | 389.5 ms | -7.25 dBFS |
| 6 | aigu court | 9689 Hz | 8385.9 Hz | 0 % | 63 % | 103.3 ms | -5.93 dBFS |
| 7 | aigu court | 19199 Hz | 8196.9 Hz | 1 % | 60 % | 221.7 ms | -5.11 dBFS |
| 8 | aigu court | 18024 Hz | 8279.4 Hz | 1 % | 62 % | 148.3 ms | -4.97 dBFS |
| 9 | aigu court | 5772 Hz | 8038.8 Hz | 1 % | 59 % | 225.9 ms | -5.73 dBFS |
| 10 | aigu court | 7444 Hz | 7985.0 Hz | 1 % | 60 % | 141.7 ms | -5.25 dBFS |
| 11 | aigu long | 19969 Hz | 8249.3 Hz | 1 % | 61 % | 597.3 ms | -4.98 dBFS |
| 12 | médium bruité | 554 Hz | 4032.1 Hz | 1 % | 22 % | 417.7 ms | -6.68 dBFS |
| 13 | médium bruité | 963 Hz | 4273.4 Hz | 1 % | 25 % | 226.3 ms | -8.4 dBFS |
| 14 | aigu long | 16155 Hz | 8215.0 Hz | 1 % | 61 % | 1622.4 ms | -5.63 dBFS |
| 15 | aigu court | 14561 Hz | 8502.0 Hz | 1 % | 65 % | 84.0 ms | -8.39 dBFS |
| 16 | aigu long | 3688 Hz | 8140.1 Hz | 1 % | 61 % | 1623.1 ms | -5.01 dBFS |
| 17 | aigu long | 5922 Hz | 8196.0 Hz | 1 % | 61 % | 999.5 ms | -5.38 dBFS |
| 18 | aigu long | 20109 Hz | 8187.2 Hz | 1 % | 60 % | 1622.7 ms | -5.06 dBFS |
| 19 | aigu long | 7593 Hz | 7544.7 Hz | 1 % | 55 % | 415.6 ms | -5.9 dBFS |
| 20 | aigu court | 21214 Hz | 8110.0 Hz | 0 % | 61 % | 256.0 ms | -6.45 dBFS |
| 21 | aigu court | 5838 Hz | 8301.3 Hz | 1 % | 61 % | 188.4 ms | -7.35 dBFS |
| 22 | aigu court | 14201 Hz | 8133.3 Hz | 1 % | 60 % | 240.0 ms | -6.18 dBFS |
| 23 | grave-médium | 251 Hz | 2497.5 Hz | 7 % | 10 % | 127.6 ms | -5.74 dBFS |
| 24 | médium bruité | 1250 Hz | 7207.7 Hz | 2 % | 52 % | 188.0 ms | -5.01 dBFS |

### electret — 24 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | aigu long | 7725 Hz | 7247.8 Hz | 1 % | 54 % | 890.7 ms | -5.35 dBFS |
| 2 | aigu long | 2985 Hz | 6969.8 Hz | 1 % | 49 % | 972.2 ms | -7.09 dBFS |
| 3 | grave-médium | 296 Hz | 5166.1 Hz | 2 % | 33 % | 388.6 ms | -8.01 dBFS |
| 4 | aigu long | 10228 Hz | 7930.4 Hz | 1 % | 58 % | 505.4 ms | -6.3 dBFS |
| 5 | grave | 127 Hz | 7456.7 Hz | 2 % | 55 % | 102.5 ms | -6.81 dBFS |
| 6 | médium bruité | 721 Hz | 7786.5 Hz | 1 % | 57 % | 259.5 ms | -8.1 dBFS |
| 7 | aigu court | 7824 Hz | 7763.0 Hz | 1 % | 61 % | 165.5 ms | -8.82 dBFS |
| 8 | aigu court | 13604 Hz | 8280.2 Hz | 1 % | 61 % | 114.3 ms | -7.37 dBFS |
| 9 | médium bruité | 1498 Hz | 8054.3 Hz | 1 % | 61 % | 139.5 ms | -8.26 dBFS |
| 10 | aigu court | 6326 Hz | 8182.3 Hz | 1 % | 60 % | 346.5 ms | -5.77 dBFS |
| 11 | aigu court | 16856 Hz | 8112.8 Hz | 1 % | 60 % | 344.6 ms | -6.07 dBFS |
| 12 | grave-médium | 403 Hz | 6449.0 Hz | 1 % | 45 % | 260.2 ms | -9.08 dBFS |
| 13 | aigu long | 7760 Hz | 7432.4 Hz | 1 % | 54 % | 412.2 ms | -7.6 dBFS |
| 14 | aigu long | 15918 Hz | 8236.4 Hz | 1 % | 62 % | 1551.7 ms | -9.23 dBFS |
| 15 | aigu long | 3023 Hz | 8153.6 Hz | 1 % | 60 % | 478.1 ms | -11.61 dBFS |
| 16 | aigu long | 7526 Hz | 8222.2 Hz | 1 % | 62 % | 883.1 ms | -7.81 dBFS |
| 17 | aigu court | 8146 Hz | 7971.5 Hz | 1 % | 60 % | 246.8 ms | -8.2 dBFS |
| 18 | grave | 45 Hz | 2352.0 Hz | 42 % | 15 % | 67.1 ms | -37.16 dBFS |
| 19 | aigu long | 11736 Hz | 8113.2 Hz | 1 % | 60 % | 768.2 ms | -7.61 dBFS |
| 20 | grave-médium | 417 Hz | 4491.1 Hz | 4 % | 28 % | 413.5 ms | -6.14 dBFS |
| 21 | grave | 54 Hz | 2339.6 Hz | 46 % | 16 % | 92.5 ms | -16.98 dBFS |
| 22 | grave | 123 Hz | 6981.2 Hz | 2 % | 49 % | 284.9 ms | -5.08 dBFS |
| 23 | aigu long | 3023 Hz | 6170.5 Hz | 1 % | 40 % | 1082.3 ms | -6.27 dBFS |
| 24 | médium bruité | 824 Hz | 5107.9 Hz | 2 % | 32 % | 554.5 ms | -7.48 dBFS |

### aftermat — 24 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | aigu court | 12105 Hz | 8073.8 Hz | 1 % | 60 % | 205.9 ms | -4.94 dBFS |
| 2 | médium bruité | 1438 Hz | 5856.3 Hz | 2 % | 39 % | 332.4 ms | -4.76 dBFS |
| 3 | aigu court | 20572 Hz | 8167.5 Hz | 1 % | 59 % | 209.0 ms | -4.91 dBFS |
| 4 | grave-médium | 221 Hz | 6069.4 Hz | 4 % | 45 % | 317.4 ms | -4.12 dBFS |
| 5 | aigu long | 11224 Hz | 8370.2 Hz | 1 % | 63 % | 417.8 ms | -7.01 dBFS |
| 6 | aigu court | 16839 Hz | 8350.8 Hz | 1 % | 62 % | 337.8 ms | -4.98 dBFS |
| 7 | aigu court | 6681 Hz | 8138.6 Hz | 1 % | 60 % | 267.5 ms | -4.87 dBFS |
| 8 | médium bruité | 1388 Hz | 7461.8 Hz | 2 % | 54 % | 249.2 ms | -4.92 dBFS |
| 9 | grave-médium | 209 Hz | 8165.3 Hz | 1 % | 60 % | 110.0 ms | -4.8 dBFS |
| 10 | médium bruité | 984 Hz | 5449.9 Hz | 2 % | 36 % | 308.8 ms | -4.51 dBFS |
| 11 | médium bruité | 2500 Hz | 8080.7 Hz | 1 % | 61 % | 137.2 ms | -4.47 dBFS |
| 12 | aigu long | 10304 Hz | 8288.9 Hz | 1 % | 62 % | 423.3 ms | -4.88 dBFS |
| 13 | aigu court | 8415 Hz | 6505.3 Hz | 1 % | 46 % | 319.2 ms | -4.72 dBFS |
| 14 | aigu long | 9668 Hz | 8141.2 Hz | 1 % | 61 % | 881.7 ms | -4.94 dBFS |
| 15 | aigu long | 3914 Hz | 8223.7 Hz | 1 % | 61 % | 769.7 ms | -5.79 dBFS |
| 16 | aigu court | 14453 Hz | 8103.6 Hz | 1 % | 60 % | 368.0 ms | -5.2 dBFS |
| 17 | aigu long | 5378 Hz | 8250.4 Hz | 1 % | 60 % | 865.8 ms | -4.83 dBFS |
| 18 | aigu court | 12085 Hz | 7877.1 Hz | 2 % | 57 % | 285.9 ms | -4.58 dBFS |
| 19 | aigu court | 13712 Hz | 7365.2 Hz | 1 % | 53 % | 356.6 ms | -4.82 dBFS |
| 20 | aigu court | 6089 Hz | 8196.5 Hz | 1 % | 61 % | 388.0 ms | -4.84 dBFS |
| 21 | aigu court | 5671 Hz | 8261.9 Hz | 1 % | 61 % | 374.3 ms | -5.18 dBFS |
| 22 | aigu long | 12123 Hz | 8036.3 Hz | 1 % | 60 % | 649.8 ms | -4.77 dBFS |
| 23 | aigu long | 18505 Hz | 9354.5 Hz | 1 % | 70 % | 915.6 ms | -4.75 dBFS |
| 24 | aigu long | 9227 Hz | 7309.7 Hz | 1 % | 52 % | 1473.5 ms | -4.82 dBFS |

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

### flobass7 — 5 sons, dernier pad rempli : 5

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | aigu long | 20147 Hz | 8443.6 Hz | 1 % | 62 % | 1221.5 ms | -6.96 dBFS |
| 2 | aigu long | 20763 Hz | 8089.0 Hz | 1 % | 60 % | 1722.0 ms | -5.41 dBFS |
| 3 | aigu long | 21197 Hz | 9289.5 Hz | 0 % | 68 % | 2346.4 ms | -6.1 dBFS |
| 4 | aigu long | 19832 Hz | 8291.1 Hz | 1 % | 61 % | 2658.5 ms | -6.24 dBFS |
| 5 | aigu long | 14704 Hz | 8497.0 Hz | 1 % | 64 % | 3456.4 ms | -5.93 dBFS |

### gameboi5 — 24 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | aigu long | 19097 Hz | 9307.5 Hz | 0 % | 73 % | 590.9 ms | -5.02 dBFS |
| 2 | aigu long | 13232 Hz | 9723.2 Hz | 0 % | 77 % | 585.9 ms | -5.02 dBFS |
| 3 | aigu court | 6573 Hz | 8334.3 Hz | 1 % | 65 % | 250.9 ms | -5.11 dBFS |
| 4 | grave | 42 Hz | 2567.4 Hz | 38 % | 12 % | 240.1 ms | -7.43 dBFS |
| 5 | aigu court | 4923 Hz | 6599.5 Hz | 1 % | 45 % | 271.0 ms | -5.09 dBFS |
| 6 | grave | 53 Hz | 5715.4 Hz | 10 % | 40 % | 299.8 ms | -4.7 dBFS |
| 7 | médium bruité | 1244 Hz | 5939.4 Hz | 1 % | 36 % | 231.5 ms | -5.05 dBFS |
| 8 | aigu court | 6222 Hz | 8125.1 Hz | 0 % | 61 % | 284.6 ms | -4.95 dBFS |
| 9 | aigu court | 4766 Hz | 8024.5 Hz | 1 % | 60 % | 255.6 ms | -5.11 dBFS |
| 10 | grave | 124 Hz | 6193.2 Hz | 8 % | 44 % | 273.2 ms | -5.05 dBFS |
| 11 | aigu court | 18387 Hz | 8229.1 Hz | 1 % | 61 % | 263.4 ms | -5.34 dBFS |
| 12 | aigu court | 4508 Hz | 6989.5 Hz | 1 % | 47 % | 265.7 ms | -4.98 dBFS |
| 13 | médium bruité | 1187 Hz | 5900.8 Hz | 1 % | 37 % | 175.2 ms | -5.07 dBFS |
| 14 | aigu court | 14743 Hz | 8249.3 Hz | 1 % | 62 % | 255.2 ms | -4.79 dBFS |
| 15 | aigu long | 6603 Hz | 8752.8 Hz | 0 % | 68 % | 950.4 ms | -4.81 dBFS |
| 16 | aigu long | 7122 Hz | 8152.6 Hz | 1 % | 60 % | 1190.5 ms | -4.78 dBFS |
| 17 | aigu court | 2538 Hz | 6713.2 Hz | 2 % | 45 % | 202.2 ms | -5.2 dBFS |
| 18 | grave | 110 Hz | 7601.3 Hz | 3 % | 57 % | 199.1 ms | -5.23 dBFS |
| 19 | aigu court | 4860 Hz | 6584.9 Hz | 1 % | 43 % | 211.5 ms | -6.19 dBFS |
| 20 | aigu court | 3167 Hz | 7098.8 Hz | 1 % | 50 % | 270.6 ms | -4.89 dBFS |
| 21 | aigu long | 22050 Hz | 8210.2 Hz | 1 % | 60 % | 1017.9 ms | -4.86 dBFS |
| 22 | aigu long | 12616 Hz | 9623.9 Hz | 0 % | 79 % | 726.8 ms | -5.25 dBFS |
| 23 | aigu long | 12309 Hz | 9278.3 Hz | 0 % | 73 % | 1000.7 ms | -4.87 dBFS |
| 24 | médium bruité | 1645 Hz | 6341.6 Hz | 2 % | 45 % | 996.3 ms | -4.93 dBFS |

### korgpss5 — 15 sons, dernier pad rempli : 15

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | grave | 113 Hz | 7649.0 Hz | 4 % | 57 % | 88.6 ms | -5.19 dBFS |
| 2 | aigu court | 19961 Hz | 8100.2 Hz | 1 % | 63 % | 69.6 ms | -5.26 dBFS |
| 3 | aigu court | 20353 Hz | 8099.4 Hz | 2 % | 61 % | 107.3 ms | -4.75 dBFS |
| 4 | aigu court | 13860 Hz | 8260.5 Hz | 0 % | 60 % | 143.6 ms | -5.01 dBFS |
| 5 | aigu court | 20348 Hz | 8084.7 Hz | 2 % | 61 % | 110.2 ms | -4.85 dBFS |
| 6 | aigu court | 7168 Hz | 7957.1 Hz | 1 % | 59 % | 171.3 ms | -5.06 dBFS |
| 7 | aigu court | 4664 Hz | 8316.9 Hz | 1 % | 62 % | 67.8 ms | -5.68 dBFS |
| 8 | aigu court | 7170 Hz | 7958.9 Hz | 1 % | 59 % | 174.3 ms | -5.29 dBFS |
| 9 | aigu court | 4669 Hz | 8295.7 Hz | 1 % | 62 % | 77.1 ms | -6.24 dBFS |
| 10 | aigu court | 2530 Hz | 7907.0 Hz | 1 % | 60 % | 144.7 ms | -5.14 dBFS |
| 11 | aigu court | 16780 Hz | 8092.9 Hz | 0 % | 59 % | 308.2 ms | -4.97 dBFS |
| 12 | aigu court | 2531 Hz | 7960.7 Hz | 1 % | 60 % | 138.7 ms | -5.18 dBFS |
| 13 | aigu court | 9622 Hz | 7993.2 Hz | 0 % | 60 % | 138.1 ms | -5.15 dBFS |
| 14 | aigu court | 9622 Hz | 8011.2 Hz | 0 % | 60 % | 138.1 ms | -5.28 dBFS |
| 15 | médium bruité | 1716 Hz | 8122.6 Hz | 0 % | 61 % | 125.9 ms | -5.34 dBFS |

### lofibrea — 2 sons, dernier pad rempli : 2

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | grave-médium | 161 Hz | 6196.0 Hz | 2 % | 42 % | 5594.6 ms | -5.38 dBFS |
| 2 | aigu long | 15983 Hz | 8283.8 Hz | 1 % | 61 % | 4755.4 ms | -5.15 dBFS |

### metalgui — 24 sons, dernier pad rempli : 24

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | aigu long | 18812 Hz | 8051.6 Hz | 1 % | 59 % | 495.3 ms | -4.79 dBFS |
| 2 | aigu long | 6982 Hz | 8061.6 Hz | 1 % | 60 % | 495.3 ms | -4.83 dBFS |
| 3 | aigu long | 12306 Hz | 8164.6 Hz | 1 % | 60 % | 495.4 ms | -5.01 dBFS |
| 4 | aigu long | 16438 Hz | 8091.0 Hz | 1 % | 60 % | 495.3 ms | -4.91 dBFS |
| 5 | médium bruité | 1012 Hz | 8014.6 Hz | 1 % | 60 % | 495.3 ms | -4.85 dBFS |
| 6 | aigu long | 20392 Hz | 7937.2 Hz | 1 % | 58 % | 495.4 ms | -4.94 dBFS |
| 7 | aigu long | 14128 Hz | 8164.8 Hz | 1 % | 61 % | 495.3 ms | -5.0 dBFS |
| 8 | aigu long | 17229 Hz | 8256.1 Hz | 1 % | 61 % | 495.3 ms | -4.97 dBFS |
| 9 | aigu long | 3677 Hz | 8169.5 Hz | 1 % | 61 % | 495.4 ms | -5.05 dBFS |
| 10 | aigu long | 3669 Hz | 7914.3 Hz | 1 % | 58 % | 1981.4 ms | -4.79 dBFS |
| 11 | aigu long | 18683 Hz | 8114.5 Hz | 1 % | 60 % | 1981.4 ms | -4.87 dBFS |
| 12 | grave-médium | 444 Hz | 7571.7 Hz | 2 % | 56 % | 247.7 ms | -4.99 dBFS |
| 13 | aigu court | 2843 Hz | 7801.1 Hz | 1 % | 58 % | 247.7 ms | -4.8 dBFS |
| 14 | aigu court | 10394 Hz | 7644.3 Hz | 1 % | 56 % | 247.6 ms | -4.78 dBFS |
| 15 | médium bruité | 1054 Hz | 7783.9 Hz | 1 % | 57 % | 247.7 ms | -4.87 dBFS |
| 16 | grave-médium | 170 Hz | 7528.3 Hz | 1 % | 56 % | 247.7 ms | -4.76 dBFS |
| 17 | médium bruité | 1502 Hz | 7676.7 Hz | 1 % | 56 % | 247.6 ms | -4.76 dBFS |
| 18 | aigu court | 5007 Hz | 7625.7 Hz | 1 % | 56 % | 247.7 ms | -4.81 dBFS |
| 19 | médium bruité | 1922 Hz | 7665.3 Hz | 1 % | 57 % | 247.7 ms | -4.78 dBFS |
| 20 | aigu court | 2605 Hz | 8047.0 Hz | 1 % | 59 % | 247.6 ms | -4.79 dBFS |
| 21 | grave-médium | 448 Hz | 7823.7 Hz | 1 % | 57 % | 247.7 ms | -4.88 dBFS |
| 22 | grave-médium | 412 Hz | 7389.7 Hz | 1 % | 53 % | 247.7 ms | -4.72 dBFS |
| 23 | aigu court | 8520 Hz | 7627.5 Hz | 1 % | 55 % | 247.6 ms | -4.84 dBFS |
| 24 | grave-médium | 367 Hz | 7060.1 Hz | 1 % | 50 % | 247.7 ms | -4.77 dBFS |

### mfdoom77 — 19 sons, dernier pad rempli : 19

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | aigu long | 2912 Hz | 8208.7 Hz | 1 % | 60 % | 527.6 ms | -9.04 dBFS |
| 2 | aigu long | 6153 Hz | 8200.0 Hz | 1 % | 61 % | 560.5 ms | -7.9 dBFS |
| 3 | aigu court | 11027 Hz | 8242.2 Hz | 0 % | 61 % | 235.6 ms | -5.8 dBFS |
| 4 | aigu long | 22050 Hz | 8106.2 Hz | 1 % | 59 % | 838.2 ms | -5.6 dBFS |
| 5 | aigu court | 11026 Hz | 8254.4 Hz | 1 % | 61 % | 205.1 ms | -5.45 dBFS |
| 6 | aigu long | 22050 Hz | 8135.3 Hz | 1 % | 60 % | 468.2 ms | -5.76 dBFS |
| 7 | aigu long | 11025 Hz | 8218.6 Hz | 1 % | 60 % | 705.2 ms | -5.45 dBFS |
| 8 | grave-médium | 374 Hz | 7835.7 Hz | 1 % | 58 % | 705.2 ms | -5.35 dBFS |
| 9 | grave-médium | 374 Hz | 7835.7 Hz | 1 % | 58 % | 774.9 ms | -5.29 dBFS |
| 10 | aigu long | 21598 Hz | 8021.5 Hz | 1 % | 60 % | 865.0 ms | -6.35 dBFS |
| 11 | grave-médium | 412 Hz | 7854.3 Hz | 1 % | 58 % | 840.9 ms | -6.42 dBFS |
| 12 | aigu long | 16319 Hz | 8031.8 Hz | 1 % | 59 % | 469.2 ms | -5.29 dBFS |
| 13 | aigu long | 21956 Hz | 8078.5 Hz | 1 % | 60 % | 712.9 ms | -4.82 dBFS |
| 14 | aigu long | 9154 Hz | 8143.9 Hz | 1 % | 60 % | 778.5 ms | -5.05 dBFS |
| 15 | aigu long | 21956 Hz | 8114.1 Hz | 1 % | 61 % | 712.9 ms | -4.89 dBFS |
| 16 | aigu long | 16123 Hz | 8110.4 Hz | 1 % | 60 % | 877.5 ms | -5.03 dBFS |
| 17 | grave-médium | 151 Hz | 6729.3 Hz | 4 % | 48 % | 928.8 ms | -5.0 dBFS |
| 18 | médium bruité | 560 Hz | 6043.7 Hz | 1 % | 40 % | 834.4 ms | -4.8 dBFS |
| 19 | médium bruité | 2220 Hz | 5771.8 Hz | 2 % | 36 % | 184.2 ms | -5.24 dBFS |

### ntlowfid — 24 sons, dernier pad rempli : 24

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

### po123815 — 17 sons, dernier pad rempli : 24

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

### vinylcra — 4 sons, dernier pad rempli : 4

| pad | famille | dominante | centre spectral | grave < 150 Hz | aigu > 6 kHz | durée | niveau |
|---|---|---|---|---|---|---|---|
| 1 | grave-médium | 390 Hz | 8010.8 Hz | 1 % | 59 % | 2455.3 ms | -4.77 dBFS |
| 2 | aigu long | 10551 Hz | 8214.4 Hz | 1 % | 60 % | 3081.7 ms | -4.77 dBFS |
| 3 | aigu long | 5432 Hz | 8178.0 Hz | 1 % | 61 % | 2342.2 ms | -4.72 dBFS |
| 4 | grave-médium | 237 Hz | 5042.0 Hz | 6 % | 34 % | 3183.9 ms | -4.88 dBFS |

