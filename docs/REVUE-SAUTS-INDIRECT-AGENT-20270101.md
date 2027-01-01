# Revue indépendante des sauts indirects — firmware OP-1 R246 (2027-01-01)

Mission d’origine : [`MISSION-AGENT-REVUE-DECOMPILATION.md`](MISSION-AGENT-REVUE-DECOMPILATION.md).
Ce document est un **rapport de revue en lecture seule** : il ne modifie aucun plan Ghidra,
aucun projet d’analyse et n’applique aucune réparation. Les plans restent réservés à l’agent principal.

Sources utilisées côté atelier local, sans les copier dans le dépôt :

- `/home/azoth/Work/op1-decompile-official/notes/jump-recovery-after-1a6d490.json`
- `/home/azoth/Work/op1-decompile-official/notes/instructions-after-1a6d490.tsv`
- `/home/azoth/Work/op1-decompile-official/disasm/official-flow-bcore.txt`
- `/home/azoth/Work/op1-decompile-official/elf/official-flow.elf` et `elf/official-flow.elf.json`

Plans déjà versionnés exclus de la revue : `tools/ghidra/plans/dispatch-*.tsv`.

## Cinq candidats solides retenus

### 1. `0x1964718` — fonction `0x1963dbc` — confirmé

- Garde : `0x1964702 R7 += -0x10` ; `0x1964704 CC = R7 < 0x5 (IU)` ; `0x1964706 IF !CC JUMP 0x1964656`.
- Sélecteur : `0x1964708 P1 = R7`.
- Base : `P5 = 0x18d2a30` ; calcul `0x1964714 P1 = P5 + (P1 << 0x2)` ; saut `0x1964718 JUMP (P1)`.
- Cibles retenues, indices 0..4 : `0x1964656`, `0x1964d0a`, `0x1964d0e`, `0x1964d12`, `0x1964d16`.
- Frontière : le mot d’indice 5 (`0x1963fac`) ressemble encore à du code, donc la preuve de borne est la garde `< 5`, pas la frontière data. Ne pas retenir les 64 mots lus par le scanner.

### 2. `0x19c8daa` — fonction `0x19c8d38` — confirmé

- Garde : `0x19c8d8e R0 = [P5 + 0x28]` ; `0x19c8d90 P1 = [P5 + 0x28]` ; `0x19c8d92 CC = R0 < 0x4 (IU)` ; `0x19c8d94 IF !CC JUMP 0x19c8e48`.
- Base : `P0 = 0x18e1144` ; calcul `0x19c8d9e` ; saut `0x19c8daa`.
- Cibles retenues, indices 0..3 : `0x19c8e48`, `0x19c8e48`, `0x19c8f86`, `0x19c8f82`.
- Correction : le scanner voyait 8 mots code à `0x18e1144`, mais la garde `< 4` borne à 4 entrées. À `+0x10` on trouve `0`, puis de l’ASCII.

### 3. `0x19d98de` — fonction `0x19d9880` — confirmé

- Garde : `0x19d98b6 R1 += -0x6` ; `0x19d98b8 R2 = 0xf` ; `0x19d98ba CC = R1 < R2 (IU)` ; `0x19d98bc IF !CC JUMP 0x19d989a`.
- Sélecteur : `0x19d98c6 P1 = R1`.
- Base : `P2 = 0x18e3148` ; calcul `0x19d98d8` ; saut `0x19d98de`.
- Cibles, indices 0..14 : `0x19d98e0`, `0x19d990a`, `0x19d992e`, `0x19d9970`, `0x19d989a` ×6, `0x19d98aa` ×5.
- Frontière nette : mot 15 = ASCII.

### 4. `0x1a51144` — fonction `0x1a51058` — confirmé

- Garde : `0x1a51124 R7 += -0x2` ; `0x1a51126 R0 = 0xa` ; `0x1a51128 CC = R7 < R0 (IU)` ; `0x1a5112a IF !CC JUMP 0x1a5108a`.
- Sélecteur : `0x1a5112c P1 = R7`.
- Base : `P0 = 0x18fb2c0` ; calcul `0x1a5113e` ; saut `0x1a51144`.
- Cibles, indices 0..9 : `0x1a51148`, `0x1a5108a` ×3, `0x1a51154`, `0x1a51166`, `0x1a51176`, `0x1a511d2`, `0x1a51254`, `0x1a51268`.
- Frontière nette : mot 10 = ASCII.

### 5. `0xffa039f6` — fonction `0xffa0387c` — confirmé

- Garde : `0xffa039e2 R2 += -0x10` ; `0xffa039e4 CC = R2 < 0x4 (IU)` ; `0xffa039e6 IF !CC JUMP 0xffa038d8`.
- Sélecteur : `0xffa039e8 P1 = R2`.
- Base : `P2 = 0x18de254` ; calcul `0xffa039f2` ; saut `0xffa039f6`.
- Cibles, indices 0..3 : `0xffa03a5e`, `0xffa03b9e`, `0xffa03a5e`, `0xffa038d8`.
- Frontière nette : mot 4 = ASCII.

## Ambiguïtés et corrections

