# Décompilation du firmware officiel OP-1 2.46

## État de la passe

Le projet Ghidra `official-flow` et ses entrées restent dans l’atelier local
`/home/azoth/Work/op1-decompile-official`. Le dépôt conserve les scripts et
plans de réparation; il ne contient ni firmware, ni ELF, ni exports C.
Le mandat de revue indépendante est dans
[`MISSION-AGENT-REVUE-DECOMPILATION.md`](MISSION-AGENT-REVUE-DECOMPILATION.md); son rapport est dans
[`REVUE-SAUTS-INDIRECT-AGENT-20270101.md`](REVUE-SAUTS-INDIRECT-AGENT-20270101.md).

Le conteneur 2.46 utilisé est identifié par SHA-256
`c5315218f825f143b415ca554516541898abee843d3a236df0b54c04e1fb13a9`.
L’image LDR déchiffrée employée pour l’analyse a pour empreinte
`8adb56a8afa783a4d64b8fb3b3095e2bb6f61f9699e2719b55bcd4dd76450b7b`.
Ces empreintes identifient les entrées; elles ne prouvent pas la justesse
sémantique de la sortie.

Un export global antérieur entièrement réussi comptait 4 886 fonctions. Il
contient 16 939 725 octets de C et 559 697 instructions définies, dont 547 188
dans les corps. Sa validation structurelle confirme zéro instruction en
section de données, zéro chevauchement et zéro instruction hors plage
exécutable. C’est un repère historique, pas la couverture courante.

L’export global de référence (`expand-finalize-clean-after-dispatch-final`)
compte 4 788 fonctions, toutes décompilées, sans échec ni exception. La revue ciblée a ensuite confirmé des callbacks sans entrée Ghidra reconnue
et une table de consultation prise en partie pour du code. Le projet Ghidra
canonique local `finalize-clean` applique ces corrections, 72 entrées de
fonctions revues et la classification de la table, puis réussit l’export
strict complet : 4 860 fonctions décompilées, 520 243 instructions définies,
dont 506 438 dans les corps et 13 805 hors corps. Il produit 15 134 018 octets
de C, sans échec ni exception, avec un délai de 60 secondes par fonction.

L’espace exécutable cartographié mesure 2 158 924 octets. Dans l’export de
revue, 1 523 978 octets sont définis en instructions et 634 946 restent
indéfinis; 38 912 octets d’instructions définies restent hors des fonctions.
L’export contient des avertissements dans 3 933 fonctions, dont 3 777 avec un
avertissement de table de saut non récupérée et 3 786 où un saut indirect est
traité comme appel. Ces nombres décrivent l’analyse Ghidra, pas une validation
sémantique de chaque fonction.

## Tables vérifiées

Le balayage d’idiomes a été relancé après les réparations manuelles de
`0x19da38c`, `0x19da4fe` et `0x19da5d8`.
Le rapport `jump-recovery-after-19da.json` reste dans l’atelier Ghidra.
Il examine 184 idiomes : 118 ont une base et une borne valides, mais leurs
destinations étaient déjà couvertes; 50 restent sans borne automatique; 14
ont une base non résolue et deux sont signalés avec des cibles invalides ou
conflictuelles. La revue des deux signalements confirme que le scanner a lu
des mots au-delà des bornes réelles; aucun de ces deux cas ne reste une table
invalide après vérification du flot.
Ce classement statique ne connaît pas les plans validés manuellement. Les 50
sites sans borne automatique ont maintenant un plan versionné. Pour
`0x1a71698`, la garde `R0 < 6` se trouve à `0x1a7167c`, juste avant l’entrée
de fonction reconnue par Ghidra à `0x1a7167e`; le scanner ne rattache pas cette
instruction précédente au dispatch.
Le rapport statique compte 13 bases `unresolved` et un cas où un changement de
flot empêche l’inférence automatique de la base (`0x1a4c170`). Les treize
premières ont un plan manuel, dont `0x196d666`; `0x1a9f532` est résolu par
contexte d’appel. Aucune destination de ces cas ne reste sans résolution
documentée.

Les deux alertes de cibles invalides sont des faux positifs de borne. À
`0x19b67a6`, le flot décrémente le sélecteur puis impose `< 8`; la table
`0x18dea54` a donc huit entrées, même si une comparaison antérieure à 16 a
conduit le scanner à en lire seize. Les huit mots suivants appartiennent aux
données adjacentes et ne sont pas atteignables par ce dispatch. À `0x19c3650`,
le sélecteur est diminué de 6 puis comparé à 6 : seuls les indices 0 à 5 de
`0x18e0d3c` sont accessibles; les mots suivants sont de l’ASCII. Les plans
`tools/ghidra/plans/dispatch-19b67a6.tsv` et
`tools/ghidra/plans/dispatch-19c3650.tsv` consignent respectivement les huit
et six destinations exécutables. Ghidra avait déjà leurs références et les
corps de fonction restent inchangés.

Le scanner ne marque pas comme validés trente-deux dispatchs justifiés par le flot :
`0x19dab18`, `0x1a1b618`, `0x19df548`, `0x19df1a0`, `0x19edcd2`, `0x19ab308`,
`0x19ac774`, `0x19acbd8`, `0x1a944fa`, `0x1a97348`, `0x1a6d99c`, `0x1a6d490`, `0x19893b8`, `0x19d98de`, `0x1a51144`, `0x1a58ed4`, `0x1964718`, `0x19c8daa`, `0x19c5e78`, `0x1a41ada`, `0x1a58eee`, `0x19da38c`, `0x19da4fe`, `0x19da5d8`, `0xffa039f6`, `0x1a6b470`, `0x19e3232`, `0x1a4c2e8`, `0x1977fb0`, `0x1a94a1e`, `0x19bfa6c` et `0x1a98822`. Il ne suit pas encore la relecture d’un champ dans un autre
registre (`0x19dab18`), une constante de borne avant l’entrée Ghidra
(`0x1a1b618`), les sélecteurs conservés ou recopiés avant le saut (`0x19df548`,
`0x19df1a0`), le champ sauvegardé puis rechargé (`0x19edcd2`), le global
borné puis chargé (`0x19ab308`), ni les champs comparés puis relus
(`0x19ac774`, `0x19acbd8`). Les autres formes incluent un champ décrémenté
avant sa garde (`0x1a944fa`), une relecture après `< 6` (`0x1a97348`), un
argument décrémenté puis borné `< 7` (`0x1a6d99c`) et un index décrémenté
comparé à `0x0b` (`0x1a6d490`).

Parmi les cas signalés sans borne automatique, cinquante dispatchs manuels :
`0x1963598`, `0x19cbf8e`,
`0x19e007c`, `0x19c8d74`,
`0x1a0db1c`, `0x197159c`, `0x1a11224`, `0x19edbec`, `0x193ce54`, `0x1966c38`, `0x1978132`,
`0x191b606`, `0x19cc0c6`, `0x19bde3e`, `0x19dac0c`, `0x19db018`,
`0x19d5c6c`, `0x1a6b9b0`, `0x19dab18`, `0x1a1b618`, `0x19df548`,
`0x19df1a0`, `0x19edcd2`, `0x19ab308`, `0x19ac774`, `0x19acbd8`,
`0x1a944fa`, `0x1a97348`, `0x1a6d99c`, `0x1a6d490`, `0x19893b8`, `0x19d98de`, `0x1a51144`, `0x1a58ed4`, `0x1964718`, `0x19c8daa`, `0x19c5e78`, `0x1a41ada`, `0x1a58eee`, `0x19da38c`, `0x19da4fe`, `0x19da5d8`, `0xffa039f6`, `0x1a6b470`, `0x19e3232`, `0x1a4c2e8`, `0x1977fb0`, `0x1a94a1e`, `0x19bfa6c` et `0x1a98822` sont
justifiés par le flot ou les appels connus et documentés ci-dessous. Les autres restent à revue :
aucun n’est attaché automatiquement sur la seule base d’une séquence de
pointeurs. Les 109 plans historiques rejoués dans le projet couvrent les
tables bornées qui avaient déjà été validées avant les réparations manuelles
documentées ici.

### Dispatchs `0x1964718`, `0x19c8daa` et `0xffa039f6`

