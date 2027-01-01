# Ce que la décompilation nous apprend sur l’OP-1

Cette note décrit des faits observés dans le firmware officiel 2.46 et les
relie aux pistes d’amélioration de notre émulation. Les adresses sont celles
de l’image chargée dans Ghidra. Les noms attribués par Ghidra sont descriptifs
et ne révèlent pas à eux seuls le nom ou le rôle d’origine.

## Dispatchs reconstruits

À `0x1a6c9dc`, une instruction saute via une table située à `0x18ff574`.
Les appels directs connus vers sa fonction donnent les indices 0 à 15; les
16 entrées ont 15 destinations distinctes (les indices 0 et 9 partagent une
cible). Le remplacement Ghidra ajoute 15 références calculées et étend le
corps de `0x1a6c9b4` de 56 à 198 octets. L’export présente maintenant ce
dispatch comme un `switch`. Le tableau peut représenter un choix d’opération,
mais sans symboles ni traces d’exécution on ne peut pas lui attribuer un nom
de contrôle concret.

À `0x197635e`, la table de `0x18d4980` a quatre entrées. Les quatre cibles
sont des blocs exécutables dans la fonction `0x197631c`; le mot après ces
entrées commence une chaîne `$document...`, ce qui étaye la borne à quatre.
Le corps passe de 68 à 126 octets et le C expose un `switch(param_2)` à quatre
cas. Les appels indirects internes aux blocs restent non résolus : retrouver
le dispatch externe ne reconstitue pas automatiquement les fonctions
appelées par chaque branche.

Dans `0x19daa70` et `0x19daf18`, deux autres tables de quatre entrées sont
bornées par les mêmes valeurs ensuite relues comme index. Les destinations
étaient déjà couvertes par Ghidra; les réparations rendent explicites les
contrôles et la structure `switch`.

Le helper `0x19d5c2c` charge un sélecteur via la table de 15 entrées à
`0x18e2170`. Ses trois appels directs connus passent `4`, `8` et `14`, donc
les branches prises sont les indices `3`, `7` et `13`. La reconstruction fait
entrer 678 octets de blocs dans le corps et révèle plusieurs mises à jour de
l’état partagé. Pour l’émulateur, ces trois commandes sont des cas concrets à
tester; le sens des autres valeurs ne se déduit pas de ces seuls appels.

Dans `0x1a6b988`, une seconde table de callbacks devient un `switch` à 16
entrées. Son unique appel direct vient de `0x1a6c9ec`, atteint par les indices
0 et 9 de la table externe. La reconstruction expose plusieurs callbacks et
mises à jour de champs d’état. Pour l’émulateur, vérifier ces deux chemins
connus aidera à relier la sélection de paramètres aux opérations exécutées.

Dans `0x19bddc0`, l’octet `[SP + 0x2c]` est borné `< 8` et réutilisé comme
index d’une table de huit entrées. Plusieurs entrées rejoignent les mêmes
blocs; le C montre la garde et la répartition des chemins.

La fonction `0x19cbe48` réutilise aussi l’index borné `< 5` pour une seconde
table à `0x18e1688`. J’ai limité la reconstruction à ses cinq entrées prouvées,
même si d’autres pointeurs suivent immédiatement en mémoire.

Dans `0x1978008`, le paramètre est borné sous `0x24`, puis son décalage de
`3` est borné à neuf valeurs avant le dispatch. Les neuf cas sont visibles,
mais leurs appels indirects internes restent une partie importante du flot à
reconstituer.

Dans `0x196691c`, la valeur du caractère moins `9` est bornée à cinq avant
l’indexation. Quatre des indices partagent une destination et le cinquième
prend l’autre chemin. Cela expose les cas de contrôle, sans suffire à nommer
la grammaire analysée par la fonction.

Le paramètre traité par `0x193cd64` passe par le test `< 0x2d`, puis la
branche de table utilise `paramètre - 0x10` après vérification `< 5`. Les cinq
indices ont quatre destinations; des appels indirects dans les blocs restent
à résoudre, donc le sens des commandes n’est pas encore établi.

