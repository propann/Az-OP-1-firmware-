# Éditeur hexadécimal local — lot 01

## Ce qui fonctionne

Dans l'interface : **Atelier & Mods → Cockpit firmware → Ouvrir l’éditeur hex** (ou Fondations & Rack Logiciel).
Le composant ouvre un fichier local non vide jusqu'à 32 Mio, ou crée une fixture
synthétique de 270 octets. L'original est copié en mémoire et ne change jamais.
La page affiche 256 octets (16 par ligne), leur texte ASCII et les offsets en
hexadécimal. Cliquez sur un octet ou saisissez son offset puis **Lire / aller**.
Saisissez exactement deux caractères hexadécimaux, puis **Appliquer à la copie**.
Les octets changés apparaissent dans le diff, triés par offset, avec avant/après.

- Annulation dans l'ordre inverse (historique borné à 4 096 opérations).
- Réinitialisation à la copie originale.
- Export d'une copie modifiée explicitement nommée `*-experimental.bin`, jamais
  d'extension de mise à jour OP-1.
- Le passage entre les sous-vues et onglets d’Atelier & Mods conserve la copie en
  mémoire. Quitter Atelier & Mods, recharger ou fermer l'interface efface
  cette session ; exporter d'abord si nécessaire.
- Aucune requête, écriture sur la machine musicale, persistance du binaire,
  décompression, correction automatique de CRC ou de signature dans cet éditeur.
  Une modification peut casser le format ou n'avoir aucun sens pour le DSP.

## Distinction des démonstrations

Les catalogues, arbres et journaux fictifs conservés dans le cockpit sont
indiqués comme exemples : ils ne produisent pas de firmware. Les exports
historiquement nommés `.op1` ont désormais une extension texte ou JSON de
démonstration. La procédure de flash physique n'est pas exposée par le
pipeline. Aucun résultat de test simulé n'est une preuve de compatibilité.
Pour une vraie extraction, employer séparément le CLI existant
`tools/op1lab.py inspect|unpack|repack|compare` sur des copies locales.

## Recette reproductible

1. Charger la fixture synthétique. Le premier octet est 00 ; l'offset 0100
   existe sur une seconde page.
2. Choisir l'offset 0, entrer AA, appliquer à la copie. Le diff indique 00 → AA.
3. Exporter : un fichier de 270 octets `fixture-synthetique-experimental.bin`,
   octet 0 = AA et tous les autres identiques à la fixture.
4. Annuler : retour à 00, diff vide. Refaire une modification puis réinitialiser.
5. Ouvrir un fichier artificiel local via le sélecteur. Vérifier ses vrais
   octets et l'impossibilité d'appliquer un offset hors plage.
6. Lancer `make test` et `make build`. Les tests de BinaryStudy n'utilisent
   aucun fichier propriétaire. Aucune preuve de boot matériel ni de validité
   d'un firmware réel n'est déduite des résultats.

## Suite

Relier de façon explicite l’analyse et l’extraction hors navigateur au CLI
réel ; corriger les cas LDR FINAL avec charge utile et FILL 32 bits ; définir
un protocole entre l'interface et un moteur d'émulation validé. La copie
d'édition reste séparée de toute installation.

Le test de fixture LDR sur le main a échoué avant modification (2 octets
attendus, 14 produits). Le commit historique ded2109d a volontairement
agrandi la fixture ; le test vérifie désormais les 14 octets attendus en
memoire, sans modifier le parseur ni prétendre corriger FINAL/FILL.
