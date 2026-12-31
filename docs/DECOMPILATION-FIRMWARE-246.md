# Décompilation du firmware officiel OP-1 2.46

## État de la passe

Le projet Ghidra `official-flow` et ses entrées restent dans l’atelier local
`/home/azoth/Work/op1-decompile-official`. Le dépôt conserve les scripts et
plans de réparation; il ne contient ni firmware, ni ELF, ni exports C.

Le conteneur 2.46 utilisé est identifié par SHA-256
`c5315218f825f143b415ca554516541898abee843d3a236df0b54c04e1fb13a9`.
L’image LDR déchiffrée employée pour l’analyse a pour empreinte
`8adb56a8afa783a4d64b8fb3b3095e2bb6f61f9699e2719b55bcd4dd76450b7b`.
Ces empreintes identifient les entrées; elles ne prouvent pas la justesse
sémantique de la sortie.

Après ajout des points d’entrée guidés, des 109 remplacements de tables
validées, et des vingt dispatchs manuels documentés ci-dessous, l’export Ghidra
à 60 secondes par fonction a réussi pour les 4 886 fonctions. Il contient
16 939 725 octets de C et 559 697 instructions définies, dont 547 188 dans
les corps. La validation structurelle confirme zéro instruction en section
de données, zéro chevauchement et zéro instruction hors plage exécutable.
Les fonctions avec avertissements sont 4 001; 3 832 ont encore une table de
saut non récupérée et, pour 3 841, un saut indirect est traité comme appel.

Depuis cet export validé, deux dispatchs ont été reconstruits dans le projet
Ghidra canonique et leurs fonctions décompilées seules. Le dernier export
global, antérieur à ces deux changements, comptait 4 906 fonctions; 4 905 ont
abouti et une fonction distincte (`0x1a0da44`) a échoué après la mort du
processus décompilateur. Les chiffres d’export complet ci-dessus restent ceux
de la dernière passe globalement validée.

L’espace exécutable cartographié mesure 2 158 924 octets, dont 1 651 768
définis en instructions et 507 156 indéfinis. Il reste 12 528 instructions
définies hors des corps de fonction. L’export à 10 secondes avait échoué sur
trois grandes fonctions; chacune a réussi à 60 secondes, sans échec ni
exception dans l’export final. Les avertissements de décompilation restent
nombreux.

## Tables vérifiées

Le balayage a examiné 183 idiomes de saut indirect. Pour 119, base et bornes
sont valides, mais les destinations étaient déjà couvertes. 49 cas ont été
signalés sans borne automatique. Dix-huit, `0x1963598`, `0x19cbf8e`,
`0x19e007c`, `0x19c8d74`,
`0x1a0db1c`, `0x197159c`, `0x1a11224`, `0x19edbec`, `0x193ce54`, `0x1966c38`, `0x1978132`,
`0x191b606`, `0x19cc0c6`, `0x19bde3e`, `0x19dac0c`, `0x19db018`,
`0x19d5c6c` et `0x1a6b9b0` sont justifiés par le flot ou les appels connus et
documentés ci-dessous. Les autres restent à revue :
14 ont une base non résolue et un cas a des destinations invalides ou
conflictuelles. Aucun de ces cas n’est attaché automatiquement
sur la seule base d’une séquence de pointeurs. Les 109 plans historiques
rejoués dans le projet couvrent les tables bornées qui avaient déjà été validées
avant les réparations manuelles documentées ici.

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

### Dispatch `0x1963598`

Dans `0x196322c`, le dispatch utilise une table à `0x18d28c0`. Le flot autour
du site contient un contrôle `uVar2 < 0x20`, ce qui borne l’index à 32 valeurs.
Le plan conserve les 32 indices; ils produisent neuf références de saut
uniques. Ghidra étend le corps de 1 282 à 1 298 octets et rend les branches
`0x19` et `0x1a` explicites dans le C. D’autres cas rejoignent des chemins
communs. Ce dispatch ne modifie pas les octets machine.

## Ce que les chiffres autorisent à conclure

Les 4 886 fonctions peuvent être produites en C après extension du délai
Ghidra; cela ne démontre pas que toutes les fonctions du firmware ont été
trouvées ou que le C est fidèle dans chaque cas. Les 507 156 octets
exécutables non définis peuvent inclure du remplissage, des données ou des
zones qui ne se décodent pas comme du Blackfin. Un trou n’est donc pas
automatiquement du code manquant. Les 12 528 instructions définies hors des
corps de fonctions appellent aussi une revue ciblée.

Pour avancer, les preuves utiles sont des symboles ou objets compatibles,
des traces d’exécution locales et l’association entre appels indirects et
états observés. Le détail des implications pour l’émulation et la machine est
dans [DECOMPILATION-INSIGHTS-OP1.md](DECOMPILATION-INSIGHTS-OP1.md).
