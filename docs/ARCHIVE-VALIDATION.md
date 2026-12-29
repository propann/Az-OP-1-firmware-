# Validation des conteneurs OP-1

`op1lab inspect` vérifie le CRC32 avant toute décompression et produit le rapport v1 :
SHA-256, CRC stocké/calculé, propriétés LZMA, taille TAR, nombre de membres,
liste, validité structurelle et erreurs. Limites du laboratoire : 64 Mio en
entrée, 64 Mio de dictionnaire, 128 Mio de mémoire LZMA, 128 Mio décompressés
et 10 000 membres. Les flux tronqués ou comportant des octets après la fin
sont refusés. Tout le TAR est validé même sans liste demandée : types
ordinaires et répertoires seulement, chemins relatifs sûrs, pas de liens,
fichiers spéciaux, doublons, collisions Unicode/casse ou fichier/répertoire,
ni nom réservé du manifeste. Deux blocs nuls de fin et remplissage nul exigés.
Une archive réelle inhabituelle pourra être refusée : aucune qualification
de firmware R246 propriétaire n'a été effectuée.

`unpack` exige une destination nouvelle, dans un répertoire parent local
contrôlé par l'opérateur. Aucun dossier de sortie visible avant validation et
extraction en staging privé ; suppression du staging en cas d'erreur.
Le contrôle d'existence avant renommage ne prétend pas résoudre une course
avec un processus concurrent hostile sur le même parent POSIX ; ne pas
extraire dans un espace partagé modifiable par un tiers. Un échec ne doit pas
être assimilé à une extraction complète. Les modes source sont reportés,
les fichiers extraits ne sont pas rendus exécutables.

`repack` est une reconstruction d'étude validée par le même parseur, sans
garantie de signature, démarrage ou flash. Aucun firmware, OTP, NAND ou clé
n'est requis par les tests. `make test-tools` : fixtures entièrement
artificielles, CRC avant décompression, chemins, liens, collisions, limites,
terminaison, absence de sortie partielle, round-trip et vrai CLI JSON.
