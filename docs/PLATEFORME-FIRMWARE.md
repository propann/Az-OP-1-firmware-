# Atelier intégré OP-1 OG / R246

## Point d'entrée

Dans Atelier & Mods, le nouveau **Cockpit firmware** présente six sections
et les statuts vérifiables des outils. Le bouton éditeur ouvre le vrai
inspecteur hex ; son état reste en mémoire pendant les changements d'onglet
du cockpit. Fermer Atelier & Mods ou recharger détruit les sessions ; rien
n'est stocké sur le serveur. Le rapport JSON op1lab reste local et peut être
fermé explicitement. Les liens vers les anciens ateliers sont étiquetés comme
démonstrations quand nécessaire.

```text
source personnelle (.op1) ── CLI op1lab inspect ── rapport.json ── cockpit
                         └── CLI unpack ─── dossier d'étude ─────┐
copie locale ────────────────── éditeur hex ── export .bin      │
                        opérations futures SQLite/SVG/LDR ──────┤
SDK compatible + code original ── plugin indépendant ───────────┤
                                      diff/contrôle/repack étude ┘
```

Le navigateur n'exécute pas Python et ne possède pas le dossier extrait.
L'import du rapport ne revérifie pas son SHA contre la source. Il valide
le schéma 1, les types, les tailles, les déclarations de CRC et les
incohérences évidentes, borne le fichier à 8 Mio, l'inventaire à 10 000
membres et affiche les chemins comme texte, paginés (50 par page).

## Parcours vérifiable

Depuis le dépôt, avec une copie personnelle jamais publiée :

```sh
python3 tools/op1lab.py inspect "copie.op1" > rapport.json
python3 tools/op1lab.py unpack "copie.op1" -o dossier-etude
python3 tools/op1lab.py compare dossier-etude dossier-modifie
```

Importer rapport.json dans le cockpit. Le SHA identifie la source de
l'analyse CLI, le CRC et le statut structurel sont déclaratifs, pas une
signature. Les commandes et limites détaillées figurent dans
[ARCHIVE-VALIDATION.md](ARCHIVE-VALIDATION.md). L'éditeur hex conserve un
original en mémoire et exporte uniquement une copie expérimentale.
Repack reste une reconstruction d'étude (ignore actuellement les chemins
dotfiles ; modes et métadonnées peuvent changer), pas une copie bit-identique.

## Architecture cible / état réel

| Domaine | Disponible maintenant | Suite, non qualifiée |
|---|---|---|
| Projet & versions | rapport SHA-256 importé, source immuable côté éditeur | manifeste local versionné, historique de copies, sources et recettes, comparaison de versions |
| Archive | moteur unique Python inspect/unpack/repack/compare, CRC et validation TAR complète, retour JSON | bridge local sécurisé à commandes prédéfinies, verrou de workspace ; aucune exécution shell arbitraire |
| Édition | hex/ASCII sur copie locale, diff/undo/reset/export .bin | édition typée par section ; retour sur copie et revalidation |
| Ressources | inventaire de chemins et types TAR ; ateliers historiques démonstration | SQLite lecture seule puis transactions sur copie, introspection schéma, SVG sans scripts ni ressources externes, audio et textures, aperçu avec provenance |
| LDR | parseurs CLI et TS partiels, fixture BF52x | traiter FINAL/FILL (charge utile et remplissage 32 bits), tests croisés ; désassemblage local Radare2/Ghidra selon licence |
| Plugins | catalogue communautaire interactif, 351 entrées de 5 instantanés ; étude des formats distincts .knl, .op1p, .opmod | commencer par un SDK compatible : manifeste, imports, conflits, mémoire, compilation d'un effet original et tests sur hôte synthétique, sans exécuter de plugin arbitraire |
| Émulation | fixture Blackfin et simulateur musical ; backend natif expérimental | op1emu/QEMU : recetter registres, MMIO, raster et audio ; aucune promesse de boot firmware |
| Contrôle/export | diff SHA, structure, copie .bin, repack d'étude CLI | journal des modifications, hashes par fichier, contrôles reproductibles, export rapport/diff/paquet d'étude ; signature et compatibilité restent inconnues |

Consulter [VEILLE-FIRMWARE-OP1-2026-12-29.md](VEILLE-FIRMWARE-OP1-2026-12-29.md)
pour les projets externes, provenance et licences. Aucun téléchargement de
firmware propriétaire, OTP/NAND, clé, accès USB ou flash physique. La
qualification de l'OP-1 OG R246 réel reste à effectuer hors de ce lot.

## Tests