Dans `0x191b560`, la commande de file est vérifiée `< 9`, sauvegardée puis
réutilisée pour la table de neuf entrées à `0x18c3ce8`. Les références et le
`switch` existaient déjà dans Ghidra; la réparation rend la garde explicite.
Les chaînes de diagnostic associent cette fonction à `dsp/audio_clipboard.cpp`
et exposent des invariants vérifiables : canal entre 0 et 3, longueur de copie
bornée et file correctement consommée. Pour l’émulateur, reproduire ces
invariants et tester chaque commande de la file est une amélioration plus
concrète que déduire le comportement depuis le nom d’une fonction.

Le site `0x19edbec` vérifie puis réutilise `[P1 + 0xe4c]` comme index, avec
quatre indices et trois cibles. Les indices 1 et 3 aboutissent au même chemin;
le C expose les cas 0 et 2 séparément.

Dans la même fonction, `0x19edcd2` réutilise le sélecteur borné `< 4` pour la
table `0x18e6030`, juste avant la table distincte `0x18e6040`. Les quatre
cibles sont reconnues; Ghidra ajoute quatre références et agrandit le corps
de 268 octets. Le C reconstruit un second `switch` à quatre cas dans cette
routine. Le scan antérieur manquait le lien entre le champ sauvegardé et son
rechargement dans `P0`.

À `0x19ab308`, le global `DAT_ff9076bc` est ramené dans l’intervalle 0 à 4,
puis contrôlé `< 5` avant le dispatch sur `0x18dd8cc`. Les cinq cibles sont
maintenant visibles en `switch`; quatre références ont été ajoutées et le
corps Ghidra a grandi de 130 octets. Les cas appellent des callbacks
différents; le nom du global ne suffit pas à définir le sens utilisateur de
chaque choix.

Deux tables supplémentaires dans `0x19ac4b4` et `0x19ac9b8` sont gardées par
`[P5] < 0x0b`, puis indexées depuis une relecture du même champ. Elles ont 11
cas chacune; la première partage une cible entre les indices 1 et 8. Ghidra
avait déjà respectivement dix et onze références distinctes : ces corrections
améliorent la structure du pseudo-code, pas la couverture machine.

À `0x1a944fa`, le champ `[P5 + 0x64]` est décrémenté puis gardé `< 5` avant
la table `0x190c6d0`. À `0x1a97348`, `[P0 + 0x64]` est gardé `< 6` puis relu
pour la table `0x190c9b8`. Les deux tables étaient déjà couvertes dans Ghidra;
les overrides rendent explicites les cas et les cibles partagées (indices 0
et 5 pour le second dispatch).

À `0x1a6d99c`, l’argument décrémenté est borné `< 7` avant la table
`0x18ff69c`. Les indices 0, 1, 3, 4, 5 et 6 partagent une cible; l’indice 2
prend l’autre chemin. Ghidra connaissait déjà ces deux destinations; le
switch à sept indices clarifie leur répartition.

À `0x1a6d490`, l’argument décrémenté est borné par `R2 = 0x0b` avant la table
`0x18ff5d8`. Ses 11 cas aboutissent à cinq destinations distinctes; les
chemins 1, 3, 5, 6, 7 et 9 partagent le bloc de sortie. La table contiguë à
`0x18ff604` est un dispatch séparé déjà confirmé à `0x1a6d476`.

Le dispatch `0x1963598` est borné par le contrôle `uVar2 < 0x20` placé dans
le même flot. Ses 32 indices dirigent vers neuf blocs uniques et le C révèle
des branches internes supplémentaires. Cela permet de suivre le contrôle sans
modifier les octets du firmware; les appels indirects dans les blocs restent
une limite distincte.

Le site `0x1a11224` vérifie `[P3 + 0x18] < 4` et recharge ce même champ
comme index; ses quatre branches sont maintenant visibles dans le C.