À `0x1964718`, l’index `R7 - 0x10` est gardé `< 5`; les cinq entrées de
`0x18d2a30` pointent dans la fonction source. Ghidra avait déjà les cinq
références, et le corps de 3 872 octets ne change pas. Le C expose le
`switch(param_2)`. Plan : `tools/ghidra/plans/dispatch-1964718.tsv`.

À `0x19c8daa`, le champ `[P5 + 0x28]` est chargé dans `R0`, rechargé dans
`P1`, puis gardé `< 4`. Les indices 0 et 1 partagent `0x19c8e48`; les deux
autres vont à `0x19c8f86` et `0x19c8f82`. La table suivante commence à
`0x18e1154` et correspond au dispatch déjà traité `0x19c8d74`; plan :
`tools/ghidra/plans/dispatch-19c8daa.tsv`.

À `0xffa039f6`, `R2 - 0x10` est gardé `< 4` avant la table `0x18de254`. Les
indices 0 et 2 partagent `0xffa03a5e`; les autres vont à `0xffa03b9e` et
`0xffa038d8`. Les quatre références existaient déjà. Plan :
`tools/ghidra/plans/dispatch-ffa039f6.tsv`.

### Dispatch `0x1a6b470`

À `0x1a6b458`, `R1` reçoit `W[P5 + 0x10]`; l’instruction suivante calcule
`R1 & 3`, puis copie cette valeur dans `P1` avant le saut à `0x1a6b470`.
La borne est donc directement imposée par le masque : indices 0 à 3 dans la
table `0x18ff4d8`, vers `0x1a6b48c`, `0x1a6b638`, `0x1a6b63a` et
`0x1a6b642`. La table suivante commence à `0x18ff4e8` et correspond au
dispatch séparé `0x1a6b9b0`. Ghidra avait déjà quatre références; le corps
de 570 octets reste identique et le C expose `switch((ushort)param_2[4] & 3)`
(plan `tools/ghidra/plans/dispatch-1a6b470.tsv`).

### Dispatch `0x19e3232`

La valeur chargée depuis `[P5]` est masquée par `0x0f` aux adresses
`0x19e3222` et `0x19e3224`, puis sert d’index à la table `0x18e45ec`. Les
indices 0 à 15 ont dix cibles uniques; les indices 0 et 2, 8/9/11 ainsi que
10/12/13/14 partagent des blocs. Les cinq mots de code après l’indice 15
restent hors du plan, car le masque ne permet pas de les sélectionner. Ghidra
avait déjà dix références; le corps reste à 2 310 octets et le C expose le
`switch`. Plan : `tools/ghidra/plans/dispatch-19e3232.tsv`.

### Dispatch `0x1a4c2e8`

Dans `0x1a4c0f0`, le sélecteur est calculé par `R5 - 0x6f` à
`0x1a4c2d0`, puis comparé à 10 à `0x1a4c2d4`; le saut n’est atteint que
si la comparaison est vraie. Les indices 0 à 9 de `0x18fafc0` dirigent vers
`0x1a4c5e8` (0, 1, 6, 9), `0x1a4c300` (2, 3, 5, 7, 8) ou
`0x1a4cb04` (4). L’entrée 10 commence les données ASCII. Ghidra avait déjà
trois références; le corps reste à 3 022 octets et le C expose le dispatch.
Plan : `tools/ghidra/plans/dispatch-1a4c2e8.tsv`.

### Dispatch `0x1977fb0`

Le sélecteur est le global `0x1aab9fc`. Les écritures trouvées dans le flot
lui affectent `2` à `0x19776fc`, `1` à `0x1977862`, `3` à `0x19778ea` et
`0` à `0x19778a8`; sa valeur initiale ELF est nulle. Cela borne l’index aux
quatre valeurs 0 à 3. La table `0x18d4c1c` pointe, dans l’ordre, vers
`0x1977fb2`, `0x1977fca`, `0x1977fe4` et `0x1977ff6`. La table suivante
commence à `0x18d4c2c` pour le dispatch séparé `0x1978132`. Ghidra ajoute
quatre références et étend le corps de 46 à 132 octets; le C expose
`switch(DAT_01aab9fc)`. Plan : `tools/ghidra/plans/dispatch-1977fb0.tsv`.

### Dispatch `0x1a94a1e`

`P4 = R6` avant le calcul d’adresse; le saut indexe la table `0x190c798`.
Les six mots de la table sont des pointeurs de code : indices 0 à 5 vers
`0x1a94a7a`, `0x1a94b20`, `0x1a94b24`, `0x1a94b2a`, `0x1a94b2c` et
`0x1a94a7a`; les mots suivants sont des données non exécutables. Les deux
seuls appels directs de `0x1a94918` observés sont à `0x1a94b60` et
`0x1a94b80`; ils passent respectivement `R0 = 1` et `R0 = 3`, repris dans
`R6`. Ghidra ajoute cinq références et étend le corps de 354 à 560 octets;
le C expose `switch(param_1)`. Plan :
`tools/ghidra/plans/dispatch-1a94a1e.tsv`.

### Dispatch `0x19bfa6c`

La table à `0x18e05b0` contient huit pointeurs exécutables, indices 0 à 7;
les mots suivants commencent une chaîne ASCII. Les cibles, dans l’ordre, sont
`0x19bfa70`, `0x19bfa6e` (indices 1 et 2), `0x19bfa88`, `0x19bfa9e`,
`0x19bfab0` et `0x19bfac4` (indices 6 et 7). Les 49 appels directs
observés vers `0x19bfa30` passent les indices 0, 1, 6 ou 7; le flot du
fonctionnement interne ne contient pas de garde haute avant le saut, donc ces
valeurs observées ne sont pas présentées comme la borne générale du paramètre.
Ghidra ajoute six références, étend le corps de 62 à 188 octets et expose
`switch(param_2)`. Plan : `tools/ghidra/plans/dispatch-19bfa6c.tsv`.

### Dispatch `0x1a98822`

Dans `0x1a982b4`, `[P0 + 0x64]` est chargé dans `R1`, vérifié `< 6` à
`0x1a9880a`, puis rechargé dans `P1` avant le saut `0x1a98822`. Les six
entrées de `0x190c9f8` pointent vers `0x1a98510`, `0x1a98abe`,
`0x1a98ae2`, `0x1a98b04`, `0x1a98b06` et de nouveau `0x1a98510`; le mot
suivant contient de l’ASCII. Ghidra avait cinq références uniques et le corps
de 2 138 octets ne change pas. Le C utilise des labels et `goto` pour les
chemins de ce dispatch, sans produire de `switch`. Plan :
`tools/ghidra/plans/dispatch-1a98822.tsv`.

### Dispatch `0x19c5e78`

Dans `0x19c5e2c`, l’argument `R1` est copié dans `R4`, puis indexe par pas de
quatre la table `0x18e1078`. Les cinq appels directs connus passent les
sélecteurs 1, 3, 1, 2 et 2 (`0x19c7378`, `0x19c82ac`, `0x19c8dae`,
`0x19c8e42`, `0x19c9264`); le premier appel initialise explicitement `R1` à
1, et les quatre autres le chargent immédiatement avant l’appel. La table
contient quatre pointeurs exécutables, indices 0 à 3, suivis d’octets ASCII.
Ghidra ajoute quatre références et étend le corps de 78 à 440 octets; le C
expose les cas 1, 2 et 3. Plan : `tools/ghidra/plans/dispatch-19c5e78.tsv`.

### Dispatch `0x1a41ada`

Dans `0x1a3f8cc`, le champ de type sauvegardé à `0x1a418d2` est rechargé
dans `R5` à `0x1a41960`, décrémenté de 6, puis gardé `< 4` en non signé à
`0x1a41974`. Le chemin pris mène directement à `0x1a41ac2`, où cette même
valeur est copiée dans `P5` et indexe `0x18fa5f0`. Les quatre entrées pointent
vers `0x1a421ca`, `0x1a421ea`, `0x1a42244` et de nouveau `0x1a42244`. Ghidra
avait déjà les trois destinations uniques; le corps reste à 10 536 octets et
le C expose `switch(uVar21 - 6)`. Plan :
`tools/ghidra/plans/dispatch-1a41ada.tsv`.

