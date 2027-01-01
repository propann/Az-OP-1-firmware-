# Plans de tables de saut Ghidra

Chaque fichier `dispatch-<site>.tsv` décrit une table Blackfin validée au site
de saut indiqué par son nom. Les colonnes sont `site`, `source`, `table_base`,
`index` et `target`; les adresses sont hexadécimales sans préfixe `0x`, et les
indices doivent commencer à zéro et rester contigus. Les indices en double
sont conservés quand plusieurs cas partagent une destination.

Ces plans enregistrent uniquement les références de saut calculé à ajouter.
Ils ne contiennent ni ELF ni export C. Le firmware et les rapports Ghidra
restent dans l’atelier local décrit dans
[`docs/DECOMPILATION-FIRMWARE-246.md`](../../../docs/DECOMPILATION-FIRMWARE-246.md).

Avant d’appliquer un plan, vérifier séparément la garde qui borne l’index, la
base utilisée au site et chaque cible dans le désassemblage. Une suite de mots
qui ressemblent à des pointeurs ne suffit pas à fixer la taille d’une table.
Le script `../OverrideJumpTable.java` vérifie le site, les indices consécutifs
et les cibles exécutables. L’option `fixup-body` étend aussi le corps de la
fonction source aux blocs atteints par la table.

`shared-default-store.tsv` décrit un bloc de code partagé et n’est pas un plan
de table de saut.
