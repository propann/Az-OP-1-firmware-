# Convention des sons : une ligne, un pad

Le séquenceur `rythmes` a six lignes. Un kit ne place pas ses sons au hasard, mais il ne les place pas non plus comme son voisin : sur les 19 kits de l'appareil, le son le plus grave tombe au pad 1, 2, 4, 8, 20… selon le fichier. La convention est donc **par kit**, et chaque pad retenu est justifié par la mesure.

Règles, dans l'ordre, avec les mesures de `tools/op1drumstudy.py` :

| ligne | règle |
|---|---|
| grosse caisse | pad le plus grave (dominante < 500 Hz la plus basse) |
| tom bas | le grave suivant, pad différent |
| charleston fermé | aigu (dominante > 2 500 Hz) le plus court |
| charleston ouvert | aigu le plus long |
| caisse claire | reste le plus bruité dans 150-2 500 Hz |
| clap | le bruité suivant, pad différent |

Une ligne sans candidat s'écrit `0` et se voit dans les notes : on ne met pas un son au hasard pour faire joli.

| kit | grosse caisse | caisse claire | charleston fermé | charleston ouvert | clap | tom |
|---|---|---|---|---|---|---|
| mfdoom77 | 17 | 19 | 5 | 16 | 11 | 8 |
| bronze | 9 | 4 | 3 | 14 | 21 | 17 |
| awa beef | 22 | 17 | 8 | 16 | 18 | 1 |
| gallium | 19 | 9 | 10 | 20 | 21 | 14 |
| neoprene | 20 | 23 | 9 | 8 | 19 | 22 |
| acetate | 9 | 18 | 6 | 16 | 5 | 11 |
| red maple | 23 | 3 | 15 | 16 | 24 | 2 |
| electret | 18 | 9 | 8 | 14 | 6 | 21 |
| aftermat | 9 | 11 | 1 | 24 | 8 | 4 |
| boombap2 | 11 | 24 | 12 | 19 | 13 | 2 |
| flobass7 | 5 | 2 | 1 | 3 | — | 4 |
| gameboi5 | 4 | 13 | 17 | 16 | 7 | 6 |
| korgpss5 | 1 | 10 | 7 | 11 | 12 | 15 |
| lofibrea | 1 | — | — | — | — | 2 |
| metalgui | 16 | 5 | 14 | 11 | 21 | 24 |
| mfdoom77 | 17 | 19 | 5 | 16 | 11 | 8 |
| ntlowfid | 6 | 11 | 9 | 15 | 10 | 12 |
| po123815 | 19 | 8 | 12 | 10 | 18 | 17 |
| vinylcra | 4 | — | 3 | 2 | — | 1 |

## Ce que chaque choix avait sous les yeux