### Dispatch `0x1a58eee`

Le dispatch précédent `0x1a58a00` est gardé sous 42 et son entrée 31 pointe
vers `0x1a58ed6`. Avant ce saut, `R5` reçoit `[P2]` à `0x1a589ec`; à l’entrée
atteinte, `P1` recharge `[P2]` à `0x1a58ed6`, puis `R5 < 11` est testé à
`0x1a58eda`. Il s’agit du même sélecteur. La table `0x18fc10c` a onze entrées
et dix destinations uniques; l’entrée 10 rejoint l’entrée 0. Ghidra avait
déjà les dix références et le corps de 2 390 octets reste identique. Le C
expose le switch imbriqué des indices 0 à 10. Plan :
`tools/ghidra/plans/dispatch-1a58eee.tsv`.

### Dispatch `0x1a6c9dc`

La table à `0x18ff574` a 16 indices, de 0 à 15, et 15 destinations uniques.
Les indices 0 et 9 aboutissent au même bloc. Les valeurs d’index ont été
recoupées depuis les appels directs; le maximum observé est 15. Le plan ajoute
15 références de saut calculé. Ghidra rattache ainsi 142 octets de blocs au
corps de `0x1a6c9b4` (56 à 198 octets) et reconstruit un `switch`.

### Dispatch `0x197635e`

La table `0x18d4980` dans `0x197631c` a quatre entrées. Les quatre cibles sont
exécutables et dans la fonction source; le mot qui suit les entrées commence
la chaîne `$document...`, ce qui étaye la borne. L’ajout de quatre références
étend le corps de 68 à 126 octets et produit un `switch(param_2)` à quatre
cas. Les appels indirects internes aux branches restent à résoudre.

### Bloc d’écriture partagé `0x19b2604`

Neuf appels directs dans `0x19b05d0` visent l’intérieur du corps
`0x19b25d8`. Les 16 octets du bloc lisent le mot global `0x01baaf90`, le
rangent dans le pointeur reçu, puis retournent. La fonction est maintenant
nommée `shared_default_store`; le rôle métier du global demeure inconnu.
Sa création augmente le nombre de fonctions de 4 885 à 4 886 sans modifier
le code machine.

### Dispatchs `0x19dac0c` et `0x19db018`

Dans `0x19daa70`, le contenu d’un champ est contrôlé `< 4`, puis relu pour
indexer la table `0x18e346c` à `0x19dac0c`. Les quatre cibles sont dans le
corps source.

Dans `0x19daf18`, une valeur chargée depuis `0x1aad644` est stockée dans
`[P4]`, contrôlée `< 4`, puis rechargée pour indexer `0x18e34c0` à `0x19db018`.
Les quatre cibles sont aussi dans le corps source. Les deux réparations
confirment les gardes et les `switch`; elles n’ajoutent pas de références,
car Ghidra avait déjà couvert les blocs.

### Dispatch `0x19dab18`

Dans `0x19daa70`, le même champ `[puVar8]` est lu dans `uVar5` puis `uVar9`.
La garde `uVar5 < 4` précède le saut à `0x19dab18`; le chemin hors borne
signale `MasterController.cpp:241` avec l’invariant `subscreen_ <=
kCompressor`. Le calcul utilise la base `0x18e345c` et l’index `uVar9`.
Lecture indépendante des mots ELF : les quatre premières entrées sont
`0x19dac72`, `0x19dacb0`, `0x19dacce` et `0x19dad0e`. Le mot suivant, à
`0x18e346c`, ouvre la table distincte déjà documentée de `0x19dac0c`; la
borne de quatre est donc étayée par la garde et par la limite entre tables.

Avant la réparation, Ghidra avait zéro référence de saut calculé à ce site.
`OverrideJumpTable.java` ajoute les quatre références et rattache 190 octets
au corps de `0x19daa70` (998 à 1 188 octets). La décompilation seule expose
maintenant `switch(uVar9)` avec les cas 0 à 3. Le plan reproductible est
`tools/ghidra/plans/dispatch-19dab18.tsv`; le rapport local est conservé dans
l’atelier Ghidra, pas dans Git.

### Dispatch `0x1a1b618`

À `0x1a1b5f0`, `R1` reçoit la constante 8; l’entrée Ghidra de la fonction est
`0x1a1b5f2`, puis `R0 < R1` garde l’accès à la table. Le calcul à
`0x1a1b618` utilise l’index `R0` et la base `0x18f5910`. Les huit mots ELF
donnent, dans l’ordre, `0x1a1b638`, `0x1a1b64c`, `0x1a1b662`, `0x1a1b672`,
`0x1a1b688`, `0x1a1b698`, `0x1a1b6a8` et `0x1a1b6b8`. Le mot suivant commence
la chaîne `..\\src`, ce qui borne la table à huit entrées.

Chaque cible appelle un moteur différent (`0x197d880`, `0x19af25c`,
`0x19e61bc`, `0x1a1c144`, `0x1a32f94`, `0x19e784c`, `0x19a6200` et
`0x194425c`), restaure le cadre et retourne à l’appelant. Ghidra avait zéro
référence calculée au dispatch; l’override en ajoute huit et étend le corps de
68 à 218 octets. La décompilation seule montre désormais un `switch` à huit
cas. Les avertissements qui restent dans ces branches sont sur leurs sauts de
retour `[FP + 4]` après `UNLINK`, pas sur cette table.

Le plan versionné est `tools/ghidra/plans/dispatch-1a1b618.tsv`; la
décompilation et le rapport de Ghidra restent dans l’atelier local.

### Dispatch `0x1a0de3c`

Dans `0x1a0ddcc`, `R3` conserve le paramètre d’entrée puis est décrémenté
avant l’indexation de la table `0x18f2ff0`. Les huit mots ciblent
`0x1a0de3e`, `0x1a0de78`, `0x1a0de80`, `0x1a0de8e`, `0x1a0de80`,
`0x1a0de80`, `0x1a0de80` et `0x1a0de98`; le mot suivant commence la chaîne
`..\\src`, ce qui fixe la frontière de cette table. Les deux appels directs
Ghidra connus passent respectivement `4` et `1`, donc sélectionnent les
indices 3 et 0. Le détail est dans
`tools/ghidra/dispatch-evidence/1a0de3c-call-contexts.tsv`.

Le plan `tools/ghidra/plans/dispatch-1a0de3c.tsv` ajoute cinq références
calculées et réutilise trois références existantes. Le corps de
`0x1a0ddcc` passe de 114 à 214 octets, sans fonction nouvelle. Ghidra nomme
maintenant la table dans le C, mais conserve l’avertissement « trop de
branches » et rend encore le dispatch comme appel indirect; cette correction
améliore la couverture du corps sans reconstituer le `switch`.

La revue canonique des neuf avertissements `other_review` a aussi validé les
tables `0x1977482` et `0x1a50608`. La première a quatre entrées à `0x18d4b8c`
avant une chaîne de source; les écritures repérées de son sélecteur global
`0x1aab9f4` valent 0, 1 ou 2. La seconde a quatre entrées à `0x18fb268`
avant une chaîne; son sélecteur `0x1b4ee88` vaut initialement 0 et son seul
stockage direct repéré écrit 0. Les deux
plans ajoutent quatre références chacun et agrandissent les corps de 84 à 682
octets et de 78 à 646 octets, sans créer de fonctions. Ghidra conserve encore
les avertissements « trop de branches » sur ces sites. Les preuves d’état
sont dans `tools/ghidra/dispatch-evidence/1977482-selector-writes.tsv` et
`tools/ghidra/dispatch-evidence/1a50608-selector-state.tsv`.

Quatre autres avertissements sont des retours : `0x1aa4980`, `0x1aa49b2` et
`0x1aa49c8` sautent vers `P2` après `P2 = RETS`; `0x1aa4b7e` saute vers `P0`
après `P0 = RETS`. `0xffa09eca` est un trampoline qui saute vers `P3` reçu
dans `R2`, et `0xffa0a23c` transfère le contrôle au callback global
`0xff802f3c`. Le relevé des neuf sites est versionné dans
`tools/ghidra/dispatch-evidence/indirect-jump-review.tsv`.