Deux bornes supplémentaires ont été confirmées : `0x1a0db1c` vérifie puis
réutilise `[P5 + 0x1c]` comme index, avec quatre cas; `0x197159c` vérifie
`[SP + 0x34] < 8` avant de réutiliser cette valeur pour une table de huit
indices et cinq blocs distincts.

Trois autres bornes ont été confirmées par le flot d’instructions :
`0x19cbf8e` utilise une valeur vérifiée `< 5` et relue comme index;
`0x19e007c` compare puis relit le même champ avec une borne de 5;
`0x19c8d74` vérifie `< 4` sur le champ rechargé pour l’index. Les plans
conservent leurs indices et leurs destinations; ces réparations font apparaître
les branches dans le C et rattachent des blocs au bon corps.

Un autre cas est un bloc partagé appelé neuf fois à `0x19b2604`, au milieu
du corps Ghidra de `0x19b25d8`. Les octets font une opération simple : lire le
mot global à `0x01baaf90`, l’écrire dans le pointeur reçu, puis retourner.
Le nom `shared_default_store` résume ce comportement observé; la signification
du global reste inconnue. La fonction est maintenant séparée sans changer les
octets du firmware, et ses neuf appels sont nommés dans le C.

Ces exemples montrent la structure obtenue : des fonctions Blackfin,
des blocs partagés, des sélecteurs en tables et des appels indirects. Ils ne
prouvent pas que le firmware entier est reconstruit. Voir le bilan chiffré
dans [DECOMPILATION-FIRMWARE-246.md](DECOMPILATION-FIRMWARE-246.md).

## Trier les avertissements de sauts indirects

Dans l’export global `final12` (4 905 succès, une fonction en échec), le script
`tools/classify_ghidra_jump_warnings.py` retrouve 8 115 occurrences à 8 018
adresses distinctes. Son tri structurel place 7 990 sites dans la catégorie
« retour probable » : `[FP + 4]` apparaît dans les 16 instructions précédentes
et `UNLINK` dans les trois dernières. Il signale 17 sites avec une séquence
d’indexation par table, deux sites proches d’un `UNLINK` sans la signature
complète et neuf autres sites à examiner. Ces nombres classent les sites, pas
les fonctions, et ne prouvent pas le rôle de chaque saut. Le script inclut les
fenêtres d’instructions dans son JSON pour permettre la revue manuelle.

Le site `0x19dab18` était absent du graphe de références Ghidra. Le champ
`uVar5` est contrôlé `< 4`, la même donnée devient l’index `uVar9`, et la
table `0x18e345c` contient quatre destinations. Le mot juste après est le
début d’une table distincte à `0x18e346c`. Après ajout des quatre références,
le corps de `0x19daa70` gagne 190 octets et le C montre un `switch` à quatre
cas. C’est une réparation de couverture, pas seulement une annotation.

À `0x1a1b618`, `R1` vaut 8 juste avant l’entrée Ghidra `0x1a1b5f2`, et le
contrôle `R0 < R1` précède la table `0x18f5910`. Ses huit destinations sont
des blocs de la même séquence de fonction. Chacune appelle un moteur d’effet,
puis restaure le cadre et retourne; la cible 0 appelle `0x197d880`, la cible
1 `0x19af25c`, puis les cibles 2 à 7 appellent `0x19e61bc`, `0x1a1c144`,
`0x1a32f94`, `0x19e784c`, `0x19a6200` et `0x194425c`. L’ajout de huit
références augmente le corps Ghidra de 150 octets (68 à 218) et expose les
huit branches sous forme de `switch`. Les avertissements de sauts indirects
qui subsistent à l’intérieur des branches sont les retours de fonction après
`UNLINK`, ce qui illustre pourquoi il faut classer les warnings par site.

À `0x1a0de3c`, `R3 - 1` indexe huit mots de table à `0x18f2ff0`; les données
suivantes commencent la chaîne `..\\src`. Les deux appels directs trouvés
passent les valeurs 4 et 1, qui sélectionnent les indices 3 et 0. Le plan
ajoute cinq références et étend le corps de 114 à 214 octets. L’avertissement
Ghidra « trop de branches » persiste et le C traite encore le saut comme un
appel indirect, mais les handlers sont maintenant inclus dans le corps.
Preuves : `tools/ghidra/plans/dispatch-1a0de3c.tsv` et
`tools/ghidra/dispatch-evidence/1a0de3c-call-contexts.tsv`.