- **`0x19da38c` — ambigu / rejeté pour attachement** : la comparaison `0x19da362 CC = R0 <= 0x3` porte sur `R0 = [P1]` chargé à `0x19da344`, pas sur `[P3 + 0x18]` chargé à `0x19da322`, recopié dans `P2` à `0x19da366` puis indexé à `0x19da386`. Le lien de flot n’est pas établi. De plus, `0x18e337c`, `0x18e338c`, `0x18e339c` forment trois tables adjacentes de 4 entrées suivies d’ASCII à `+0x30` : ne pas lire 12 entrées à `0x18e337c`.
- **Correction après vérification Ghidra** : le rejet ci-dessus portait à juste titre sur la garde de `R0`, mais une preuve indépendante borne l’index. Les trois sauts relisent le global `0x1aad5f0` via `[P3 + 0x18]`; sa valeur initiale ELF est 0 et les quatre écritures directes répertoriées dans Ghidra, toutes dans `0x19db7c4`, écrivent 0, 1, 2 et 3. Les trois tables adjacentes restent distinctes et limitées à quatre entrées. Voir le rapport principal et les plans `dispatch-19da38c.tsv`, `dispatch-19da4fe.tsv` et `dispatch-19da5d8.tsv`.
- **`0x19e3232` — confirmé par vérification ultérieure** : le sélecteur `[P5]` est masqué par `0x0f` aux adresses `0x19e3222–0x19e3224`, donc seuls les indices 0 à 15 sont accessibles. Cinq mots de code supplémentaires restent hors du plan; le plan et le C décompilé sont dans `tools/ghidra/plans/dispatch-19e3232.tsv` et `DECOMPILATION-FIRMWARE-246.md`.
- **`0x1a6b470` — confirmé par vérification ultérieure** : `W[P5 + 0x10] & 3` borne exactement quatre cibles à `0x18ff4d8`. Les mots suivants forment la table séparée `0x18ff4e8` du dispatch `0x1a6b9b0`. L’agent principal a appliqué le plan et Ghidra expose `switch((ushort)param_2[4] & 3)`; voir `DECOMPILATION-FIRMWARE-246.md` et `tools/ghidra/plans/dispatch-1a6b470.tsv`.
- **`0x1a41ada` — confirmé ensuite** : le même champ chargé à `0x1a418d2` est rechargé dans `R5` à `0x1a41960`, diminué de 6, puis gardé `< 4` en non signé à `0x1a41974`. La valeur gardée est utilisée comme index à `0x1a41ada`; la table `0x18fa5f0` contient quatre entrées avant ASCII. Ghidra confirme quatre cas (trois destinations uniques); voir `tools/ghidra/plans/dispatch-1a41ada.tsv`.
- **`0x1a58eee` — confirmé ensuite** : le cas 31 de `0x1a58a00` mène à `0x1a58ed6`. `[P2]` est chargé dans `R5` avant le saut, puis le même champ est relu dans `P1` et gardé `< 11` à `0x1a58eda`. Le dispatch compte onze entrées; voir `tools/ghidra/plans/dispatch-1a58eee.tsv`.

Règle respectée : aucune table n’a été étendue au-delà de sa garde uniquement parce que les mots suivants ressemblaient à des adresses de code.

## Suivi de l’agent principal

Après la revue initiale, `0x1977fb0` a été confirmé : le sélecteur global
`0x1aab9fc` reçoit seulement les valeurs 0, 1, 2 et 3 dans les écritures
observées (`0x19776fc`, `0x1977862`, `0x19778ea`, `0x19778a8`); son contenu
initial ELF vaut zéro. La table `0x18d4c1c` comprend quatre entrées, puis une
seconde table débute à `0x18d4c2c`. Ghidra a ajouté quatre références et
étendu le corps source de 46 à 132 octets. Détail et plan reproductible dans
`DECOMPILATION-FIRMWARE-246.md` et `tools/ghidra/plans/dispatch-1977fb0.tsv`.

Après la revue initiale, `0x1a94a1e` a été reconstruit avec six entrées à
`0x190c798`. Les deux appels directs observés vers `0x1a94918` passent les
valeurs 1 et 3; la table ELF contient six pointeurs de code puis des mots
non exécutables. Ghidra ajoute cinq références et étend le corps de 354 à
560 octets. Voir `DECOMPILATION-FIRMWARE-246.md` et
`tools/ghidra/plans/dispatch-1a94a1e.tsv`.

Après la revue initiale, `0x19bfa6c` a été reconstruit comme table de huit
entrées à `0x18e05b0`, suivie d’ASCII. Les 49 appels directs observés vers
`0x19bfa30` utilisent les index 0, 1, 6 ou 7; faute de garde interne, ces
valeurs ne sont pas extrapolées en borne générale. Ghidra ajoute six
références et étend le corps de 62 à 188 octets.

Après la revue initiale, `0x1a98822` a été confirmé : `[P0 + 0x64]` est
gardé `< 6` à `0x1a9880a`, puis relu comme index. Les six entrées de
`0x190c9f8` ont cinq destinations uniques; les indices 0 et 5 partagent
`0x1a98510`. Ghidra avait déjà cinq références; le corps reste à 2 138
octets. Le C conserve des labels et `goto`, sans switch explicite. Voir
`DECOMPILATION-FIRMWARE-246.md` et `tools/ghidra/plans/dispatch-1a98822.tsv`.