### Dispatch `0x19df548`

Dans la branche 3 de la fonction `0x19df22c`, le helper appelé à `0x19df528`
renvoie un sélecteur. Le flot vérifie ce résultat `< 4` avant le saut indirect
à `0x19df548`. La base `0x18e40d0` avait été chargée à `0x19df264` et reste
disponible dans cette branche après le dispatch externe. Les quatre mots ELF
sont `0x19df54a`, `0x19df56c`, `0x19df574` et `0x19df57c`; le mot suivant
commence le texte ASCII `what`, ce qui concorde avec la garde à quatre.

Ghidra n’avait aucune référence calculée à ce site. L’override ajoute quatre
références et rattache 20 octets au corps de `0x19df22c` (888 à 908 octets).
Le pseudo-code obtenu contient un `switch` sur la valeur de la table
`ppuVar9[uVar6]`, donc sur les adresses de destination, avec les cas
`0x19df56c`, `0x19df574` et `0x19df57c`; le cas par défaut correspond à
`0x19df54a`. Un second `switch(uVar6)` dans le même bloc exprime les quatre
branches par indice. Le plan reproductible est
`tools/ghidra/plans/dispatch-19df548.tsv`; les exports C et le rapport restent
dans l’atelier local.

### Dispatch `0x19df1a0`

Dans la fonction `0x19df128`, le résultat du helper à `0x19df138` est contrôlé
`< 4` à `0x19df13c`; le chemin invalide saute au bloc `0x19df170`. Sur le chemin
valide, `R0` est copié dans `P1`, puis `P1` indexe la base `0x18e4090` avant le
saut calculé. Les quatre premiers mots ELF pointent vers `0x19df210`,
`0x19df234`, `0x19df23c` et `0x19df244`; ils sont suivis immédiatement par la
table distincte `0x18e40a0` utilisée au dispatch `0x19df150`.

Avant l’override, le site n’avait aucune référence calculée. L’ajout des
quatre références fait apparaître un `switch` sur `uVar2`, suivi d’un `switch`
sur les adresses de destination. Les chemins 1 à 3 ont des entrées en cascade
aux blocs `0x19df234`, `0x19df23c` et `0x19df244`; le chemin 0 rejoint le bloc
`0x19df210`. Trois cibles étaient hors du corps Ghidra initial : les
références passent de 0 à 4, mais le corps n’augmente que de 196 à 198 octets.
Le plan versionné est `tools/ghidra/plans/dispatch-19df1a0.tsv`; les exports C
et le rapport restent dans l’atelier local.

### Dispatch `0x19d5c6c`

La table `0x18e2170` contient 15 adresses distinctes, toutes dans du code
exécutable. L’entrée qui suit appartient à une chaîne de texte, ce qui borne
la table à ces 15 mots. Le sélecteur est décrémenté avant l’indexation; les
trois appels directs connus passent `4`, `8` et `14`, donc atteignent les
indices `3`, `7` et `13`. Le plan rattache les 15 branches à `0x19d5c2c` : le
corps passe de 66 à 744 octets et reçoit 15 références calculées. Le C expose
maintenant les branches de mise à jour d’état sous forme de `switch`. Les
appels directs trouvés ne couvrent que les cas 4, 8 et 14; les autres branches
sont reconstruites depuis la table, sans appel direct trouvé dans ce binaire.

### Dispatch `0x1a6b9b0`

La table interne `0x18ff4e8` a 16 entrées et 15 destinations; les indices 0 et
14 partagent une cible. L’unique appel direct du helper `0x1a6b988` vient de
`0x1a6c9ec`. Dans la table externe `0x18ff574`, les indices 0 et 9 aboutissent
à ce site; le helper reçoit donc l’un de ces deux indices sur ce chemin. Le
corps du helper passe de 60 à 1 380 octets et 15 références sont ajoutées.
Le C expose les branches de callbacks et de mise à jour d’état sous forme de
`switch`.

### Dispatch `0x19bde3e`

Dans `0x19bddc0`, un octet chargé depuis `[SP + 0x2c]` est comparé à `8`,
puis cette même valeur est rechargée et utilisée pour indexer `0x18dfd40`.
Les huit cibles sont dans le corps source; plusieurs indices partagent des
blocs. Ghidra avait déjà six références et un `switch`; l’annotation fait
apparaître la garde `< 8` autour des huit cas.

### Dispatch `0x19cc0c6`

Dans `0x19cbe48`, l’index calculé plus tôt est sauvegardé sur la pile et
contrôlé `< 5` avant le premier dispatch. La seconde table `0x18e1688` recharge
cette même valeur depuis la pile; ses cinq premiers indices concordent avec la
borne et ses cibles sont dans le corps source. Les indices 0 à 4 sont visibles
dans un second `switch`. Le balayage trouvait dix pointeurs contigus, mais
seuls les cinq premiers sont inclus dans le plan, conformément à la borne.

### Dispatch `0x19cbf8e`

La borne `R0 < 5` est suivie d’une sauvegarde de la même valeur, puis de sa
relecture dans le registre d’index. Le plan contient cinq entrées vers cinq
blocs; le corps de `0x19cbe48` passe de 1 480 à 2 076 octets. Les branches
produisent un `switch` à cinq cas dans le C.

### Dispatch `0x19e007c`

Le code lit le champ à `P2 + 0x54`, contrôle cette valeur `< 5`, puis relit ce
même champ comme index. Les cinq destinations exécutables donnent un
`switch` à cinq cas. Le corps de `0x19dfecc` passe de 456 à 866 octets.

### Dispatch `0x19c8d74`

Le champ `[FP + 0x28]` est lu dans `R2`, contrôlé `< 4`, puis relu dans `P1`
avant le calcul de la table. Les quatre indices ont trois destinations
distinctes; le corps de `0x19c8d38` passe de 1 162 à 1 324 octets.

### Dispatch `0x1a0db1c`

Le champ `[P5 + 0x1c]` est lu dans `R0`, contrôlé `< 4`, puis relu dans `P1`
comme indice de la table. Les quatre destinations reconstruisent les branches;
le corps de `0x1a0da44` passe de 338 à 354 octets.

### Dispatch `0x197159c`

La valeur de `[SP + 0x34]` est chargée dans `R5`, contrôlée `< 8`, puis
rechargée dans `P0` pour indexer la table. Huit indices pointent vers cinq
blocs distincts; le corps de `0x1970ee8` passe de 2 072 à 2 480 octets.

### Dispatch `0x1a11224`

La valeur de `[P3 + 0x18]` est chargée dans `R7` et contrôlée `< 4`, puis
rechargée dans `P1` avant l’indexation. Quatre entrées produisent quatre
références de saut; le corps de `0x1a11118` passe de 712 à 736 octets.

### Dispatch `0x1978132`

La fonction `0x1978008` contrôle le paramètre `< 0x24`, puis soustrait `3`
et contrôle le résultat `< 9` avant d’indexer la table `0x18d4c2c`. Les neuf
indices ont huit destinations distinctes; les indices 1 et 2 partagent un
bloc. Ghidra avait huit références; la réparation ajoute explicitement la
garde et montre les cas 0 à 8. Plusieurs branches contiennent encore des
appels indirects distincts non résolus.

### Dispatch `0x1966c38`

Dans `0x196691c`, une valeur de caractère est diminuée de `9`, le résultat
est contrôlé `< 5`, puis réutilisé comme index de la table `0x18d2d28`. Les
cinq indices ont deux destinations distinctes; les indices 0, 1, 3 et 4
partagent une cible. Ghidra avait deux références et un traitement partiel;
la réparation rend le test et les cinq cas explicites dans le C.

### Dispatch `0x193ce54`

Dans `0x193cd64`, le paramètre est d’abord vérifié `< 0x2d`. La branche de
la table soustrait `0x10`, contrôle le résultat `< 5`, puis l’utilise comme
index de `0x18c7678`. Cinq indices ont quatre destinations distinctes; les
indices 3 et 4 partagent le même bloc. Ghidra avait déjà quatre références et
un `switch`; l’annotation ajoute la garde d’index explicite. Les appels
indirects exécutés ensuite dans certaines branches ne sont pas reconstruits.

### Dispatch `0x191b606`

