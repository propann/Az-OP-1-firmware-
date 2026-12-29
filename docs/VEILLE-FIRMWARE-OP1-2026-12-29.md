# OP-1 Engineering Studio — veille firmware et convergence (29 décembre 2026)

## Périmètre et état

OP-1 **original** (Blackfin BF524), R246. [Téléchargements officiels](https://teenage.engineering/downloads/op-1/original) : dernier OS original listé #246 du 13 décembre 2022. L'OP-1 Field (Blackfin+ et firmware différent) reste hors cible. Aucune opération matérielle ni redistribution de firmware, ROM, dumps NAND/OTP ou clés. Les versions communautaires utilisent la copie de firmware détenue localement par l'utilisateur.

Audit du 29/12 :
- [Az-OP-1-firmware-](https://github.com/propann/Az-OP-1-firmware-/tree/a85a0c8b016c4321763236d3fa3b67166945f0a3) : main a85a0c8b (15/12). UI/son de démonstration, MIDI, analyseurs Python/TypeScript, patch QEMU BF524. Aucun démarrage R246 démontré dans ce dépôt.
- [Engineering-Studio](https://github.com/propann/Engineering-Studio/tree/f3e682c524d3b9641cb70094e5ef4612efa365ac) : main f3e682c5 (15/12). Atelier de préparation et éditeur graphique, mais pas de vrai éditeur hex.
- Les sources ci-dessous ont été consultées ; les possibilités déclarées et tests des auteurs ne sont pas nos tests. Pas de téléchargement de firmware ni de fichiers de périphérique. Les versions et licences sont à confirmer pour chaque fichier avant intégration.

Premier candidat local : branche `feat/local-binary-editor-2026-12-29`, commit de code `21abf73ab22653af586d59dd1a4b0986362628be`. [LOCAL_BINARY_EDITOR.md](LOCAL_BINARY_EDITOR.md) décrit les commandes et tests. Qualification du commit de code : 10 tests TypeScript et 4 Python verts, build production vert. Recette réelle Chromium (runtime temporaire, hors dépendances projet) : navigation Atelier & Mods, fixture 270 octets, modification 00→AA et export exact, diff, annulation/réinitialisation, deuxième page, import d'une fixture locale 3 octets nommée .op1 et export exact en .bin, refus offset hors plage, conservation dans la sous-vue ; quatre sorties de démonstration vérifiées en texte/JSON, sans procédure de flash, aucune erreur page. Requêtes externes bloquées durant la recette (une requête sans rapport avec l'éditeur), environnement local. Aucune vraie image firmware ni matériel sollicités. Cela qualifie l'éditeur de copie, pas l'intégrité de R246 ni le boot. Les constats ci-dessous décrivent la base initiale, non des régressions du nouveau candidat.

## 1. Réutilisation de notre existant

| Chemin dans Engineering-Studio | À reprendre conceptuellement | Limite |
| --- | --- | --- |
| apps/studio-hub/src/pages/FirmwareLab.tsx | préparation en plusieurs étapes, plan JSON et hash source | aucune fabrication de firmware via navigateur |
| apps/op1-studio/app/components/Op1PixelEditor.tsx | outils de dessin, 320×160, undo/redo et export SVG | ne pas supposer que toutes les révisions d'écran sont identiques |
| apps/op1-studio/tools/firmware_inspector.py | bornes décompression et nombre d'entrées, CRC/SHA, extraction confinée | intégrer par tests dans op1lab, ne pas maintenir deux parsers divergents |
| apps/op1-studio/tools/firmware_bridge.py | idée du plan SQLite/graphismes et reconstruction d'une copie | ne pas importer brut : extraction externe insuffisamment bornée, collisions output et chemins dans rapports à revoir |
| apps/op1-studio/data/mods/catalog.json et tools/sources.yml | catalogue provenance/version/risque/compatibilité | mise à jour des références d'août 2026 |

Engineering-Studio est annoncé AGPL-3.0 à la racine ; le sous-projet OP-1 porte des indications MIT et AGPL dans des fichiers différents. Az-OP-1 ne déclare pas de licence au HEAD audité. Faire un inventaire de droits par fichier avant port de code. Travailler à partir de contrats et concepts en attendant ; ne pas recopier firmware-original.zip, assets stock, artwork ou firmware propriétaire. Garder les mentions de licence. React 18/Vite 6 côté Az contre React 19/Vite 8 côté Engineering : pas de migration globale nécessaire.

### Corrections de vérité prioritaires (base auditée, à retester sur le candidat)

- Quatre sorties trompeuses : les handlers de FirmwareManagerPanel, WorkspacesAndExtractionView, FirmwareModderModal et ProductionPipelinePanel fabriquent du texte ou JSON sous un nom .op1. Les simulations, commandes fictives et résultats de tests codés en dur ne sont pas des preuves d'exécution. Aucun bouton ne doit inviter à copier un faux firmware sur un appareil. Exporter un plan/rapport au bon format ou une copie binaire explicitement expérimentale, sans prétendre au démarrage ou à l'installation.
- Le flag FINAL peut accompagner des données. Dans tools/op1lab.py et src/emulator/ldrParser.ts, le calcul du payload ignore ces données ; le chargeur QEMU quitte la lecture avant de les charger. La [fixture amont](https://github.com/op1emu/op1emu/blob/264957068266078e5da1d6d298a6e900375aab47/tests/ldr_parser_test.cpp) comprend FIRST|FINAL avec payload et des troncatures, contrairement à nos fixtures historiques avec FINAL vide. Distinguer analyse de forme, chargement et adresse d'entrée (à confirmer selon documentation ADI).
- FILL : notre chargement ne répète que l'octet faible ; la référence op1emu utilise un motif de 32 bits. Tester un motif aux quatre octets différents en little endian, bornes et tailles non multiples selon documentation ADI. Ne pas adopter le parseur tiers aveuglément : la validation signature/checksum et le respect FINAL de notre outil restent nécessaires.
- Le statut isBooted de op1VirtualMachine est positionné au chargement, avant démarrage. Employer des états distincts : importé, analysé, chargé, exécution de fixture, démarrage véritable observé, erreur.
- Limiter l'extraction LZMA/TAR de op1lab (taille compressée, taille produite, mémoire du décodeur, membres, fichiers, doublons et collisions) et tester les entrées malformées avant toute intégration UI.
- Pas de vrai build matériel ni de CI au HEAD audité : la preuve actuelle concerne les tests synthétiques historiques, pas R246.

## 2. Outils indépendants à étudier, pas à recopier en vrac

| Outil | Source et niveau de preuve | Rôle proposé |
| --- | --- | --- |
| op1lab.py (notre dépôt) | stdlib Python, source locale, tests synthétiques | moteur unique de conteneur/extraction/manifestes |
| op1repacker | [MIT](https://github.com/op1hacks/op1repacker), référence CRC/LZMA-Alone/TAR ; ancien code d'extraction à auditer | comparaison de formats et compatibilité, pas moteur automatique |
| op1REpackerGUI (epixjava) | [main 6074b250, 26/10](https://github.com/epixjava/op1REpackerGUI/tree/6074b2500a38c9e5d79d59d74380d4b9e76af0b5), Python, MIT | modèle UX thèmes, base SQLite, graphismes et arbre de fichiers |
| Ghidra Blackfin geepot | [f417b090, 28/10](https://github.com/geepot/ghidra-blackfin/tree/f417b090cda3e04fa17a8843f0fc9001c7804053), GPL-3.0-or-later selon README, Ghidra 12.2, JDK 25+, Python | désassemblage et p-code externe, export de rapports ; vérifier BF524 avec fixtures |
| Ghidra Blackfin sualk | [module antérieur](https://github.com/sualk/ghidra-blackfin), import LDR, limites multi-issue déclarées | référence historique, pas moteur de vérité |
| GNU Blackfin | [op1-sdk toolchain](https://github.com/BertBrandstifter/op1-sdk/blob/main/docs/toolchain.md) décrit bfin-elf binutils 2.43.1, GCC 14.2.0, GDB 16.3 | assembleur/objdump/simulateur de comparaison ; qualification locale sur Linux, éviter les vieux binaires [ADI SourceForge](https://sourceforge.net/projects/adi-toolchain/) dont support arrêté en 2019 |
| ImHex | [GPL-2.0](https://github.com/WerWolv/ImHex), édition hex et langage de structures | référence ergonomie, démonstration de structures et marqueurs |
| Kaitai Struct | [compilateur GPL-3.0](https://github.com/kaitai-io/kaitai_struct_compiler) | schéma déclaratif LDR/conteneur et parseurs reproductibles ; vérifier runtimes et licences de sortie |
| Binwalk 3 | [MIT](https://github.com/ReFirmLabs/binwalk), moteur Rust | signatures et entropie sur copies, pas exécution ou extraction récursive par défaut |
| diffoscope, SQLite CLI, file/xxd, Python tarfile/lzma | outils génériques (licences à inventorier si distribution) | analyse différentielle, schéma DB, identification, extras locaux |
| op1svg, op1aiff | [op1svg](https://github.com/op1hacks/op1svg), [op1aiff](https://github.com/op1hacks/op1aiff) MIT, vérifier branche dev pour code AIFF | normalisation SVG et données APPL, à tester sur assets synthétiques |
| Documentation ADI | [BF524 datasheet et manuels](https://www.analog.com/en/products/ADSP-BF524.html) | référence matérielle pour mémoire, registres, DMA et LDR |

Ghidra geepot rapporte 65 488 mots 16-bit sur 65 536 concordants avec objdump (écarts de présentation LSETUP), 59 914 cas 16-bit et 20 121 paquets DSP concordants contre le simulateur (après exclusions documentées). C'est un travail sur BF531 et proches, non une qualification du BF524. LDR à découper en régions adressées avant import ; aucun exécutable propriétaire à pousser.

## 3. Émulation réelle et validation

| Projet | Révision/source | Apport |
| --- | --- | --- |
| op1emu original | [26495706, main 03/11](https://github.com/op1emu/op1emu/tree/264957068266078e5da1d6d298a6e900375aab47) | émulation C++ native et WebAssembly, temps invité, écran, audio, NAND, USB virtuel, scripts headless |
| bcore | [df7aee68, 31/10](https://github.com/op1emu/bcore/tree/df7aee68589424364e74d6cee4def5269721e3e6) | JIT Blackfin, LLVM et WASM ; référentiel CPU à qualifier |
| bfin_sim | [fork GNU sim](https://github.com/op1emu/bfin_sim) | comparaison instruction / état processeur, sous-module de op1emu |
| Hundekraft/op1emu | [fork](https://github.com/Hundekraft/op1emu) | variations macOS, référence pour comparer correctifs upstream |
| atticusmas/op1emu | [Field, hors cible](https://github.com/atticusmas/op1emu) | architecture de test seulement ; CPU et firmware différents |

La [CI publique op1emu du 3 novembre](https://github.com/op1emu/op1emu/actions/runs/41616092733) est verte (builds native/macOS, tests synthétiques sans NAND/firmware, Python, WASM). C'est la preuve la plus exploitable pour un premier essai. Les auteurs décrivent un démarrage et audio R246 dans [la note NAND](https://github.com/op1emu/op1emu/blob/264957068266078e5da1d6d298a6e900375aab47/docs/nand-provisioning.md) ; pas de reproduction de notre part. Le navigateur documente une version WebAssembly à worker, Chrome/Edge 133+, fichiers locaux conservés en OPFS : [README web](https://github.com/op1emu/op1emu/blob/264957068266078e5da1d6d298a6e900375aab47/web/README.md). Utiliser un profil isolé, sans fichiers privés, pour le premier essai ; ne rien envoyer vers un site tiers. Le provisioning de contenus usine ne remplace pas un démarrage authentique. Aucun téléchargement de NAND, ROM propriétaire ou clé. Vérifier licences des sous-modules GNU, LLVM, assets et dépendances, pas seulement la licence MIT affichée à la racine. Conserver QEMU comme référence différentielle et le cœur TypeScript comme fixture ; ne pas les présenter comme le moteur fonctionnel.

## 4. Firmware communautaire et SDK (original R246)

| Projet | État relevé | Intérêt |
| --- | --- | --- |
| op1r | [v84, 16/12](https://github.com/pcppcp/op1r/blob/62a3a9db02f635c992e692d9adffffa6a27cf21a/CHANGELOG.md) et [source](https://github.com/pcppcp/op1r-src/tree/44b84fc7ba410a9ab317e2e3ebf1c295769ed106), GPL-3.0-or-later + permission firmware | scènes, édition clips, tape.db/backup, MIDI, nombreux moteurs et FX ; harness C, ASan/UBSan, previews ; format .op1p |
| Hundekraft | [3.3.3 stable, 28/12 ; 3.4 beta 30, 29/12](https://github.com/Hundekraft/op1-workshop/tree/72cbf4b81df0bc92f7226392599f63ab73b6691f), GPL et notices | atelier web, Kennel .knl, support Opus, presets, nouveaux séquenceurs ; [bêta](https://hundekraft.github.io/op1-workshop/beta/index.html) : huit canaux USB pour plugins (pas encore utilisés par ceux inclus), migration tape 1 et import MIDI ; manifestes [stable](https://github.com/Hundekraft/op1-workshop/blob/main/release.json) id b975e5416d9c047f, [bêta](https://github.com/Hundekraft/op1-workshop/blob/main/beta/release.json) id 1929c9afac9ecdbd ; GCC Blackfin 13.3.0 ; ne pas confondre bêta avec stable |
| Opus 2 | [repo officiel](https://github.com/LizardMan245/opus/tree/281b8bd4c651c672ce72d4d7a1fbfd37998c7153), bêta 5.1, 01/12 ; GPL annoncé pour docs/kit, sources plugin à vérifier | plugin manager .opmod, séparation core/plugins ; bridge expérimental, compatibilité conditionnelle |
| OP1-SDK / OP1PLAY | [cc62d819, 21/11](https://github.com/BertBrandstifter/op1-sdk/tree/cc62d819bf1b7abf1309718a50481a35efc024cf), MIT affichée et notices à vérifier | SDK C/assembly, instruments, tracker, séquences éditables et tests host/simulateur ; analyse de code, pas téléchargement d'image précompilée |
| OP1-Overdub | [repo](https://github.com/wsbuck/op1-overdub), 20/10, README licence MIT + notices | VA, wavetable, grain, FX, tests de référence et build outillé |
| Maiko | [site auteur](https://maikopruett.com/op-1), #251 annoncé ; source non vérifiée | ergonomie quatre bandes, undo/redo, édition ; référence fonctionnelle uniquement |
| Musica Obscura | [repo](https://github.com/ultralazr/op1-musica-obscura) | nouveaux concepts DSP ; documentation/art CC BY, code dans op1r-src sous GPL ; respecter provenance |
| Arranger | [0.7.0 au 08/12](https://github.com/Kashkovsky/arranger/tree/f5107d2cc318264e1cc2d8b6ed70f3ca0ee97f1c), GPL-3.0 | séquenceur 64 pas, 8 banques × 16 patterns, gestion de deux générations de sauvegarde, tests host et [recette auteur](https://github.com/Kashkovsky/arranger/blob/main/docs/release.md) sur HK 3.3.2 |
| Hollow Saint | [15/12](https://github.com/SammiBabe666/Project_Hollow_Saint/tree/ac0b17c4fb7122c72c57401bf6a2ed708d41d9f2), GPL-3.0 | exemple d'instrument de modélisation physique et comparaisons host/Blackfin rapportées |
| Transfer, PLOC, Qatsi et TapeEdit | [Transfer](https://github.com/nicolasfpauly/transfer.knl), [PLOC](https://github.com/nicolasfpauly/ploc.knl), [Qatsi](https://github.com/nicolasfpauly/qatsi), [TapeEdit](https://github.com/nicolasfpauly/tapeedit), vérifier licences fichier par fichier | archivage tape multicanal, synthèse de gouttes, accords et éditeur de clips non destructif ; exemples de plugins récents |
| Qennel | [repo auteur](https://github.com/nicolasfpauly/Qennel), 29/12, macOS Apple Silicon 13+, licence globale non confirmée | bibliothèque plugins, inventaire flash, prévisualisation migration, catalogue, écran et MCP local stdio (inventaire, log, capture, vérification de builds) ; release 2.4.0 antérieure aux ajouts récents, fonctionnalités matériel parfois expérimentales ; inspiration uniquement |
| Oplug1 | [annonce auteur Reddit 17/11](https://www.reddit.com/r/OP1users/comments/1xynt6l/oplug1_a_place_for_op1_plugin_lovers/) et [site](https://oplug1.dev/) (accès direct non vérifié par notre outil) | catalogue communautaire multi-firmwares, compatibilité déclarée par auteur ; aucune installation automatique |
| OP-1 mod registry | [CC0, 27/10](https://github.com/LizardMan245/op1-mod-registry/tree/01aaba6201701e697e67738aafbd89f813a006d0) | registre d'IDs/types et conflits, version vieillissante ; enrichir notre catalogue après validation des sources |

## 5. Forums et veille

- [OP Forums, Custom Firmware on the OP-1](https://op-forums.com/t/custom-firmware-on-the-op-1/4283) : histoire, patches, annonces, discussion des risques. [Retour historique auteur TabascoEye](https://op-forums.com/t/custom-firmware-on-the-op-1/4283/1631).
- [OP Forums, Hundekraft, retours de bêta](https://op-forums.com/t/hundekraft-op-1-firmware-feedback-bugs-and-just-a-good-ol-time/32216) : incidents audio, sauvegardes, compatibilité et évolutions ; [page 22](https://op-forums.com/t/hundekraft-op-1-firmware-feedback-bugs-and-just-a-good-ol-time/32216?page=22) le 29/12.
- Reddit [r/OP1users](https://www.reddit.com/r/OP1users/) : [Opus 2 bêta](https://www.reddit.com/r/OP1users/comments/1xh3mhc/opus_2_beta_is_out/), [Hundekraft 3.3.1](https://www.reddit.com/r/OP1users/comments/1xzrpo7/hundekraft_331_for_the_original_op1_opus_plugin/) ; témoignages et annonces, pas preuve de qualification. Un retour de licence/contribution peut signaler une piste à vérifier, pas une preuve juridique.
- [awesome-te](https://github.com/bnjreece/awesome-te) et [awesome-music-gear-firmware](https://github.com/Lapin/awesome-music-gear-firmware) : index de découverte seulement ; chacune des sources candidates doit être vérifiée directement.
- [altstrument](https://altstrument.org/devices/teenage-engineering-op-1) : autre annuaire de découverte, qui référence aussi ce laboratoire ; dates à recouper.
- Codeberg : recherche publique bloquée par robots.txt dans l'index consulté ; aucun projet OP-1 confirmé. Ne pas présenter cette recherche comme exhaustive. GitLab : aucun candidat majeur vérifié dans cette passe.

## 6. Architecture cible, par lots vérifiables

Aucun nouveau fork complet de tous les outils. Une interface et un moteur local de dossiers d'étude.

Disposition recommandée (inspiration Engineering-Studio / ImHex / Qennel) : à gauche l'arbre des fichiers et des blocs ; au centre les onglets HEX / STRUCTURE / CODE / SQLITE / SVG ; à droite les propriétés, dimensions, empreintes et compatibilité ; en bas une console qui n'affiche que de véritables résultats de processus, plus le diff et l'historique. Barre supérieure Ouvrir une copie / Analyser / Exporter le plan / Tester. Etats visibles `local`, `simulation`, `non vérifié`, `validé structurellement` et `testé en émulation`. Ne pas appeler ce dernier état `flashable`. Une modale de changement de fichier signale les modifications non exportées. Plus tard, espace Plugins avec filtres format/firmware/licence, analyse manifeste, consommation annoncée vs mesurée, conflits et prévisualisation.

1. **Atelier binaire** : fichier sélectionné localement, copie immuable + empreinte, offset/hex/ASCII, édition explicite d'octets, undo, diff avant/après, export expérimental avec extension non flashable. Le navigateur ne lance pas des commandes arbitraires. Tests : original inchangé, limites, octets invalides, undo, export exact, refus faux firmwares.
2. **Atelier conteneurs** : op1lab derrière un adaptateur local à opérations allowlistées (inspect, unpack, compare, repack d'étude). Confinement à un workspace choisi, aucun accès disque général, sorties exclusives, limites d'archive, aucune écriture dans source. Inspections d'un conteneur synthétique et comparaison des membres SHA256. Un CRC valide ne prouve ni signature ni sécurité matérielle.
3. **Éditeurs structurés** : arbre, recherche, hex/structure, SQLite en lecture seule puis transactions sur copie, affichage SVG isolé et pixel editor (échelle/undo), comparateur et manifeste des opérations. Ne pas intégrer les deux interfaces en copiant des mocks. Tests de conflits et restauration.
4. **Analyse code** : fixture LDR strictement valide (FINAL et FILL inclus), export régions + adresses vérifiées, désassemblage Ghidra/objdump externe, rapport différentiel. Ne pas transformer une inconnue en instruction NOP.
5. **Machine virtuelle** : compiler op1emu depuis SHA épinglé, premier test sans firmware, comparer les sorties CPU/mémoire/écran et les cas d'échec. API locale versionnée et séparation claire entre WebAudio de simulation et audio réel du firmware. Aucun service permanent, aucun accès USB matériel.
6. **SDK plugins** : choisir un SDK par cible, versionner l'API/format/compatibilité, générer un plugin original minimal (pas d'assets tiers), lancer les tests host et Blackfin sur fixtures synthétiques, vérifier CPU/RAM et ressources. Comparaison audio de référence hors matériel et sans corpus musical privé.
7. **Registre** : fiche machine-readable par outil/mod (URL source, SHA/tag, date, licence exacte, modèle cible, version de firmware, type de fichier, risques, test/provenance, état `repéré / étudié / qualifié / intégré`). Les nouveautés restent consultables ; aucune récupération de binaires ou mise à jour automatique. Des futures branches courtes sur chaque lot seulement après preuve.

**Critère de livraison :** une opération réellement exécutée sur une copie, un résultat relu, un test négatif qui échoue au bon endroit, pas de donnée propriétaire dans Git. L'OP-1 physique reste intact.

## 7. Complément de veille et contre-tests du 29/12, 20h CET

### 7.1. Une vraie voie de fabrication indépendante du firmware

Le [guide développeur Kennel beta 30](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/llms.txt) confirme un point déterminant : **un plugin .knl autonome peut se construire sans image R246, sans OTP et sans reconstruction du firmware**. Il faut les headers/exports du SDK correspondant au core, le packer Python et la toolchain bfin-elf. Ne pas installer aujourd'hui : inventaire, source/version/licences et essais synthétiques avant toute intégration.

Les trois formats ne sont pas interchangeables :
- op1r .op1p : [make_plugin.py](https://github.com/pcppcp/op1r-src/blob/44b84fc7ba410a9ab317e2e3ebf1c295769ed106/synth_sdk/make_plugin.py). Le packer analyse les ELF, vérifie les imports sur les exports du core et teste la relocalisation avant d'assembler sections, métadonnées et contrôle d'intégrité.
- Opus .opmod : [module de relocalisation](https://github.com/LizardMan245/opus/blob/281b8bd4c651c672ce72d4d7a1fbfd37998c7153/plugin-kit/tools/op1mod/opmod.py), comparaison des résultats à deux adresses de lien ; [manifestes](https://github.com/LizardMan245/opus/blob/281b8bd4c651c672ce72d4d7a1fbfd37998c7153/plugin-kit/docs/manifest.md).
- Hundekraft .knl : SDK et packer spécifiques, ID stable, services déclarés, imports et métadonnées de compatibilité. [Plan de plugins](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/plugin-plan.js) et [résolution de conflits](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/conflicts.js) montrent l'intérêt de déclarer les contrôles réservés et de bloquer les conflits non résolus, en distinguant compatibilité inconnue et validée.

Nous pouvons donc séparer le **circuit A (inspection/édition d'une image locale)** du **circuit B (création de nos plugins originaux)**. Le circuit B n'attend pas l'émulation complète. Premier exercice : un effet original minimal sur signal synthétique, test host, puis compilation Blackfin avec le SDK choisi (un seul format au départ). L'analyseur de paquets devra être en lecture seule et afficher nom/version, type, format, core/API cible, empreinte, tailles déclarées, imports, conflits, mémoire, distinction entre mesures et déclarations. Aucun chargement de code exécutable de plugin dans le navigateur ou sur le matériel.

### 7.2. Autre découverte : acquisition de vraies images d'écran

[JasonBunting/op-1-tools](https://github.com/JasonBunting/op-1-tools/tree/10d8baaff7fc8584bd3b390757dde4b6ff6874a2), main du 24/12, contient des plugins GPL-3.0-or-later avec permission firmware, viewers/outils MIT selon README. [Mirror 1.2.3](https://github.com/JasonBunting/op-1-tools/blob/10d8baaff7fc8584bd3b390757dde4b6ff6874a2/mirror/README.md) rapporte écran du vrai original/Hundekraft sur Windows et Android, code C/host-test et décodeur .NET ; le transport est MIDI SysEx par tuiles. Cela offre un modèle pour une future comparaison de captures réelles vs émulateur, sans aujourd'hui installer de plugin ni toucher au matériel. Mesurer dimensions physiques/raster, rotation et stride réels, ne pas forcer le 320×160 du simulateur historique (le viewer décrit un framebuffer RGB565 portrait avec stride 512 et une fixture 256×400). Vérifier par révision plutôt que prétendre que l'échelle de rendu équivaut aux pixels du matériel.

Autres exemples du même dépôt : Pattern+, Boundless, Bragi, Ratatoskr, Norn (24 modèles inspirés de Plaits, certains nécessitent un core custom), Kári, Loptr, Bifrost et Hamr. Les états prototype/recette/compatibilité diffèrent. Comparer les tests host, pas d'installation des binaires. [FW Radar](https://fwradar.com/p/teenage-engineering-op-1/custom-firmware) est un nouvel index de découverte, non une autorité de version. Les développeurs et leurs sources restent la référence.

### 7.3. Choix technique de l'explorateur : un moteur unique, deux interfaces éventuelles

[Worker Hundekraft](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/worker.js) : Pyodide dans Web Worker, vérification SHA256 de l'image source et des assets versionnés. Ce modèle est pertinent pour une édition navigateur isolée sans envoi du fichier local ; il requiert toutefois un runtime important et un contrôle des chargements. Pour notre premier lot, privilégier **op1lab Python local** (CLI puis bridge local explicite) : compatibilité Windows/Linux, pas de serveur public ni seconde implémentation de l'archive. Garder Pyodide comme option future avec assets vérifiés hors ligne. L'interface ne lance que des opérations prédéfinies, jamais une commande arbitraire issue d'un fichier.

### 7.4. Contre-tests exécutés sur le vrai op1lab de la PR #2

Source exacte : `tools/op1lab.py` à 10f912c7 ; Python en atelier isolé. Conteneurs CRC32 + LZMA-Alone + TAR synthétiques de quelques octets, aucun firmware propriétaire. Aucun code du dépôt modifié dans cette passe de recherche.

| Cas | Observation actuelle | Comportement attendu |
| --- | --- | --- |
| Deux membres de même nom | inspect valide les deux | refuser doublon et collisions de casse/normalisation |
| Séparateurs Windows et chemins avec volume | inspect les déclare valides ; contrôle lexical Windows montre une sortie possible de l'espace prévu | refuser avant toute extraction, Linux comme Windows |
| Un fichier régulier puis un lien TAR | inspect valide l'ensemble, unpack refuse tardivement et laisse déjà un fichier dans la destination | inspection de tous les membres avant écriture ; pas de sortie partielle |
| Nom réservé du manifeste interne | inspect valide le nom | refuser collision ou stocker manifeste hors arbre extrait |
| CRC erroné | valid=false, mais le spy confirme l'appel de décompression | refuser avant décompression |
| LDR FIRST + FINAL avec données | payload ignoré et SHA absent | vérifier charge et produire SHA ; rejet si tronquée |
| LDR FINAL tronqué | déclaré valide malgré données manquantes | refuser explicitement |

Le code actuel décompresse deux fois à l'extraction et n'impose pas de limite mémoire/données produites. L'inspecteur historique d'Engineering-Studio borne déjà taille entrée/sortie et nombre d'entrées, mais son décodeur ne passe pas de `memlimit` et doit lui aussi être complété. Voir [LZMA Python](https://docs.python.org/3/library/lzma.html#lzma.LZMADecompressor) (limite mémoire et sortie séparées) et [tarfile, conseils de validation](https://docs.python.org/3/library/tarfile.html#hints-for-further-verification).

**Recette du prochain lot, non exécutée ici** : lecture bornée, CRC avant décodeur, LZMA-Alone unique avec limite mémoire et sortie et refus des suffixes inattendus ; prévalidation du TAR complet (types réguliers, chemins portables, collisions, limites cumulées, manifeste réservé), extraction transactionnelle dans un espace neuf contrôlé, échec sans pollution de destination ; SHA par membre et comparaison de l'original avant/après ; tests négatifs sur petits fichiers artificiels (sans charge excessive). Puis brancher l'explorateur en lecture seule sur le vrai manifeste, et ouvrir les membres validés dans l'éditeur existant. Le futur repack sur copie nécessite sa propre recette et ne doit pas être présenté comme installable.

Aucun achat, téléchargement de firmware, installation ou changement de matériel. Les correctifs du lot archives et SDK ne sont pas encore réalisés.