La revue des neuf sites classés `other_review` dans l’export canonique a
confirmé trois tables, quatre retours synthétiques et deux transferts
dynamiques. Les plans `0x1977482` et `0x1a50608` ajoutent chacun quatre
références : leurs corps passent respectivement de 84 à 682 octets et de 78
à 646 octets, sans fonction nouvelle. Les avertissements Ghidra persistent.
La table `0x1977482` a quatre entrées avant les données texte; le sélecteur
global `0x1aab9f4` vaut initialement 0 et les écritures trouvées valent 0, 1
ou 2. Pour `0x1a50608`, le global `0x1b4ee88` vaut initialement 0 et son
seul stockage direct repéré écrit 0; l’index observé y reste donc 0 dans
l’image analysée. Les relevés d’état sont dans
`tools/ghidra/dispatch-evidence/1977482-selector-writes.tsv` et
`tools/ghidra/dispatch-evidence/1a50608-selector-state.tsv`.

Les sites `0x1aa4980`, `0x1aa49b2` et `0x1aa49c8` sautent vers `P2` après que
`P2` a reçu `RETS`; `0x1aa4b7e` fait de même avec `P0`. Ce sont des retours
de fonctions écrits comme sauts indirects. `0xffa09eca` est un transfert
trampoline vers `P3`, initialisé depuis `R2`; `0xffa0a23c` appelle le pointeur
global `0xff802f3c`. Le relevé est dans
`tools/ghidra/dispatch-evidence/indirect-jump-review.tsv`.

Dans la branche 3 de `0x19df22c`, le résultat d’un helper est vérifié `< 4`
avant le saut de `0x19df548`. La base `0x18e40d0`, chargée plus tôt dans la
fonction, contient quatre destinations de code (`0x19df54a`, `0x19df56c`,
`0x19df574`, `0x19df57c`); le mot suivant est le texte ASCII `what`. L’override
ajoute quatre références et étend le corps de 888 à 908 octets. Le C indique
un `switch` sur les adresses de destination de la table, puis un autre sur
l’indice, qui expose les quatre chemins. Cela documente la structure de
contrôle sans attribuer de signification métier aux indices.

Dans `0x19df128`, le résultat calculé à `0x19df138` est borné `< 4` avant le
dispatch de `0x19df1a0`. La base `0x18e4090` contient quatre destinations,
immédiatement suivies de la table distincte `0x18e40a0`. L’ajout des quatre
références rend les cas visibles dans le C; trois destinations sont hors du
corps Ghidra initial, si bien que son extension reste de deux octets. Les
indices 1 à 3 enchaînent des blocs d’initialisation, tandis que l’indice 0
rejoint directement le contrôle commun. Cette structure est observable, mais
ne suffit pas à nommer la signification métier des choix.

Trois dispatchs voisins réutilisent le sélecteur global `0x1aad5f0` à
`0x19da38c`, `0x19da4fe` et `0x19da5d8`. Sa valeur initiale ELF est zéro;
les quatre écritures directes trouvées dans `0x19db7c4` fixent les valeurs
0, 1, 2 et 3. Chaque table contient exactement quatre entrées, aux bases
`0x18e337c`, `0x18e338c` et `0x18e339c`. Le C reconstruit les trois switches;
les plans et les adresses de cibles sont détaillés dans le rapport principal.

Dans `0x19bcc3a`, `0x1a25296` et `0x1a5e018`, des sélecteurs soustraits de
`0x6e` ou `1` sont gardés avant des tables de huit, quatre et quatre entrées.
`0x19da108` utilise une valeur rechargée sur la pile, bornée `< 4`, et
`0x19df548` réutilise la base `0x18e40d0` dans un second switch gardé `< 4`.
`0x1a4c170` traite les 17 indices permis par `(caractère - 0x20) < 0x11`.
Dans ces six cas, Ghidra connaissait déjà les cibles uniques; les tables
reconstruites rendent leurs limites et leurs branches explicites.