La fonction `0x191b560` lit le champ de commande depuis la file, le contrôle
`< 9`, le sauvegarde sur la pile, puis le recharge comme index de la table
`0x18c3ce8`. Les neuf cibles restent dans le corps de la fonction. Ghidra
avait déjà les neuf références et un `switch`; l’annotation manuelle ajoute
la garde `< 9` visible dans le C. Les chaînes de diagnostic voisines nomment
`dsp/audio_clipboard.cpp` et vérifient notamment le canal `[0, 3]`, les tailles
maximales de copie et l’état de la file. Cela donne une piste concrète pour
valider les commandes de presse-papiers audio dans l’émulateur.

### Dispatch `0x19edbec`

Le champ `[P1 + 0xe4c]` est lu et contrôlé `< 4`, puis relu dans le registre
utilisé pour indexer la table `0x18e6040`. Les quatre indices ont trois
cibles distinctes; les indices 1 et 3 partagent une cible. Ghidra ajoute trois
références de saut et étend le corps de `0x19edbb8` de 940 à 982 octets. Le C
montre les branches distinctes pour les cas 0 et 2, les cas 1 et 3 rejoignant
le même chemin.

### Dispatch `0x19edcd2`

Dans la même fonction, la valeur de `[P1 + 0xe4c]` est relue depuis `[SP +
0x34]` à `0x19edcb4`, contrôlée `< 4` à `0x19edcbc`, puis l’indexation utilise
`P0`, sauvegardé plus tôt depuis `[P1 + 0xe4c]`. La base est `0x18e6030`; ses
quatre entrées sont `0x19edf86`, `0x19edfe6`, `0x19ee012` et `0x19edfb8`.
L’adresse `0x18e6040` commence la table distincte de `0x19edbec`.

Ghidra n’avait aucune référence calculée à `0x19edcd2`. L’override en ajoute
quatre et étend le corps de `0x19edbb8` de 982 à 1 250 octets. Le C expose
maintenant le contrôle en `switch` à quatre cas. Le plan est
`tools/ghidra/plans/dispatch-19edcd2.tsv`; le rapport et le C restent dans
l’atelier Ghidra local.

### Dispatch `0x19ab308`

Dans `0x19ab2aa`, le sélecteur global `DAT_ff9076bc` est mis à jour puis
borné explicitement : valeurs négatives ramenées à 4, valeurs supérieures à 4
ramenées à 0, puis contrôle `< 5`. Sur le chemin valide, le sélecteur est
chargé dans `P1` et indexe la table `0x18dd8cc`. Les cinq cibles ELF sont
`0x19ab368`, `0x19ab378`, `0x19ab390`, `0x19ab3b0` et `0x19ab3d0`.

Ghidra avait déjà une référence; l’override porte le total de une à cinq et
étend le corps de 188 à 318 octets. Le C expose maintenant les cinq cas et
leurs appels de callback. Le plan est `tools/ghidra/plans/dispatch-19ab308.tsv`;
le C et le rapport restent dans l’atelier local.

### Dispatchs `0x19ac774` et `0x19acbd8`

Dans `0x19ac4b4`, `[P5]` est chargé dans `R0`, comparé à `R1 = 0x0b`, puis
rechargé dans `P1` avant l’indexation de `0x18ddd94`. Les 11 entrées visent
`0x19ac984`, `0x19ac510`, `0x19ac998`, `0x19ac99a`, `0x19ac99c`, `0x19ac99e`,
`0x19ac9a0`, `0x19ac9a2`, `0x19ac510`, `0x19ac9a4` et `0x19ac9ae`. Les indices
1 et 8 partagent la cible `0x19ac510`. Ghidra avait déjà dix références
uniques; le plan confirme les 11 cas et le C les expose sous forme de switch.

Dans `0x19ac9b8`, le même contrôle `< 0x0b` et le rechargement de `[P5]`
précèdent l’indexation de `0x18dde80`. Ses onze cibles, dans l’ordre, sont
`0x19accbc`, `0x19acce4`, `0x19accf0`, `0x19accfc`, `0x19acd08`, `0x19acd14`,
`0x19acd20`, `0x19acd2c`, `0x19ac9fc`, `0x19acd38` et `0x19acd4c`. Ghidra avait
déjà onze références; le switch obtenu expose les cas de table, tandis que
les appels indirects internes à ces blocs restent à résoudre. Les plans sont
`tools/ghidra/plans/dispatch-19ac774.tsv` et
`tools/ghidra/plans/dispatch-19acbd8.tsv`.

### Dispatchs `0x1a944fa` et `0x1a97348`

À `0x1a944fa`, le champ `[P5 + 0x64]` est décrémenté, puis le résultat est
contrôlé `< 5` avant l’indexation de `0x190c6d0`. Les cinq cibles sont
`0x1a94570`, `0x1a94584`, `0x1a945a4`, `0x1a94472` et `0x1a945fa`; les
destinations étaient déjà couvertes. Le pseudo-code expose les cinq cas du
sélecteur décrémenté.

À `0x1a97348`, le champ `[P0 + 0x64]` est contrôlé `< 6`, puis relu dans `P1`
pour indexer `0x190c9b8`. Les six entrées visent `0x1a970c6`, `0x1a97494`,
`0x1a974ac`, `0x1a974c4`, `0x1a974c6` et `0x1a970c6`; les indices 0 et 5
partagent la cible. Ghidra avait déjà cinq références distinctes dans les
deux fonctions. Les overrides donnent un `switch` explicite sans ajouter de
couverture. Plans : `tools/ghidra/plans/dispatch-1a944fa.tsv` et
`tools/ghidra/plans/dispatch-1a97348.tsv`.

### Dispatch `0x1a6d99c`

Dans `0x1a6d864`, l’argument sauvegardé dans `R6` est décrémenté, puis la
valeur est vérifiée `< 7` avant d’être copiée dans `P1` pour indexer
`0x18ff69c`. Les sept entrées visent `0x1a6da14` pour les indices 0, 1, 3, 4,
5 et 6, et `0x1a6d88e` pour l’indice 2. Ghidra avait déjà deux références
distinctes; le C expose maintenant la sélection à sept indices sans ajouter
de couverture. Plan : `tools/ghidra/plans/dispatch-1a6d99c.tsv`.

### Dispatch `0x1a6d490`

Dans `0x1a6d430`, `R1` est décrémenté, puis le résultat est comparé à
`R2 = 0x0b` avant l’indexation de `0x18ff5d8`. Les onze indices vont, dans
l’ordre, à `0x1a6d550`, `0x1a6d492`, `0x1a6d550`, `0x1a6d492`, `0x1a6d5b8`,
`0x1a6d492`, `0x1a6d492`, `0x1a6d492`, `0x1a6d5d8`, `0x1a6d492` et
`0x1a6d62c`. La table contiguë suivante commence à `0x18ff604` et sert au
dispatch distinct `0x1a6d476`. Ghidra avait déjà cinq destinations uniques
pour `0x1a6d490`; l’override rend ses onze indices visibles dans le C. Plan :
`tools/ghidra/plans/dispatch-1a6d490.tsv`.

### Dispatch `0x19893b8`

Dans `0x1988f44`, le champ `[P1 + 0x24]` est d’abord comparé à 4, puis
rechargé comme index de la table `0x18d6574`. Les quatre entrées pointent
vers `0x1989712`, `0x19897aa`, `0x19897b0` et `0x19897b8`, toutes dans la
fonction source. Ghidra avait déjà quatre références et son corps ne change
pas de taille; l’override rend néanmoins les quatre cas explicites en
`switch`. Plan reproductible : `tools/ghidra/plans/dispatch-19893b8.tsv`.

### Dispatch `0x19d98de`

Dans `0x19d9880`, l’index `R1 - 6` est gardé par `R1 < 15` avant le saut
indirect. La table à `0x18e3148` comporte 15 entrées : les indices 0 à 3
ont chacun une cible, les indices 4 à 9 rejoignent `0x19d989a`, et les
indices 10 à 14 rejoignent `0x19d98aa`. Ghidra avait déjà six références
uniques et un corps de 284 octets; le plan explicite la totalité des indices
et le C décompilé montre `switch(param_1 - 6)`. Plan :
`tools/ghidra/plans/dispatch-19d98de.tsv`.