`make test` : 15 TypeScript (dont 5 import de rapport) et 10 Python,
`make build` et `git diff --check` verts. CLI testé avec un conteneur
synthétique dont le rapport JSON est généré par le véritable point d'entrée.

## Catalogue communautaire acquis

L'[inventaire documenté du 29 décembre](CATALOGUE-COMMUNAUTE-OP1-2026-12-29.md) et son [index JSON](catalogue/OP1-COMMUNAUTE-2026-12-29.json) réunissent 351 entrées de cinq instantanés (Hundekraft stable 95 / beta 121, op1r SDK 61, op1-sdk 36, Oplug1 38) et les liens sourcés vers les collections indépendantes. Les entrées peuvent se recouper; les binaires ne sont ni téléchargés ni installés. **Atelier & Mods → Cockpit firmware → Explorer le catalogue plugins** ouvre le catalogue local. Recherche nom/identifiant/auteur, filtres source/canal/catégorie/format, pagination 24, fiche détaillée : provenance épinglée, licence/statut déclarés, tailles/mémoire, dépendances, conflits et contrôles revendiqués (inconnus distingués des listes vides), format source ou paquet catalogué. Les liens ne s’ouvrent que sur clic et sont limités à des pages documentaires HTTPS GitHub/Oplug1, sans téléchargement automatique. Aucun plugin n’est qualifié localement. Une seule source JSON importée au build. Voir [audit Hundekraft](HUNDEKRAFT-INTEGRATION-2026-12-29.md).

Recette navigateur sur le commit `e2a806f2` : vrai rapport CLI issu d'une archive synthétique, import et filtre, éditeur hex 00→AA, conservation du rapport et de la session sur changement d'onglet, export exact 270 octets, rejet de schéma inconnu, zéro erreur de page. Les commits suivants ajoutent les inventaires documentaires puis la navigation du catalogue.

Lot catalogue : 19 tests TypeScript + 10 Python et build verts. Recette navigateur catalogue VERT sur `da0ffb5e` (Chromium headless, fichiers synthétiques, réseau externe bloqué) : entrée Atelier & Mods, 351 résultats, source Hundekraft stable 95 / beta 121, filtres catégorie et format, pagination, PERFORM et CHOP AND PUNCH affichent chacun `key:tape:s6` et `key:mixer:s6` sans prétendre résoudre le conflit ; Bitsy auteur, licence, taille et page documentaire vérifiés. Retour au cockpit : rapport CLI et sélection catalogue conservés, copie hex 00→AA conservée, export 270 octets exact, zéro pageerror, aucune requête Oplug1 ou GitHub. Aucune qualification de plugin, compilation Blackfin ou installation.

## Préparation de plugins hors ligne

Atelier & Mods → Cockpit firmware → Préparer un plan plugins. Sélection
explicite du canal documentaire Hundekraft stable 3.3.3 ou 3.4 beta 30
(choix de canal vide la sélection). Oplug1, snapshot du 22/12/2026, est
optionnel et uniquement associé au canal beta ; compatibilité non garantie.
Les autres SDK restent documentaires dans le catalogue. Le format JSON
versionné schema 1 ne constitue pas un paquet installable.

Sources de la limite déclarée de 6 Mio arena :
[stable](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/release.json) et
[beta](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/release.json).
Sommes des métadonnées renseignées uniquement, cold/stock/core/alignements
et allocation réelle non mesurés. Inconnus explicitement séparés. Les
dépendances de module sont comparées dans une même source et canal ;
les collisions de noms de paquets (sans distinction de casse), conflits
déclarés et chevauchements de claims textuels exacts sont des signaux,
pas un solveur, ni une garantie de compatibilité. Les formats de claims
complexes ne sont pas interprétés. Aucun téléchargement, exécution de
plugins, flash ou accès matériel. Le plan est exporté en JSON local.

Tests synthétiques et catalogue réel : 23 TS + 10 Python et build verts ;
FLUX exige HITS, PERFORM et CHOP AND PUNCH partagent deux claims ; limites,
doublons et inconnus contrôlés. Recette navigateur Chromium VERT sur `4e7f0cb5` : entrée réelle Atelier & Mods, stable 95 / beta 121 / Oplug opt-in 159, PERFORM et CHOP AND PUNCH partagent deux claims, dépendance FLUX→HITS signalée puis résolue dans la sélection. Export JSON local des quatre modules, somme arena déclarée 250224 octets, changement de canal vide la sélection. Catalogue, rapport CLI et édition hex préservés ; aucune pageerror, aucune requête GitHub/Oplug. Aucune qualification matérielle.