| kit | ligne | pad | dominante | durée | niveau |
|---|---|---|---|---|---|
| mfdoom77 | grosse caisse | 17 | 151 Hz | 928.8 ms | -5.0 dBFS |
| mfdoom77 | caisse claire | 19 | 2220 Hz | 184.2 ms | -5.24 dBFS |
| mfdoom77 | charleston fermé | 5 | 11026 Hz | 205.1 ms | -5.45 dBFS |
| mfdoom77 | charleston ouvert | 16 | 16123 Hz | 877.5 ms | -5.03 dBFS |
| mfdoom77 | clap | 11 | 412 Hz | 840.9 ms | -6.42 dBFS |
| mfdoom77 | tom bas | 8 | 374 Hz | 705.2 ms | -5.35 dBFS |
| bronze | grosse caisse | 9 | 41 Hz | 122.9 ms | -6.01 dBFS |
| bronze | caisse claire | 4 | 342 Hz | 187.1 ms | -5.16 dBFS |
| bronze | charleston fermé | 3 | 22050 Hz | 219.0 ms | -6.43 dBFS |
| bronze | charleston ouvert | 14 | 12072 Hz | 1368.7 ms | -6.06 dBFS |
| bronze | clap | 21 | 1451 Hz | 326.7 ms | -4.84 dBFS |
| bronze | tom bas | 17 | 87 Hz | 205.8 ms | -4.74 dBFS |
| awa beef | grosse caisse | 22 | 43 Hz | 377.2 ms | -6.64 dBFS |
| awa beef | caisse claire | 17 | 592 Hz | 503.1 ms | -5.46 dBFS |
| awa beef | charleston fermé | 8 | 18304 Hz | 158.8 ms | -5.3 dBFS |
| awa beef | charleston ouvert | 16 | 6377 Hz | 1195.4 ms | -5.92 dBFS |
| awa beef | clap | 18 | 314 Hz | 140.2 ms | -7.43 dBFS |
| awa beef | tom bas | 1 | 109 Hz | 311.0 ms | -4.81 dBFS |
| gallium | grosse caisse | 19 | 51 Hz | 331.8 ms | -4.88 dBFS |
| gallium | caisse claire | 9 | 2096 Hz | 163.1 ms | -5.02 dBFS |
| gallium | charleston fermé | 10 | 7248 Hz | 42.5 ms | -5.78 dBFS |
| gallium | charleston ouvert | 20 | 16540 Hz | 709.5 ms | -4.8 dBFS |
| gallium | clap | 21 | 1677 Hz | 217.0 ms | -5.15 dBFS |
| gallium | tom bas | 14 | 185 Hz | 367.2 ms | -5.4 dBFS |
| neoprene | grosse caisse | 20 | 44 Hz | 90.3 ms | -4.49 dBFS |
| neoprene | caisse claire | 23 | 583 Hz | 224.5 ms | -4.89 dBFS |
| neoprene | charleston fermé | 9 | 16880 Hz | 104.7 ms | -5.59 dBFS |
| neoprene | charleston ouvert | 8 | 9103 Hz | 400.5 ms | -5.09 dBFS |
| neoprene | clap | 19 | 2453 Hz | 264.2 ms | -5.54 dBFS |
| neoprene | tom bas | 22 | 281 Hz | 178.0 ms | -5.01 dBFS |
| acetate | grosse caisse | 9 | 44 Hz | 68.9 ms | -4.83 dBFS |
| acetate | caisse claire | 18 | 2229 Hz | 471.6 ms | -4.88 dBFS |
| acetate | charleston fermé | 6 | 5014 Hz | 134.2 ms | -5.62 dBFS |
| acetate | charleston ouvert | 16 | 14635 Hz | 1016.6 ms | -4.96 dBFS |
| acetate | clap | 5 | 1297 Hz | 584.0 ms | -5.44 dBFS |
| acetate | tom bas | 11 | 57 Hz | 140.2 ms | -5.05 dBFS |
| red maple | grosse caisse | 23 | 251 Hz | 127.6 ms | -5.74 dBFS |
| red maple | caisse claire | 3 | 2416 Hz | 289.4 ms | -5.32 dBFS |
| red maple | charleston fermé | 15 | 14561 Hz | 84.0 ms | -8.39 dBFS |
| red maple | charleston ouvert | 16 | 3688 Hz | 1623.1 ms | -5.01 dBFS |
| red maple | clap | 24 | 1250 Hz | 188.0 ms | -5.01 dBFS |
| red maple | tom bas | 2 | 286 Hz | 247.8 ms | -4.78 dBFS |
| electret | grosse caisse | 18 | 45 Hz | 67.1 ms | -37.16 dBFS |
| electret | caisse claire | 9 | 1498 Hz | 139.5 ms | -8.26 dBFS |
| electret | charleston fermé | 8 | 13604 Hz | 114.3 ms | -7.37 dBFS |
| electret | charleston ouvert | 14 | 15918 Hz | 1551.7 ms | -9.23 dBFS |
| electret | clap | 6 | 721 Hz | 259.5 ms | -8.1 dBFS |
| electret | tom bas | 21 | 54 Hz | 92.5 ms | -16.98 dBFS |
| aftermat | grosse caisse | 9 | 209 Hz | 110.0 ms | -4.8 dBFS |
| aftermat | caisse claire | 11 | 2500 Hz | 137.2 ms | -4.47 dBFS |
| aftermat | charleston fermé | 1 | 12105 Hz | 205.9 ms | -4.94 dBFS |
| aftermat | charleston ouvert | 24 | 9227 Hz | 1473.5 ms | -4.82 dBFS |
| aftermat | clap | 8 | 1388 Hz | 249.2 ms | -4.92 dBFS |
| aftermat | tom bas | 4 | 221 Hz | 317.4 ms | -4.12 dBFS |
| boombap2 | grosse caisse | 11 | 79 Hz | 50.3 ms | -5.74 dBFS |
| boombap2 | caisse claire | 24 | 2334 Hz | 209.1 ms | -7.21 dBFS |
| boombap2 | charleston fermé | 12 | 13551 Hz | 99.3 ms | -5.04 dBFS |
| boombap2 | charleston ouvert | 19 | 3879 Hz | 1689.3 ms | -6.4 dBFS |
| boombap2 | clap | 13 | 2150 Hz | 199.0 ms | -5.33 dBFS |
| boombap2 | tom bas | 2 | 88 Hz | 248.6 ms | -5.12 dBFS |
| flobass7 | grosse caisse | 5 | 14704 Hz | 3456.4 ms | -5.93 dBFS |
| flobass7 | caisse claire | 2 | 20763 Hz | 1722.0 ms | -5.41 dBFS |
| flobass7 | charleston fermé | 1 | 20147 Hz | 1221.5 ms | -6.96 dBFS |
| flobass7 | charleston ouvert | 3 | 21197 Hz | 2346.4 ms | -6.1 dBFS |
| flobass7 | tom bas | 4 | 19832 Hz | 2658.5 ms | -6.24 dBFS |
| gameboi5 | grosse caisse | 4 | 42 Hz | 240.1 ms | -7.43 dBFS |
| gameboi5 | caisse claire | 13 | 1187 Hz | 175.2 ms | -5.07 dBFS |
| gameboi5 | charleston fermé | 17 | 2538 Hz | 202.2 ms | -5.2 dBFS |
| gameboi5 | charleston ouvert | 16 | 7122 Hz | 1190.5 ms | -4.78 dBFS |
| gameboi5 | clap | 7 | 1244 Hz | 231.5 ms | -5.05 dBFS |
| gameboi5 | tom bas | 6 | 53 Hz | 299.8 ms | -4.7 dBFS |
| korgpss5 | grosse caisse | 1 | 113 Hz | 88.6 ms | -5.19 dBFS |
| korgpss5 | caisse claire | 10 | 2530 Hz | 144.7 ms | -5.14 dBFS |
| korgpss5 | charleston fermé | 7 | 4664 Hz | 67.8 ms | -5.68 dBFS |
| korgpss5 | charleston ouvert | 11 | 16780 Hz | 308.2 ms | -4.97 dBFS |
| korgpss5 | clap | 12 | 2531 Hz | 138.7 ms | -5.18 dBFS |
| korgpss5 | tom bas | 15 | 1716 Hz | 125.9 ms | -5.34 dBFS |
| lofibrea | grosse caisse | 1 | 161 Hz | 5594.6 ms | -5.38 dBFS |
| lofibrea | tom bas | 2 | 15983 Hz | 4755.4 ms | -5.15 dBFS |
| metalgui | grosse caisse | 16 | 170 Hz | 247.7 ms | -4.76 dBFS |
| metalgui | caisse claire | 5 | 1012 Hz | 495.3 ms | -4.85 dBFS |
| metalgui | charleston fermé | 14 | 10394 Hz | 247.6 ms | -4.78 dBFS |
| metalgui | charleston ouvert | 11 | 18683 Hz | 1981.4 ms | -4.87 dBFS |
| metalgui | clap | 21 | 448 Hz | 247.7 ms | -4.88 dBFS |
| metalgui | tom bas | 24 | 367 Hz | 247.7 ms | -4.77 dBFS |
| mfdoom77 | grosse caisse | 17 | 151 Hz | 928.8 ms | -5.0 dBFS |
| mfdoom77 | caisse claire | 19 | 2220 Hz | 184.2 ms | -5.24 dBFS |
| mfdoom77 | charleston fermé | 5 | 11026 Hz | 205.1 ms | -5.45 dBFS |
| mfdoom77 | charleston ouvert | 16 | 16123 Hz | 877.5 ms | -5.03 dBFS |
| mfdoom77 | clap | 11 | 412 Hz | 840.9 ms | -6.42 dBFS |
| mfdoom77 | tom bas | 8 | 374 Hz | 705.2 ms | -5.35 dBFS |
| ntlowfid | grosse caisse | 6 | 231 Hz | 390.4 ms | -6.76 dBFS |
| ntlowfid | caisse claire | 11 | 1623 Hz | 431.3 ms | -5.1 dBFS |
| ntlowfid | charleston fermé | 9 | 13941 Hz | 96.1 ms | -8.32 dBFS |
| ntlowfid | charleston ouvert | 15 | 14468 Hz | 618.6 ms | -5.35 dBFS |
| ntlowfid | clap | 10 | 689 Hz | 249.6 ms | -4.85 dBFS |
| ntlowfid | tom bas | 12 | 62 Hz | 876.6 ms | -4.83 dBFS |
| po123815 | grosse caisse | 19 | 371 Hz | 472.3 ms | -6.59 dBFS |
| po123815 | caisse claire | 8 | 2336 Hz | 423.5 ms | -4.72 dBFS |
| po123815 | charleston fermé | 12 | 16760 Hz | 22.5 ms | -31.77 dBFS |
| po123815 | charleston ouvert | 10 | 4737 Hz | 579.1 ms | -5.52 dBFS |
| po123815 | clap | 18 | 2363 Hz | 548.1 ms | -5.88 dBFS |
| po123815 | tom bas | 17 | 1750 Hz | 219.4 ms | -7.2 dBFS |
| vinylcra | grosse caisse | 4 | 237 Hz | 3183.9 ms | -4.88 dBFS |
| vinylcra | charleston fermé | 3 | 5432 Hz | 2342.2 ms | -4.72 dBFS |
| vinylcra | charleston ouvert | 2 | 10551 Hz | 3081.7 ms | -4.77 dBFS |
| vinylcra | tom bas | 1 | 390 Hz | 2455.3 ms | -4.77 dBFS |

## Comment le séquenceur s'en sert

Le plugin ne devine pas : ses six lignes visent des pads réglables, et cette table donne les six valeurs à saisir pour un kit. Un kit absent de la table se règle à l'oreille en trois tours d'encodeur, l'écran affichant toujours la ligne en cours.