### Dispatch `0x1a51144`

Dans `0x1a51058`, `R7 - 2` est comparé à 10 avant le saut via la table
`0x18fb2c0`. Les indices 0 à 9 aboutissent à huit destinations; les indices
1, 2 et 3 partagent `0x1a5108a`. Ghidra avait déjà huit références uniques
et le corps de 538 octets reste identique. Le C expose maintenant
`switch(param_1 - 2)`. Plan : `tools/ghidra/plans/dispatch-1a51144.tsv`.

### Dispatch `0x1a58ed4`

Dans `0x1a589a8`, la valeur `[P2]` est chargée dans `P1` pour indexer la
table `0x18fc0e0` et rechargée dans `R1` pour la garde `< 11`. Les onze
entrées aboutissent à dix destinations; les indices 0 et 10 partagent
`0x1a59048`. Ghidra avait déjà dix références uniques et le corps de
2 390 octets reste identique. Le C expose `switch(param_2 - 6U)`. Plan :
`tools/ghidra/plans/dispatch-1a58ed4.tsv`.

### Dispatchs `0x19da38c`, `0x19da4fe` et `0x19da5d8`

Les trois index relisent le global `0x1aad5f0` via `[P3 + 0x18]`, avec
`P3 = 0x1aad5d8`. Sa valeur initiale ELF est 0. Le dump Ghidra des références
à `0x1aad5f0` recense quatre écritures directes, toutes dans `0x19db7c4` :
`0x19db87a` écrit 0 ou 1 selon le chemin, `0x19db8c2` écrit 0,
`0x19db906` écrit 2 et `0x19db970` écrit 3. Le pseudo-code associe ces
valeurs aux cas de commande 6, 7, 8 et 9; aucun autre site d’écriture directe
n’apparaît dans les références Ghidra. Le sélecteur est donc borné à 0..3.

`0x19da38c` charge ce global à `0x19da366` et indexe `0x18e337c` à
`0x19da386`–`0x19da38c`. Les cibles sont `0x19da464`, `0x19da500`,
`0x19da51e` et `0x19da562`. Ghidra avait déjà les quatre références et son
corps reste à 732 octets.

`0x19da4fe` recharge le même global à `0x19da4e2` et indexe `0x18e338c`;
ses cibles sont `0x19da580`, `0x19da5dc`, `0x19da602` et `0x19da646`.
Ghidra ajoute quatre références et étend le corps de 732 à 932 octets.

`0x19da5d8` recharge encore le global à `0x19da5c0` et indexe `0x18e339c`;
ses cibles sont `0x19da664`, `0x19da720`, `0x19da84c` et `0x19da8c0`.
Le mot suivant est ASCII, ce qui borne la table à quatre entrées. Ghidra
ajoute quatre références; le corps reste à 932 octets. Les trois plans font
apparaître les switches dans le C :
`tools/ghidra/plans/dispatch-19da38c.tsv`,
`tools/ghidra/plans/dispatch-19da4fe.tsv` et
`tools/ghidra/plans/dispatch-19da5d8.tsv`.

Deux autres bases que le scanner laissait non résolues ont été établies
manuellement dans la fonction `0x1a11b48`. À `0x1a129d8`, l’octet
`[P1 + 0x19]` est diminué de 6 puis gardé `< 4` en non signé à `0x1a129e0`;
le saut `0x1a129f4` indexe la base `0x18f40b8`, conservée dans `[FP - 0x6c]`.
Ses cibles d’indices 0 à 3 sont `0x1a14390`, `0x1a12a00`, `0x1a14398` et
`0x1a143a2`; le mot suivant vaut `0x3f`, donc n’est pas une autre cible de
code. À `0x1a12a02`, `[P1 + 0x1a]` est également diminué de 6 puis gardé
`< 4` à `0x1a12a0a`; `0x1a12a1a` indexe la base distincte `0x18f40a8`, dont
les cibles sont `0x1a143ac`, `0x1a12a24`, `0x1a143b4` et `0x1a143bc`.
Cette table précède immédiatement celle de `0x18f40b8` : son mot 4 est le
premier pointeur `0x1a14390` de la table voisine. Ghidra avait déjà les
quatre références pour chacun des sauts; les overrides structurent le C en
deux switches sans étendre les tables. Plans :
`tools/ghidra/plans/dispatch-1a129f4.tsv` et
`tools/ghidra/plans/dispatch-1a12a1a.tsv`.

Dans `0x196d1be`, deux autres index sont bornés puis diminués avant le saut.
À `0x196d264`, `R3 - 0x64 < 10` garde l’index de `0x196d26e`, sur la table
`0x18d3a20`. Ses indices 0 à 9 ciblent
`[0x196d79e, 0x196d270, 0x196d78a, 0x196d270, 0x196d270, 0x196d270,
0x196d794, 0x196d270, 0x196d270, 0x196d79e]`. La table suivante commence
exactement à `0x18d3a48`. Puis `R3 - 0x48 < 18` à `0x196d2b8` garde
`0x196d2c2`, qui indexe cette seconde table de 18 entrées. Ses cibles sont
`[0x196d79e, 0x196d7a8, 0x196d27c, 0x196d7b4, 0x196d7c0, 0x196d79e,
0x196d7cc, 0x196d7d8, 0x196d7e4, 0x196d7f0, 0x196d7fc, 0x196d79e,
0x196d808, 0x196d814, 0x196d820, 0x196d79e, 0x196d82c, 0x196d838]`;
le mot suivant commence la chaîne ASCII `curr`. Ghidra connaissait déjà
respectivement quatre et quinze destinations distinctes; les corps restent
à 2 700 octets. Plans : `dispatch-196d26e.tsv` et `dispatch-196d2c2.tsv`.

Dans `0x1996530`, `P4 = 0x18da260` à `0x1996772`. Le champ haut de `R4` est
copié dans `R6` à `0x19967e2`; la garde `R6 < 6` à `0x19967d6` et la copie
`P1 = R6` à `0x19967dc` établissent l’index de `0x19967ec`. Les six cibles
sont `[0x1996dc6, 0x1996dcc, 0x1996dd2, 0x1996dd4, 0x1996dc6,
0x1996dde]`. Le mot suivant vaut `0x735c2e2e` (début de chaîne ASCII), ce
qui borne la table. Ghidra avait déjà cinq références distinctes; le corps
reste à 2 212 octets. Plan : `tools/ghidra/plans/dispatch-19967ec.tsv`.

À `0x19bcc3a`, l’octet lu dans `R0` à `0x19bcc0e` est diminué de `0x6e`,
puis gardé `< 8` à `0x19bcc2a`. Le global `P3 = 0x18dfb98` est chargé à
`0x19bcbde`; les huit cibles sont `0x19bcda4`, `0x19bcc3c`, `0x19bcdaa`,
`0x19bcdac`, `0x19bcdae`, `0x19bcdba`, `0x19bcdbc` et `0x19bcdc8`.
Le mot suivant commence la chaîne ASCII `Synt`. Ghidra avait huit références;
le corps reste à 1 038 octets. Plan : `dispatch-19bcc3a.tsv`.

À `0x1a25296`, le sélecteur `[P3 + 0x18]` est décrémenté puis gardé `< 4`
aux adresses `0x1a2527e–0x1a25286`. La base `0x18f5ddc`, sauvegardée à
`0x1a25278`, donne les cibles `0x1a25298`, `0x1a252f6`, `0x1a25344` et
`0x1a2539c`; le mot suivant commence une chaîne ASCII. Ghidra garde ses
quatre références et le corps de 454 octets. Plan : `dispatch-1a25296.tsv`.

À `0x1a5e018`, `[FP + 8] - 1` est gardé `< 4` à `0x1a5e00e–0x1a5e010`.
`P3 = 0x18fcac4` a été chargé à `0x1a5dfa6`. Les indices 0, 1 et 2 ciblent
`0x1a5e1a8`; l’indice 3 cible `0x1a5e1d4`. Le mot suivant commence une
chaîne ASCII. Ghidra avait deux références uniques; le corps reste à
760 octets. Plan : `dispatch-1a5e018.tsv`.

