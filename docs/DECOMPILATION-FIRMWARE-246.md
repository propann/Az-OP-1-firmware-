# Décompilation du firmware officiel OP-1 2.46

## État reproduit

L’atelier local `/home/azoth/Work/op1-decompile-official` contient le pipeline d’extraction, le désassemblage Blackfin et le projet Ghidra `official-flow`. Les fichiers firmware, ELF et exports C restent dans cet atelier privé et ne sont pas suivis dans ce dépôt.

Le conteneur officiel 2.46 est vérifié par SHA-256 `c5315218f825f143b415ca554516541898abee843d3a236df0b54c04e1fb13a9`. L’image LDR déchiffrée employée pour l’analyse a pour empreinte `8adb56a8afa783a4d64b8fb3b3095e2bb6f61f9699e2719b55bcd4dd76450b7b`. Ces empreintes identifient les entrées de l’analyse, elles ne valident pas à elles seules la justesse du code reconstruit.

Le dernier rapport local est `notes/official-flow-final-verification.json` dans cet atelier. Il donne l’état `ok_with_limits` :

- 4 788 fonctions trouvées et exportées en C, sans échec ni exception de décompilation ;
- 520 251 instructions définies par Ghidra, dont 505 370 dans les corps de fonctions ;
- 2 158 924 octets exécutables cartographiés, dont 1 523 994 définis comme instructions et 634 930 encore indéfinis ;
- 3 932 fonctions avec avertissements, dont 3 777 avec table de saut non récupérée et 3 786 où un saut indirect est interprété comme appel.

L’export C existe donc pour toutes les fonctions reconnues. Cela ne signifie ni que toutes les fonctions sont correctement reconstruites, ni que les octets exécutables non définis sont tous du code.

## Vérifications faites sur les lacunes

La récupération des tables a examiné 183 idiomes de saut indirect. 112 tables avaient une base et une borne validables, mais toutes leurs cibles étaient déjà dans du code reconnu. Les 57 cas sans borne explicite restent en revue et ne sont pas attachés automatiquement.

Le balayage inverse des appels et des îlots n’a fourni aucun nouveau point d’entrée vérifiable. Les plus grands trous comprennent des régions qui ne se décodent pas comme du Blackfin, des chaînes ou métadonnées interprétées comme données, et des suites de remplissage après des retours indirects. Le trou de 49 442 octets de `.code.457` est réparti en 1 161 plages ; une partie notable correspond à des NOP après des sauts indirects. La taille d’un trou ne permet donc pas de conclure qu’il s’agit de code manquant.

La validation indépendante contre les adresses de fonctions du SDK Hundekraft a confirmé 200 candidats sur 200 au niveau statut/adresse. Elle ne constitue pas une comparaison des octets source ni une preuve de correction sémantique.

## Limites et prochaine étape utile

La décompilation automatique est terminée pour les 4 788 fonctions reconnues. La récupération complète du code n’est pas démontrée. Pour aller plus loin, il faut une preuve externe pour les zones indéfinies ou les sauts indirects : traces d’exécution, symboles, objets compatibles, ou analyse manuelle des chemins d’appel. Forcer des fonctions sur la seule base d’un balayage linéaire ajouterait des faux positifs, notamment dans les zones de données et de remplissage.

Les sorties détaillées de Ghidra, les plans de réparation et les scripts sont conservés dans l’atelier local. Les rapports de synthèse n’incluent pas les octets du firmware.

## Passe supplémentaire sur les tables

Une passe plus récente de `tools/recover_jump_tables.py` suit aussi les bornes testées avant un branchement vers le bloc de dispatch. Elle valide 109 tables bornées : 108 n’ajoutent que des cibles déjà couvertes, et une table ajoute deux blocs de cible au corps d’une fonction. L’export complet sur le projet d’essai donne toujours 4 788 décompilations réussies, avec 27 instructions supplémentaires et 72 octets d’instructions supplémentaires dans les corps de fonction. Les compteurs globaux d’avertissements restent inchangés.

Cette amélioration est enregistrée dans le projet d’essai local `official-flow-jump-review`. Elle n’est pas encore promue dans le projet de référence, car elle augmente la couverture sans améliorer le C décompilé ni réduire les avertissements. Le script partagé dans `tools/` permet de reproduire la détection avec les entrées locales du pipeline.
