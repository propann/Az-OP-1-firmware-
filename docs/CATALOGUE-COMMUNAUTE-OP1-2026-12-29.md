# Catalogue communautaire OP-1 original — 29 décembre 2026

Ce registre concerne **Az-OP-1-firmware-**, OP-1 original BF524 (R246), pas OP-1 Field. La plateforme OP-1 réunit les références et futurs adaptateurs, sans importer de firmwares, de clés, de dumps, de banques de samples ou de binaires tiers. L'index est un état des sources publiées, pas une liste de modules installés ou testés.

## Inventaires acquis

[Index JSON exploitable par la plateforme](catalogue/OP1-COMMUNAUTE-2026-12-29.json) : identifiants, noms, formats, métadonnées de mémoire/conflits déclarées, dépendances, chemins des manifestes, SHA source.

| Catalogue | Entrées recensées | Source épinglée |
|---|---:|---|
| Hundekraft stable 3.3.3 | 95 : 36 synthés, 22 FX, 29 fonctions, 6 séquenceurs, 2 drums | [manifest](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/release.json) |
| Hundekraft 3.4 beta 30 | 121 : 40 synthés, 25 FX, 45 fonctions, 8 séquenceurs, 3 drums | [manifest](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/release.json) |
| op1r SDK source | 61 manifestes : 28 synthés, 21 FX, 7 séquenceurs, 2 drums, 2 outils, 1 sampler | [source](https://github.com/pcppcp/op1r-src/tree/44b84fc7ba410a9ab317e2e3ebf1c295769ed106/synth_sdk/plugins) |
| op1-sdk | 36 manifestes fonctionnels, prototypes et outils | [source](https://github.com/BertBrandstifter/op1-sdk/tree/cc62d819bf1b7abf1309718a50481a35efc024cf/features) |
| Oplug1, snapshot Hundekraft beta du 22/12 | 38 : 31 cartes additionnelles + 7 remplacements actifs | [manifest](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/oplug1.json) |

Les 351 lignes ne représentent **pas** 351 plugins distincts : 128 noms de paquets différents sur les deux canaux Hundekraft, avec recouvrement entre les SDK et les ports. Les entrées Hundekraft sont filtrées sur `file && !reserved`. Les métadonnées de compatibilité sont celles publiées par les auteurs; la beta peut dépasser son budget mémoire maximal si tout est sélectionné. Ne pas installer tout le catalogue à la fois.

Pour op1r et op1-sdk, les 97 manifestes ont été lus directement au SHA indiqué, et seuls les champs de métadonnées utiles ont été retenus. Les 36 modules op1-sdk déclarent 22 sim-verified, 6 device-verified, 8 experimental; ces statuts sont ceux du projet, non une qualification chez nous.

**Synthés à étudier en priorité :** les 40 entrées synth de Hundekraft beta, ainsi que Mallet (handpan/kalimba), ACID 3, Wheel, Warp, Trio, Mono, Palette, Party, Lofi et M1 dans op1-sdk. Les versions lues dans les manifestes, plutôt que dans les anciennes descriptions, incluent acid 0.3.3, mallet 0.3.1, mono 0.7.1. Certaines ressources M1 et PSS-11 ont des droits ou conditions distincts : pas de récupération automatique.

## Collections communautaires indépendantes

Les indications de licences ci-dessous sont celles déclarées par les dépôts; les permissions firmware, notices et licences des médias sont à examiner par fichier avant toute intégration. Un dépôt sans licence explicite reste référence uniquement. Les liens ne sont pas un ordre d'installation, et aucun paquet n'a été exécuté.

| Source | Licence déclarée | Apport |
|---|---|---|
| [coldsoldr/op1-plugins](https://github.com/coldsoldr/op1-plugins/tree/7bd72a4c9e610fa36ea2856ba249844da0ed7a84) | GPL-3.0 | 15 modules Opus 2 (.opmod), notamment Saw/Rings et 13 FX : bitcrusher, drive, tape drive, wavefolder, freq shift, ensemble, tape echo, CS Plate, CS Hall, Petri, Fickle, Abyss, Prism. Abyss/Prism non qualifiés sur matériel selon auteur. |
| [coldsoldr/co-op](https://github.com/coldsoldr/co-op/tree/6dcdc1a5b058b377245dff305d99bbdcbefbb9e8) | MIT | Outils/SDK apparentés, MIT racine. |
| [coldsoldr/te-op1-cfw](https://github.com/coldsoldr/te-op1-cfw/tree/02b070d95d2bf10844e0421f86eca11ae25549e7) | non confirmée | Historique : branches dev et hk-plugins ; Rings, Marbles, Grids et FX. Licences des ports à contrôler. |
| [nvmsocool/op1-plugins](https://github.com/nvmsocool/op1-plugins/tree/24289b9f258ff48bd21b3a5eb137b885fa62ebb5) | GPL-3.0 | Brassophone, Brick, Compactor, Scope-B, Snake, Windwood ; formats .op1p/.knl/.opmod annoncés. |
| [nvmsocool/op1r-src-nvmsocool](https://github.com/nvmsocool/op1r-src-nvmsocool/tree/c124597d759e05fd9419af5ace8614f8703bc460) | GPL-3.0 | Code source SDK des modules nvmsocool. |
| [robprane/opus-plugins](https://github.com/robprane/opus-plugins/tree/e8189e42b758328e7bc6d0b8a841857abe4eb000f351eb1403ca1ba8754543df) | GPL-3.0 | 8 ports synth Opus 2 : Strum, Pinboard, Moai, Mbira, Ludwig, Juni, Granular, Arc. Tests sur build 9 annoncés, notices sources à vérifier. |
| [timmybeamer/OP1-Hundekraft-plugins](https://github.com/timmybeamer/OP1-Hundekraft-plugins/tree/518c5a2e6efd708c50bfb60083c9f21c18a4c2079a28531897cf556638aa3e84) | GPL-3.0 | 7 KNL : ZENCHORD, GOAT, WHALE, GOAT Delay, GOAT Hold, Bobber Fet, STRIKE. Auteur rapporte essais HK 3.3.2. |
| [ssimorka/duck-call](https://github.com/ssimorka/duck-call/tree/d9ddcb7a80cca358ce99be5f70acebe1872ca3dc) | GPL-3.0 | Effet Duck Call, C, harness natif et démonstration web. |
| [meemknight/notepractice-op1](https://github.com/meemknight/notepractice-op1/tree/652c6a849aefb959ff89956ba525f0ce4d74a294) | MIT | Entraînement lecture de notes, huit timbres synthétisés, aperçu hôte, matériel non testé. Code MIT, SDK GPL. |
| [DavidHanover/TYR8](https://github.com/DavidHanover/TYR8/tree/b3efba06db8065f82cae0b999c152250a7a35c06) | GPL-3.0 | Synthé basse 808 (.knl). |
| [DavidHanover/UZ1](https://github.com/DavidHanover/UZ1/tree/030c0073474a9efc9e09f8c35e8d35b3a6104a2b) | GPL-3.0 | Hi-hat ratchet (.knl). |
| [aiaaaa/vapora](https://github.com/aiaaaa/vapora/tree/d1b085d0c2739af652c27453b2dd08b4ee6b0a95) | GPL-3.0 | Synthèse PADsynth, source C. |
| [displayname808hub/granularplus](https://github.com/displayname808hub/granularplus/tree/c422bc533fb4df112f2e004f0448fd6b6af5e0cd) | GPL-3.0 | GranularPlus 0.10.0, op1r56+ (.op1p), granular + contrôleur séparé; test hôte seulement. |
| [MrHowelliii/jazzband-op1r](https://github.com/MrHowelliii/jazzband-op1r/tree/158ebc783685b0b67514d8149c104741fd52d5c6) | GPL-3.0 | Plugin Jazzband, compagnon local WASM/C, sans récupération de soundpack ou partitions. |
| [Kunstbanause/op1r-chimera](https://github.com/Kunstbanause/op1r-chimera/tree/d58ab4603c63f3acae1c0e59e93d542fca85fe2f) | non confirmée | Chimera, synthèse type conduit vocal, op1r43 (.op1p); matériel non testé, licence non confirmée. |
| [Kashkovsky/arranger](https://github.com/Kashkovsky/arranger/tree/f5107d2cc318264e1cc2d8b6ed70f3ca0ee97f1c) | GPL-3.0 | Arranger 0.7.0 (tag), séquenceur et sauvegarde multi-banques; tests hôte. |
| [nicolasfpauly/ploc.knl](https://github.com/nicolasfpauly/ploc.knl/tree/60076a173ab2c82aa8e0c147dfb3ac2dbc06a153) | GPL-3.0 | PLOC, textures et gouttes; source C. |
| [nicolasfpauly/transfer.knl](https://github.com/nicolasfpauly/transfer.knl/tree/ca13e7f5396dbd1b50cbffb28fc67311994973f8) | GPL-3.0 | Transfer, outil d'archivage de bandes. |
| [ultralazr/op1-musica-obscura](https://github.com/ultralazr/op1-musica-obscura/tree/e5fc9c987ceda784c0a0d62dc8a354c282b9592f) | NOASSERTION | Six modules, ressources et licences à distinguer. |
| [SammiBabe666/Project_Hollow_Saint](https://github.com/SammiBabe666/Project_Hollow_Saint/tree/ac0b17c4fb7122c72c57401bf6a2ed708d41d9f2) | GPL-3.0 | Hollow Saint, source et documentation DSP. |
| [JasonBunting/op-1-tools](https://github.com/JasonBunting/op-1-tools/tree/10d8baaff7fc8584bd3b390757dde4b6ff6874a2) | MIT | Mirror et autres outils (licences par module); télémétrie/aperçu écran. |

Branches historiques de te-op1-cfw : [dev](https://github.com/coldsoldr/te-op1-cfw/tree/aab7a2770996736902a3bb1149b492e8812ceffd), [hk-plugins](https://github.com/coldsoldr/te-op1-cfw/tree/7f0f18af8ded79cc4fe13493ab0242964a300365). [Qatsi](https://github.com/nicolasfpauly/qatsi) est une piste pour l'harmonie Hundekraft 3.4; référence de branche non résolue lors de la lecture, non retenue comme source épinglée.

## Compatibilité et collectes suivantes

- Hundekraft `.knl`, op1r `.op1p`, Opus `.opmod` et les features op1-sdk sont des écosystèmes différents. Le fait qu'un synthé existe dans plusieurs ne garantit ni un binaire compatible ni les mêmes paramètres.
- Pour chaque candidat retenu : lire README, licence et notices au SHA; inventorier code, dépendances, versions, points de contrôle, RAM/stockage; tester sur signal artificiel avec harness hôte; ensuite seulement compiler pour un SDK épinglé, puis qualification isolée.
- Sources de firmware alternatives et outils d'émulation/désassemblage sont détaillés dans [la veille du 29 décembre](VEILLE-FIRMWARE-OP1-2026-12-29.md). Pas de flash, d'installation automatique ni de copie de firmware original.
- Interface livrée : Atelier & Mods → Cockpit firmware → Explorer le catalogue plugins. Recherche nom/identifiant/auteur, quatre filtres source/canal/catégorie/format, pagination, fiche provenance avec compatibilité, statut auteur, licence et ressources déclarées, qualification locale toujours non testée. Les éventuels conflits et contrôles sont affichés, pas résolus. Le seul JSON est importé au build ; aucune API de téléchargement. Voir [plateforme](PLATEFORME-FIRMWARE.md).

Voir aussi [l'audit ciblé de Hundekraft](HUNDEKRAFT-INTEGRATION-2026-12-29.md) pour le SDK exact, l'index Oplug1 et les choix d'architecture.