À `0x19da108`, `R2 = [P0]` est gardé `< 4` à `0x19da0fc`; le même mot est
rechargé dans `P0` à `0x19da0fe`. La base `0x18e335c` est placée dans
`[SP + 0x1c]` à `0x19da0c0`, puis relue à `0x19da102`. Les quatre cibles
sont `0x19da18c`, `0x19da19e`, `0x19da1b0` et `0x19da1c2`. Le mot suivant
est `0x19da3a0`, début d’une table distincte; la garde limite celle-ci à
quatre entrées. Ghidra avait les quatre références et le corps reste à
708 octets. Plan : `dispatch-19da108.tsv`.

À `0x19df548`, le résultat de l’appel à `0x19df532` est gardé `< 4` à
`0x19df536`. Le pointeur de base `0x18e40d0` est chargé dans `P0` à
`0x19df264`; le chemin atteint `0x19df528` sans réécrire ce registre avant
le calcul d’index à `0x19df542`. Les quatre cibles sont `0x19df54a`,
`0x19df56c`, `0x19df574` et `0x19df57c`; le mot suivant est ASCII (`what`).
Ghidra avait déjà les quatre références et le corps reste à 908 octets.
Plan : `dispatch-19df548.tsv`.

Dans `0x1a4c0f0`, `P1 = 0x18faf7c` est établi à `0x1a4c130–0x1a4c134`.
Le caractère `[P4++]` lu à `0x1a4c15a` est diminué de `0x20` puis gardé
`< 0x11` à `0x1a4c160–0x1a4c166`; `0x1a4c170` indexe donc 17 entrées.
Les indices 0 à 16 ciblent `0x1a4ccaa`, `0x1a4ccac`, `0x1a4ccb0`,
`0x1a4ccb2`, `0x1a4ccb6`, `0x1a4ccb8`, `0x1a4ccba`, `0x1a4ccbc`,
`0x1a4ccbe`, `0x1a4ccc0`, `0x1a4ccc2`, `0x1a4ccc4`, `0x1a4ccca`,
`0x1a4cccc`, `0x1a4ccd0`, `0x1a4ccac` et `0x1a4ccd2`. Le mot 17 vaut
`0x1a4c5e8`; il reste hors de la table car la garde autorise seulement 0..16.
Ghidra avait 16 références uniques; le corps reste à 3 022 octets.
Plan : `dispatch-1a4c170.tsv`.

## Sauts indirects à résolution contextuelle

Le rapport statique initial classait 14 bases comme non résolues; les 13 sites
à plan manuel ont maintenant une base, une borne et des entrées vérifiées.
Le dispatch `0x1a9f532` est résolu séparément par contexte d’appel. Il ne
reste aucune destination de ces 14 sites sans résolution documentée.

À `0x196d666`, le bloc de boucle à `0x196d512` charge `R1 = 0x12` (18) et
`P0 = 0x018d39b0`. Si le caractère courant n’est pas nul, le contrôle revient
à ce bloc et recharge ces deux valeurs. Le chemin vers le saut passe par
`0x196d652`, où l’index est `R2 - 0x48` (caractère moins 72), puis par la
garde non signée `< 18` à `0x196d654`; les appels précédemment observés ne
sont donc pas sur ce chemin de dispatch. Les 18 mots de `0x18d39b0` sont
`0x196db96`, `0x196d5b8`, `0x196dba8`, `0x196d5b8`, `0x196d5b8`,
`0x196dbee`, `0x196d5b8`, `0x196d5b8`, `0x196d5b8`, `0x196d5b8`,
`0x196d5b8`, `0x196dc08`, `0x196d5b8`, `0x196d5b8`, `0x196d5b8`,
`0x196d8c0`, `0x196d5b8` et `0x196dc2c`; toutes les cibles sont des débuts
d’instruction. Le mot suivant, à `0x18d39f8`, appartient à une autre table.
Le plan `tools/ghidra/plans/dispatch-196d666.tsv` confirme les 18 entrées.
Ghidra les connaissait déjà toutes : 18 références existantes, aucune ajoutée,
corps de `0x196d1be` inchangé à 2 516 octets, aucune fonction créée ni
rollback.

À `0x19966c4`, l’index `[FP + 8]` est borné `< 6` à `0x19966b4`. Le prologue
charge `P1 = 0x018da248` à `0x19965f0–0x19965f4` puis le sauvegarde dans
`[SP + 0x38]` à `0x19965fc`; aucune écriture intermédiaire de ce slot
n’intervient avant sa lecture à `0x19966bc`. Les six mots de la table sont
`0x01996c12`, `0x01996c40`, `0x01996c78`, `0x01996ca8`, `0x01996ce0` et
`0x01996d2c`, tous des débuts d’instruction. Le mot suivant, à `0x018da260`,
est la base de la table distincte du dispatch `0x19967ec`. Le plan
`tools/ghidra/plans/dispatch-19966c4.tsv` a ajouté les six références et
étendu le corps de `0x1996530` de 1 806 à 2 212 octets, sans créer de fonction
supplémentaire.

À `0x1a9f532`, `FUN_01a9f504` reçoit en `P0` un tableau structuré ainsi :
le nombre `n` en mot zéro, `n` clés triées dans les mots `1…n`, puis un
handler de repli au mot `n+1` et les handlers associés aux clés dans les
mots `n+2…2n+1`. La recherche porte sur les clés; l’indice `-1` sélectionne
le handler de repli. La cible est chargée indirectement juste avant le saut.
Le suivi des six appels directs montre que chacun fournit l’une de ces bases
constantes : `0x018d3df0`, `0x0190d83c`,
`0x0190d81c`, `0x0190d980`, `0x0190d9fc` et `0x0190db20`. Le relevé par
appelant et par clé est dans
`tools/ghidra/dispatch-evidence/1a9f532-call-contexts.tsv`; les 65 entrées
de handlers y pointent toutes vers des débuts d’instruction présents dans
l’image. Les destinations de ce site sont donc récupérées pour tous ses
appelants directs connus. Aucun plan `AttachJumpTable` unique n’est ajouté,
car le même site reçoit six bases différentes selon le chemin d’appel.

Le dispatch `0x1a58eee` est confirmé : le cas 31 de `0x1a58a00` atteint son
bloc et transporte la valeur `[P2]` dans `R5`; la relecture de `[P2]` à
`0x1a58ed6` est la valeur gardée `< 11` à `0x1a58eda`. Le plan exploratoire
auparavant rejeté est rétabli avec cette preuve de flot.

### Dispatch `0x1963598`

Dans `0x196322c`, le dispatch utilise une table à `0x18d28c0`. Le flot autour
du site contient un contrôle `uVar2 < 0x20`, ce qui borne l’index à 32 valeurs.
Le plan conserve les 32 indices; ils produisent neuf références de saut
uniques. Ghidra étend le corps de 1 282 à 1 298 octets et rend les branches
`0x19` et `0x1a` explicites dans le C. D’autres cas rejoignent des chemins
communs. Ce dispatch ne modifie pas les octets machine.

## Revue des avertissements de sauts indirects

Le script `tools/classify_ghidra_jump_warnings.py` rapproche les adresses
d’avertissement du C exporté avec le désassemblage Blackfin. Sur le dernier
export canonique, il retrouve 8 100 occurrences à 7 965 adresses distinctes.
Son heuristique locale classe 7 929 sites comme retours probables (chargement
de `[FP+4]` dans les 16 instructions précédentes et `UNLINK` dans les trois
dernières), 25 comme candidats d’indexation de table, deux comme proches d’un
`UNLINK` sans preuve complète et neuf comme autres sites à revoir. Ces
catégories restent des pistes, pas des preuves sémantiques; un candidat de
table peut déjà avoir ses références ou décrire un appel indirect.

La revue des nouveaux candidats a confirmé trois tables de dix mots dans
`0x195f308`, aux bases `0x18d22b0`, `0x18d22d8` et `0x18d2300`. Chacune est
indexée après décrémentation et garde `< 10`; les trois tables réutilisent
trois destinations. Ghidra avait déjà leurs références. Les plans sont
`dispatch-195f484.tsv`, `dispatch-195f5e0.tsv` et `dispatch-195f6c6.tsv`.
À `0x19a24b6`, `R6 < 9` garde les neuf mots de `0x18dc4d4`; à `0x19b6526`,
le sélecteur `[P5]` est gardé sous 4 pour la table `0x18dea44`. Leurs plans
confirment respectivement neuf et quatre destinations, déjà connues de Ghidra.