Dans `0x1a11b48`, deux autres tables imbriquées sont gardées par
`(octet - 6) < 4`. Leurs bases `0x18f40b8` et `0x18f40a8` sont conservées
sur la pile avant les sauts `0x1a129f4` et `0x1a12a1a`. Chaque table contient
quatre entrées; elles partagent une frontière adjacente nette et ont chacune
quatre références déjà reconnues par Ghidra. Les switches sont maintenant
explicites dans le C, sans gain de couverture machine.

Dans `0x196d1be`, deux tables adjacentes de 10 et 18 entrées sont indexées
par `R3 - 0x64` et `R3 - 0x48`, avec les bornes correspondantes `< 10` et
`< 18`. Dans `0x1996530`, une table de six entrées à `0x18da260` est gardée
par `R6 < 6`. Ghidra avait déjà les destinations uniques de ces tables; les
overrides rendent les switches explicites et confirment les frontières.

Autre cas vérifié : à `0x1a71698`, la garde `R0 < 6` est à `0x1a7167c`, juste
avant l’entrée de fonction `0x1a7167e` reconnue par Ghidra. Elle borne l’index
de la table à `0x18ffd04` aux valeurs 0 à 5. Le plan
`tools/ghidra/plans/dispatch-1a71698.tsv` consigne les six handlers. Ghidra
avait déjà leurs six références; le corps reste à 142 octets. Son warning
vient de la séparation entre la garde et l’entrée de fonction, pas de cibles
manquantes.

Le dernier scan local, relancé après les overrides documentés ici, compte 184
sites candidats : 118 ont déjà base, borne et destinations couvertes; 50
restent sans borne automatique; 13 n’ont pas de base inférée et un autre
(`0x1a4c170`) contient un changement de flot entre les calculs de base et le
saut. Ces quatorze cas sont résolus par treize plans et une analyse de contexte
d’appel. Les deux alertes de destinations invalides sont des surlectures
confirmées, détaillées dans le rapport principal. Trente-deux dispatchs restent hors de la validation
automatique : `0x19dab18`, `0x1a1b618`, `0x19df548`, `0x19df1a0`, `0x19edcd2`,
`0x19ab308`, `0x19ac774`, `0x19acbd8`, `0x1a944fa`, `0x1a97348`,
`0x1a6d99c`, `0x1a6d490`, `0x19893b8`, `0x19d98de`, `0x1a51144`, `0x1a58ed4`, `0x1964718`, `0x19c8daa`, `0x19c5e78`, `0x1a41ada`, `0x1a58eee`, `0x19da38c`, `0x19da4fe`, `0x19da5d8`, `0xffa039f6`, `0x1a6b470`, `0x19e3232`, `0x1a4c2e8`, `0x1977fb0`, `0x1a94a1e`, `0x19bfa6c` et `0x1a98822`. Ces cas demandent un suivi manuel
des registres, des champs rechargés, des indices décrémentés ou des entrées
Ghidra qui commencent après la garde. Le scanner ne suit pas encore ces
liaisons inter-instructions; les trois dispatchs `0x19da…` sont validés
manuellement grâce au sélecteur global partagé borné à 0..3.
Treize des 14 bases statiquement non résolues ont maintenant un plan : deux
dans `0x1a11b48`, deux dans `0x196d1be`, deux dans `0x1996530`, puis une dans
chacun de `0x19bcb98`, `0x19d9ff4`, `0x19df22c`, `0x1a25240`, `0x1a5dedc` et
`0x1a4c0f0`. Le dernier site, `0x196d666`, est résolu avec la table de 18
entrées à `0x18d39b0`, l’index caractère moins 72 et la borne `< 18`. Aucune
destination des 14 sites ne reste sans résolution documentée.
Le site `0x1a9f532` est résolu par contexte d’appel : ses six appelants
fournissent des bases constantes et ses 65 entrées de handlers pointent vers
des débuts d’instruction. Le détail est dans
`tools/ghidra/dispatch-evidence/1a9f532-call-contexts.tsv`.


