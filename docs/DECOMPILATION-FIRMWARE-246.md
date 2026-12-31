# Décompilation du firmware officiel OP-1 2.46

## État reproduit

L’atelier local `/home/azoth/Work/op1-decompile-official` contient le pipeline d’extraction, le désassemblage Blackfin et le projet Ghidra `official-flow`. Les fichiers firmware, ELF et exports C restent dans cet atelier privé et ne sont pas suivis dans ce dépôt.

Le conteneur officiel 2.46 est vérifié par SHA-256 `c5315218f825f143b415ca554516541898abee843d3a236df0b54c04e1fb13a9`. L’image LDR déchiffrée employée pour l’analyse a pour empreinte `8adb56a8afa783a4d64b8fb3b3095e2bb6f61f9699e2719b55bcd4dd76450b7b`. Ces empreintes identifient les entrées de l’analyse, elles ne valident pas à elles seules la justesse du code reconstruit.

Le dernier export vérifié du projet Ghidra `official-flow` est conservé dans l’atelier privé, sous `/tmp/official-flow-canonical-final`. La validation structurelle réussit (`ok: true`) :

- 4 885 fonctions exportées en C, toutes décompilées sans échec ni exception ;
- 559 697 instructions définies, dont 546 601 dans les corps de fonctions ;
- 2 158 924 octets exécutables cartographiés : 1 651 768 octets définis en instructions et 507 156 encore indéfinis ;
- 4 001 fonctions avec avertissements, 3 832 avec table de saut non récupérée et 3 841 où un saut indirect est interprété comme appel ;
- aucune instruction dans une section de données, aucune instruction traversant une section et aucun désaccord de décodage dans les vérifications exécutées.

L’export C existe pour toutes les fonctions reconnues par Ghidra. Cela ne prouve ni que toutes les fonctions ont été trouvées, ni que le C est sémantiquement correct, ni que chacun des octets exécutables indéfinis est du code.

## Vérifications faites sur les lacunes

La récupération des tables a examiné 183 idiomes de saut indirect. 112 tables avaient une base et une borne validables, mais toutes leurs cibles étaient déjà dans du code reconnu. Les 57 cas sans borne explicite restent en revue et ne sont pas attachés automatiquement.

Le balayage des îlots, appels directs et prologues `LINK` a ajouté 97 fonctions candidates acceptées par Ghidra ; 6 autres adresses étaient déjà dans des corps existants et ont été écartées. Les corps issus de ces points d’entrée ont été bornés aux plages exécutables : 133 instructions hors plage ont été retirées et 6 corps ont été raccourcis. Après export, la validation confirme zéro instruction en données et zéro instruction traversant une section.

Ces ajouts couvrent 281 instructions définies supplémentaires par rapport à la passe précédente et réduisent les octets exécutables indéfinis à 507 156. Les plus grands trous comprennent encore des régions qui ne se décodent pas comme du Blackfin, des chaînes ou métadonnées interprétées comme données, et des suites de remplissage après des retours indirects. Un trou n’est donc pas automatiquement du code manquant.

La validation indépendante contre les adresses de fonctions du SDK Hundekraft a confirmé 200 candidats sur 200 au niveau statut/adresse. Elle ne constitue pas une comparaison des octets source ni une preuve de correction sémantique.

## Limites et prochaine étape utile

La décompilation automatique est terminée pour les 4 885 fonctions reconnues dans cette passe. La décompilation complète du firmware officiel n’est pas établie : 507 156 octets des plages exécutables restent indéfinis, et les avertissements sur les sauts indirects et tables persistent. Pour progresser, il faut une preuve pour les zones restantes : traces d’exécution, symboles, objets compatibles ou analyse manuelle des chemins d’appel. Forcer des fonctions sur la seule base d’un balayage linéaire risquerait d’ajouter des faux positifs, notamment dans les zones de données et de remplissage.

Les sorties détaillées de Ghidra, les plans de réparation et les scripts sont conservés dans l’atelier local. Les rapports de synthèse n’incluent pas les octets du firmware.

## Passe sur les tables et résultat courant

La récupération suit les bornes testées avant un branchement vers le bloc de dispatch. Elle valide 109 tables bornées. Les 109 tables ont reçu un remplacement de saut Ghidra explicite avec 941 destinations dédoublonnées table par table au total. Une table a également rattaché deux blocs de cible au corps d’une fonction.

L’export du projet canonique après les remplacements de tables et l’ajout des points d’entrée guidés passe la validation structurelle. Il contient 4 885 fonctions exportées en C, sans échec, 559 697 instructions définies et 546 601 dans les corps de fonction. Le volume C est de 16 931 145 octets. Les fonctions avec `switch` sont au nombre de 162 ; les avertissements restent nombreux (4 001), avec 3 832 tables non récupérées et 3 841 sauts indirects traités comme appels.

La mesure inverse compte 507 156 octets exécutables indéfinis et 13 096 instructions définies hors des corps de fonction. Elle confirme zéro instruction en données et zéro chevauchement de sections. Les vérifications sont structurelles et ne prouvent pas la justesse sémantique du C.

Les scripts `SeedFunctions.java` et `SanitizeSeededFunctions.java` documentent l’ajout et le bornage des fonctions guidées ; `reverse_link_candidates.py` recherche les candidats `LINK` avec prologue de pile dans les douze instructions suivantes et un épilogue `UNLINK`, `RTS` ou saut. `recover_jump_tables.py` inclut les comparaisons de bornes sur registres P. Les plans et exports détaillés restent dans l’atelier local. Ni le firmware ni les exports C ne sont ajoutés au dépôt.