## Étape suivante : atelier de fabrication de modules

Voir [les recettes de qualification des plugins et chaînes Blackfin](PLUGIN-TOOLCHAIN-RECETTES-2026-12-29.md) : Arranger et Hollow Saint pour la voie Kennel, op1-sdk pour le parcours feature distinct. Les compilateurs et SDK ne sont pas encore installés ni qualifiés dans notre plateforme. Construire et tester un premier module audio original hors appareil avant toute qualification matérielle.

## Premier plugin AZ Drive : chaîne de compilation locale

Atelier & Mods → Cockpit firmware → Compiler un plugin. Premier effet DSP
original en C, sans samples : gain Q15 jusqu'à 2×, saturation douce par
compression du coude à 75 % de l'amplitude, mix sec/humide ; bleu = gain,
vert = mix, blanc/orange réservés. Aucun état partagé entre positions.
L'adaptateur utilise `op1_fx_t`, `OP1_FX_BLOCK` (64 échantillons), et
`op1_fx_param_q15` de la version stable Hundekraft 3.3.3 ; paramètres
en lecture seule, mot sélecteur non modifié. Source et manifeste d'origine
dans plugins/az-drive. Le code DSP est original, aucun template ni code
tiers recopié dans le dépôt. SDK tiers sous GPL-3.0-or-later avec permission
firmware (voir LICENSE/NOTICE de l'archive) ; ne pas redistribuer sans
respecter ces conditions et les notices de chaque partie.

### Commandes locales

```sh
python3 tools/build_az_drive.py --mode host > build-report.json
python3 tools/build_az_drive.py --sdk hundekraft-3.3.3-source.tar.gz --sanitize > build-report.json
python3 tools/build_az_drive.py --mode cross --sdk hundekraft-3.3.3-source.tar.gz --toolchain /chemin/toolchain --output az_drive.knl > build-report.json
make test-plugin
```

Source [stable 3.3.3 épinglée](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/source/hundekraft-3.3.3-source.tar.gz),
SHA-256 `325cf5e1e14277d631a9280667f8952a9ac50f229cab70e3780f6f27e4d84725`.
Archive personnelle locale, vérifiée avant lecture, seuls headers, table
d'exports SDK et outils pack.py/reloc.py/merge.ld extraits dans un temporaire
privé. Aucun firmware, échantillon ou code tiers ajouté en Git. Le wrapper
exige Python 3.11+, cc local et pour cross compilation un outil local de
confiance GCC bfin-elf 13.3.0/binutils 2.42 ; vérifie les versions, consigne
les empreintes des exécutables, invoque uniquement le packer stable vérifié.
Le wrapper ne télécharge rien, ne construit pas le firmware, n'utilise aucun
USB. Le .knl n'est produit que par le vrai packer après succès. Pas de sortie
existante écrasée ; sortie à garder hors Git. L'interface importe seulement
le rapport JSON et indique explicitement qu'il n'est pas revérifié.

### Preuve réelle

- Hôte Linux cc 14.2.0 : test C PASS, valeurs extrêmes, silence, bypass de
  chaque int16, monotonie, saturation ±, mix, sentinelles, 64 samples et
  position invalide ; ASan/UBSan PASS (LSan désactivé : environnement ptrace).
- SDK téléchargé dans scratch, SHA exacte ; syntaxe C de l'adaptateur contre
  les vrais headers stable PASS. Pas d'appel des services MMIO sur l'hôte.
- Blackfin GCC absent : tentative du vrai CLI cross refusée avec statut
  failed, cross_build not-run, artifact null, aucune sortie .knl.
- La cross-compilation, le package et l'exécution matérielle ne sont pas
  qualifiés. Pas de verdict DSP temps réel.

- Préflight version corrigé et testé : GNU ld 2.42 accepté, 2.420 et 2.43 refusés ; mauvaise cible/GCC refusés. `make test-plugin` 4/4 PASS. Inspection du packer stable : sans SVG, sans génération d'assets, header KNPL offset 0 ; packer exige nom az_drive.knl. Pas de preuve de cross compilation.
- 26 TS + 10 Python et build verts. Recette Chromium sur `ee10901c` : import JSON produit par vrai CLI host + SDK + ASan/UBSan, affichage syntaxe PASS ; vrai CLI cross sans compiler affiche failed et aucun .knl, rejet schéma erroné. Catalogue, préparation, rapport archive et hex préservés, aucune pageerror/requête externe source. Aucun matériel impliqué.

- Le nom de sortie local est obligatoirement `az_drive.knl`, conformément à l'identité de manifeste stable.

## Références supplémentaires, suite outillage

- [OP1hacks : référence historique et audit des ressources](OP1HACKS-REFERENCE-2026-12-29.md) : chemins de contenu, SQLite, SVG, contrôles et restrictions, confrontés au guide SDK stable.
- [Mission Blackfin sur poste durable](ALPHA-TOOLCHAIN-OP1-ORDER.md) : construction GNU 13.3.0/2.42 dans un dossier isolé puis génération contrôlée du paquet AZ Drive. Ne pas déclarer la fabrication de `.knl` réalisée tant que le compilateur cible est absent.

## Ressources : inspection locale structurée

Atelier & Mods → Cockpit firmware → Inspecter les ressources. Dans le
rapport d'archive TAR-LZMA, les chemins et tailles proviennent du rapport
importé ; le filtre SVG/SQLite/audio/LDR/autres est uniquement une
classification d'extension, pas une identification du contenu. Dossiers,
fichiers autres et audio non AIFF/AIFC restent hors de ce CLI.

```sh
python3 tools/op1resources.py inspect dossier-etude/image.svg > resource-report.json
python3 tools/op1resources.py inspect dossier-etude/base.db > resource-report.json
python3 tools/op1resources.py inspect dossier-etude/preset.aif > resource-report.json
make test-resources
```

Le navigateur importe ce rapport JSON schema 1 (4 Mio maximum), sans
exécuter Python ni revérifier SHA-256, et affiche uniquement du texte
échappé. Aucun rendu SVG, éditeur graphique, SQL arbitraire ou lignes de
données. Aucun téléversement, aucun accès matériel.

SQLite : fichier ordinaire stable, 64 Mio maximum, copie privée lue avec
URI mode=ro/immutable=1, query_only, trusted_schema OFF, chargement
d'extensions désactivé si disponible, SQLite >=3.37. Refus WAL/SHM/journal
ou header WAL, vérifier identité avant/après lecture ; utiliser une copie
propre hors d'un processus écrivain. Limites : 256 entrées et colonnes par
table, longueur 1024 noms/types, longueur/SQL SQLite bornés si disponibles,
progress handler max 5 000 appels de 1 000 VM instructions ; aucune analyse
de lignes ni DDL/defaults. Vues, virtual/shadow et tables internes ignorées.
Références : [SQLite Security](https://sqlite.org/security.html) et
[URI Files](https://sqlite.org/uri.html).

SVG : UTF-8 strict, 1 Mio, profondeur 64, 4096 nœuds, 128 attributs par
élément, longueurs bornées, racine namespace SVG standard. DTD/ENTITY,
PI hors déclaration, namespaces étrangers, scripts/foreignObject/style,
gestionnaires d'événements, médias, animations, href non-fragment et URLs
externes/interprétations ambiguës refusés. Aucun rendu ni résolution de
référence. IDs, doublons, fragments manquants, dimensions, commandes path
non M/L/Z, >4 décimales et multiples M signalés. Sous-ensemble prudent
d'après le SDK stable, pas une validation complète R246 ; XML acceptée
ne signifie pas affichable sur instrument. [Python XML Securité](https://docs.python.org/3/library/xml.html).

Preuves : 9 tests ressources (vraie SQLite synthétique, absence de lignes
et defaults, vues/virtual/shadow ignorées, refus WAL, SVG malveillant,
bornes, hash source intact), 30 TS + 10 Python et build verts. Recette
navigateur Chromium VERT sur `f72dce88` : archive synthétique, filtre SVG
et audio (RAW uniquement sous content/audio, autres RAW exclus), vrais
rapports CLI SVG et SQLite, SHA/IDs/doublons/schéma affichés, aucune ligne
ni default, aucun rendu SVG, script et JSON malformé refusés. Catalogue,
préparation, rapport de compilation, rapport archive et hex préservés.
Zéro pageerror et aucune requête source externe.
Le cap de 4 Mio est mesuré sur le JSON UTF-8 exact indenté + newline,
test à la limite exacte et un octet sous.

## Presets et audio : inspection AIFF/AIFC

Le CLI lit maintenant les chunks FORM/COMM/SSND/APPL et les rapporte au
cockpit. Voir [étude et recette AIFF/AIFC OP-1](PRESETS-AIFF-OP1-2026-12-29.md).
Aucune lecture sonore, modification de preset, identification certaine du
moteur ou compatibilité matérielle déclarée. Le SHA-256 du contenu SSND
permettra de vérifier sa conservation dans un futur éditeur sur copie.