À `0x19893b8`, le champ `[P1 + 0x24]` est comparé à 4 puis relu pour
indexer quatre chemins. Le pseudo-code expose désormais ce `switch`; les
quatre références étaient déjà présentes, donc le gain est structurel et
facilite la revue des branches sans ajouter de couverture machine.

À `0x19d98de`, `R1 - 6` est comparé à 15 avant une table de 15 entrées.
Les six cibles uniques se répartissent en quatre chemins individuels, puis
deux groupes de six et cinq indices. La reconstruction rend cette répartition
visible dans le C; Ghidra connaissait déjà les six destinations.

À `0x1a51144`, `R7 - 2` est borné sous 10 et sélectionne huit chemins
distincts. Les indices 1 à 3 partagent une destination; l’override rend les
dix cas visibles dans le C sans ajouter de références machine.

À `0x1a58ed4`, le même champ `[P2]` fournit l’index et la valeur gardée
sous 11. La table de onze entrées a dix destinations, avec les indices 0 et
10 réunis. Le switch est visible dans le C; Ghidra connaissait déjà ces
destinations.

À `0x1964718`, l’index décrémenté est borné sous 5 et sélectionne cinq
chemins. À `0x19c8daa`, le champ `[P5 + 0x28]` est vérifié puis relu pour
quatre cas; les deux premiers partagent une destination. À `0xffa039f6`,
`R2 - 0x10` est borné sous 4, avec les indices 0 et 2 réunis. Ces trois
réparations rendent les cas lisibles en C sans ajouter de références machine.

À `0x1a6b470`, le sélecteur est le mot `[P5 + 0x10]` masqué par 3; la
borne de quatre cas est intrinsèque à cette opération. Les quatre cibles sont
déjà référencées dans Ghidra, et l’override rend le dispatch explicite dans
le C.

À `0x19e3232`, la valeur de `[P5]` est masquée par `0x0f` avant l’indexation.
Cela prouve 16 cas, même si cinq mots de code suivent dans l’ELF. Le plan ne
les rattache pas au dispatch; dix destinations sont visibles dans le C.

À `0x1a4c2e8`, l’index `R5 - 0x6f` est borné sous 10. Les dix cas se
répartissent entre trois blocs et le pseudo-code rend leurs répétitions
visibles. Les mots ASCII qui suivent ne sont pas inclus dans le plan.

À `0x1977fb0`, le global qui sert d’index est initialisé à zéro et ses
écritures observées le placent à 1, 2 ou 3. Les quatre destinations de la
table sont donc accessibles et Ghidra peut maintenant étendre le corps de la
fonction pour montrer le dispatch.

À `0x1a94a1e`, la table compte six entrées et les seuls appels directs
observés fournissent les indices 1 et 3. Le pseudo-code expose les six cas,
avec les indices 0 et 5 partageant une destination; l’expansion du corps
réintègre aussi les blocs qui étaient hors de sa fonction initiale.

À `0x19bfa6c`, l’ELF montre huit entrées de table, suivies d’ASCII. Les 49
appels directs observés fournissent les indices 0, 1, 6 et 7; cela indique les
chemins exercés par ces appels, sans établir de garde générale pour les autres
valeurs de paramètre.

À `0x1a98822`, le même champ `[P0 + 0x64]` est gardé sous 6 puis relu
pour la table. Les six destinations sont attachées; Ghidra conserve toutefois
la structure en labels et `goto`, sans switch lisible.

À `0x19c5e78`, cinq appels directs fournissent les sélecteurs 1, 2 ou 3. La
table contient quatre pointeurs consécutifs avant une chaîne ASCII; Ghidra
attache ses quatre entrées et le C expose maintenant les cas 1 à 3.