À `0x1a6f1ec`, le sélecteur diminué de `0x12` est gardé sous `0x1e`; le plan
confirme les 30 entrées de `0x18ff7f8`. À `0x1a50fc6`, la table de
`0x18fb2b0` contient 14 mots suivis d’ASCII, mais son index global
`0x1b4ee8c` vaut zéro dans l’image et sa seule écriture directe observée fixe
la valeur à 2. Le plan ne relie donc que les entrées 0 et 2. Ghidra ajoute
deux références et étend le corps de `0x1a50f8c` de 60 à 128 octets; le C
continue d’exprimer ce saut comme un appel via tableau de pointeurs et garde
son avertissement.

Le site `0x19dab18` est le nouveau cas validé dans cette passe et n’est pas
reconnu par l’analyse automatique actuelle, qui ne suit pas les deux lectures
du même champ mémoire. `0x1a71698` a sa garde à `0x1a7167c`, son index borné
à 0..5 et sa table de six mots à `0x18ffd04`. Le plan
`tools/ghidra/plans/dispatch-1a71698.tsv` confirme les destinations. Ghidra
avait déjà les six références calculées; le corps reste à 142 octets et le
nombre de fonctions à 4 788. L’avertissement persiste parce que la garde
précède l’entrée de fonction reconnue. La revue des neuf cas `other_review`
est documentée plus haut; Ghidra conserve ses avertissements même sur les
tables dont le sélecteur est maintenant documenté.

Commande utilisée avec les artefacts locaux :

```sh
python tools/classify_ghidra_jump_warnings.py \
  --export-dir /chemin/vers/export/functions \
  --disassembly /chemin/vers/official-flow-bcore.txt \
  --output /chemin/vers/warning-classification.json
```

## État des recherches publiques

Revue effectuée le 31 décembre 2026. Aucun dépôt public consulté ne démontre
une décompilation complète du code officiel R246, avec une reconstruction
complète ou une recompilation équivalente.

- [op1emu](https://github.com/op1emu/op1emu) exécute le firmware dans un
  émulateur Blackfin et documente des démarrages de R246. Cela valide une voie
  d’émulation, pas une traduction complète du binaire en source.
- [op1r](https://github.com/pcppcp/op1r) décrit une suite de patchs pour R246
  et du code communautaire ajouté en C; il ne présente pas une reconstruction
  complète du code officiel d’origine.
- [op1repacker](https://github.com/op1hacks/op1repacker) documente
  l’extraction, la modification et le repaquetage des fichiers du firmware,
  avec des modifications limitées aux changements prévus par cet outil.
- Dans un [post de démonstration WebAssembly](https://www.reddit.com/r/OP1users/comments/1x5elx1/still_in_progress_but_ive_gotten_the_op1_synth/),
  l’auteur parle d’abord de moteurs « décompilés », puis précise dans les
  commentaires qu’il s’agit d’équivalents reconstruits, sans traduction du
  code machine Blackfin, et que le projet reste en cours.

Ces travaux montrent que le firmware peut être exécuté, modifié et étudié, et
que certaines fonctions peuvent être réimplémentées. Ils ne changent pas le
statut de notre décompilation : elle reste une sortie Ghidra largement
automatisée, avec des cibles indirectes et des zones non définies. L’échec
isolé mentionné dans les anciens exports a été dépassé par l’export canonique
plus récent, qui décompile toutes les fonctions reconnues.

## Ce que les chiffres autorisent à conclure

Les 4 860 fonctions reconnues dans le projet de revue produisent toutes du C
après extension du délai Ghidra; cela ne démontre pas que toutes les fonctions du firmware ont été
trouvées ou que le C est fidèle dans chaque cas. Les 634 946 octets exécutables
non définis peuvent inclure du remplissage, des données ou des zones qui ne se
décodent pas comme du Blackfin. Un trou n’est donc pas automatiquement du code
manquant. Les 13 805 instructions définies hors des corps de fonctions
appellent aussi une revue ciblée.

Pour avancer, les preuves utiles sont des symboles ou objets compatibles,
des traces d’exécution locales et l’association entre appels indirects et
états observés. Le détail des implications pour l’émulation et la machine est
dans [DECOMPILATION-INSIGHTS-OP1.md](DECOMPILATION-INSIGHTS-OP1.md).

### Contrôle des sauts calculés dans le code hors fonction

Le balayage croisé de l’export final a relevé trois instructions `JUMP (P*)` dont les sites sont hors de toute fonction Ghidra : `0x1964718`, `0x198e1a0` et `0x1aa18ec`. Les bornes visibles dans le flot sont respectivement 5, 4 et 11 entrées. Le site `0x1964718` est déjà couvert par `dispatch-1964718.tsv`. Pour les deux autres, l’inspection directe des mots de table dans Ghidra confirme les quatre entrées à `0x198e1a0` (deux destinations distinctes) et les onze entrées à `0x1aa18ec` (trois destinations distinctes). Les références de flot existantes couvraient chaque destination unique; elles ne signalaient donc pas des entrées manquantes. Les valeurs par index, gardes et bases sont consignées dans `tools/ghidra/dispatch-evidence/orphan-computed-jumps.tsv`. Les cibles sont exécutables et décodées, mais ces îlots restent hors fonction faute de preuve d’un point d’entrée de fonction.

Les 13 805 instructions hors fonction forment 366 plages contiguës dans
l’export. Aucune ne contient un prologue `LINK`; 82 contiennent au moins un
`UNLINK` et 158 au moins un `RTS`. Les 543 références de contrôle vers ces
plages proviennent toutes d’instructions elles-mêmes hors fonction; aucune ne
vient du corps d’une fonction reconnue. Le relevé par plage est dans
`tools/ghidra/dispatch-evidence/orphan-range-census.tsv`. Ces mesures décrivent
la base Ghidra actuelle; elles ne prouvent pas l’inaccessibilité à l’exécution,
notamment pour les callbacks, tables indirectes et points d’entrée externes.

### Callbacks orphelins reconnus comme fonctions

La revue des références de données a confirmé 62 cibles de callback passées
aux initialiseurs de tableaux `0x1aa3862` et `0x1aa3748`, via 179 références
depuis 96 fonctions. Les wrappers appellent chaque cible pour chaque élément;
les corps ciblés sont terminés par `RTS` et n’empiètent sur aucune fonction
existante. Dix-sept entrées ont été déplacées de deux octets avant le `LINK`
quand la référence désignait le début réel du callback; une autre, `0x19d64e6`,
commence cinq instructions avant son ancien `LINK`. Cinq autres callbacks
revus sont utilisés par des parcours d’arbre ou retournés par des fabriques
de setters. Trois entrées Blackfin supplémentaires couvrent un vecteur
d’interruption (`0xffa00094`), un gestionnaire TWI (`0xffa035ac`) et un
callback d’initialisation d’objet (`0xffa0a9c4`). Les 72 seeds et les 18
rebasages sont listés dans `tools/ghidra/plans/`; les preuves complémentaires
sont dans `tools/ghidra/dispatch-evidence/additional-callback-targets.tsv`.
Les trois références de données restantes vers `0x18f812c`, `0xffa0367c` et
`0xffa0524c` restent ambiguës et ne sont pas promues en fonctions.

### Table d’octets décodée comme code

La fonction `0x1a8f7c0` utilise `0x190c3b0` comme base d’une table d’octets :
les indices viennent d’octets et couvrent 0 à 255. Ghidra avait décodé les
16 premiers octets en huit instructions Blackfin, alors que le reste de la
table n’était pas défini comme code. Le script
`tools/ghidra/ClassifyReviewedLookupData.java` remplace cette fausse
interprétation par un tableau de 256 octets nommé `lookup_190c3b0`. Dans la
copie de revue, le contrôle strict reste valide après cette correction. Le
plan et son fondement sont dans
`tools/ghidra/dispatch-evidence/reviewed-data-ranges.tsv`.