À `0x1a41ada`, le type est diminué de 6 puis gardé sous 4 avant de servir
directement d’index. Les quatre entrées se réduisent à trois blocs distincts;
Ghidra les connaissait déjà et l’override rend le `switch` visible.

À `0x1a58eee`, le cas 31 du dispatch précédent rejoint le second saut. Le
champ `[P2]` est chargé dans `R5` avant le premier saut, puis relu dans `P1`
et gardé sous 11 avant l’indexation. La table a onze entrées et dix cibles;
l’override rend le switch imbriqué visible.

La revue des deux alertes de cibles invalides du scanner a confirmé des
surlectures de table, pas des destinations corrompues. À `0x19b67a6`, le
sélecteur diminué est borné sous 8; les huit entrées de `0x18dea54` restent
dans la fonction source. À `0x19c3650`, la soustraction de 6 suivie d’une
borne `< 6` limite la table de `0x18e0d3c` à six destinations; les mots
suivants sont de l’ASCII. Les plans sont
`tools/ghidra/plans/dispatch-19b67a6.tsv` et
`tools/ghidra/plans/dispatch-19c3650.tsv`.

## Comment cela peut améliorer la machine

La décompilation seule ne rend pas l’OP-1 physique plus rapide et ne prouve
pas qu’une modification du firmware serait sûre. Le gain immédiat est de
rendre l’émulation plus fidèle et plus facile à diagnostiquer. Notre état
mesuré d’émulation — démarrage, affichage, touches et audio — est consigné
dans [EMULATION-OP1EMU.md](EMULATION-OP1EMU.md); les prochaines étapes doivent
étendre et fiabiliser ces preuves.

1. **Relier les branches aux comportements observés.** Capturer dans op1emu
   des traces courtes, horodatées et reproductibles autour d’une touche, d’un
   encodeur, d’un changement d’écran et d’une note. Associer PC, registres,
   appels indirects, accès MMIO et interruption. Cela permettra de nommer
   les dispatchs par preuve et d’identifier la branche réellement prise.
2. **Comparer des scénarios, pas seulement des images.** Pour chaque geste,
   comparer l’état avant/après, l’IRQ acquittée, les écritures d’écran et le
   flux SPORT. Répéter pression puis relâchement, ainsi que deux gestes
   successifs. Les critères existants sont dans
   [EMULATION_STATUS.md](EMULATION_STATUS.md) et
   [AUDIT-EMULATION-BF524-2026-12-30.md](AUDIT-EMULATION-BF524-2026-12-30.md).
3. **Réduire les écarts aux périphériques.** Prioriser MCP23017 et cascade
   d’IRQ, puis les zones MMIO réellement rencontrées dans les traces : timers,
   DMA, SPORT/codec, PPI et USB. Modéliser leurs effets et délais constatés;
   ne pas inventer des registres « prêts » pour faire avancer le boot.
4. **Renforcer la couverture fonctionnelle.** Constituer une matrice de
   scénarios par synthé, séquenceur, sampler, effets, sauvegarde et USB;
   noter les actions réussies, les blocages et le coût en frames/temps. Une
   amélioration visible de la machine sera alors mesurable : moins de gestes
   perdus, audio stable, démarrage répétable et transitions d’écran correctes.

La priorité est la validation différentielle de l’émulateur existant, pas
l’édition de code machine sur la base de noms supposés. Une optimisation ou
un correctif du firmware ne devient candidat qu’après avoir associé une
fonction décompilée à une trace concrète et reproduit le défaut dans un
scénario contrôlé.

## Rejouer les réparations Ghidra

Les plans des deux tableaux gardent un rang pour chaque indice, y compris
quand deux indices partagent une destination. `OverrideJumpTable.java` vérifie
les indices contigus, ajoute les références de saut calculé et peut demander
à Ghidra de rattacher les blocs au corps (`fixup-body`). Le plan du bloc
partagé vérifie le conteneur, la taille et les neuf appels attendus avant de
créer le symbole. Ces scripts opèrent sur le projet Ghidra local; aucun
firmware ni export C n’est inclus dans Git.
