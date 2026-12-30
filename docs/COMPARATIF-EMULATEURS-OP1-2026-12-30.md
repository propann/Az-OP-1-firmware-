# Quel émulateur pour l'OP-1 original ? — comparaison du 30 décembre 2026

Objectif : exécuter le firmware **original BF524C2**, pas recréer une
interface musicale ni tester l'OP-1 Field. Recherche sur GitHub (recherche
des dépôts, commits, forks, issues/PR, CI), forums OP-1, index publics
GitLab et Codeberg, ce dernier non accessible à la recherche (robots).
Pas de prétention à l'exhaustivité. Aucun firmware, échantillon, NAND,
clé ou dump téléchargé.

## Verdict et candidats

| Projet | Cible / preuve disponible | Place dans Az-OP-1 |
|---|---|---|
| [op1emu](https://github.com/op1emu/op1emu/tree/264957068266078e5da1d6d298a6e900375aab47), MIT racine, main 2649570 | OP-1 original, CPU JIT bcore, périphériques machine, entrée clavier, écran, audio, NAND, USB. Auteur rapporte boot R246, animation et son ; CI synthétique verte. | **Moteur principal recommandé**, tester natif avant adaptation WASM/Electron. |
| [BertBrandstifter/op1-sdk](https://github.com/BertBrandstifter/op1-sdk/tree/cc62d819bf1b7abf1309718a50481a35efc024cf), MIT racine | Tests d'extensions et [op1sim.py](https://github.com/BertBrandstifter/op1-sdk/blob/cc62d819bf1b7abf1309718a50481a35efc024cf/tools/op1sim.py) avec GDB/sim Blackfin, modèle matériel operating et capture framebuffer à un point d'arrêt. Firmware local requis ; pas de preuve d'interface OP-1 complète interactive et audio temps réel. | **Alternative pour le diagnostic CPU/extensions** et comparaison de registres/MMIO ; pas remplaçant démontré de la machine complète. |
| [vapier/qemu](https://github.com/vapier/qemu/tree/ae8fe9a85080fab503230411af068507af91a36c) | Branch bfin expérimental ; première erreur de boot identifiée dans notre chargeur. Plusieurs périphériques stubs. | Laboratoire secondaire, pas priorité pour le clavier. |
| [op1emu/bcore](https://github.com/op1emu/bcore/tree/df7aee68589424364e74d6cee4def5269721e3e6), MIT | Cœur JIT Blackfin, pas machine OP-1 autonome. Dépendance amont d'op1emu. | Isoler les instructions, ne pas refaire un 2e émulateur. |
| [atticusmas/op1emu](https://github.com/atticusmas/op1emu/tree/e6994c87f0b3585e68badab5ea9ba60f545893b9), GPL-3.0 | OP-1 Field, processeur BF707 Blackfin+, OS 1.7.3. | Hors cible ; méthodes de trace uniquement. |
| [ADI BF524](https://www.analog.com/en/products/ADSP-BF524.html) | Outils développeurs et débogage de carte, pas émulateur de l'appareil complet établi. | Référence matériel, pas solution intégrée de remplacement. |

Les licences indiquées sont celles des racines des dépôts. Vérifier
sous-modules, dépendances et ressources séparément avant distribution.

### Preuves op1emu

- [Mainteneur, 27 octobre](https://op-forums.com/t/op-1-origin-emulator/31528/9) :
  rapporte démarrage vers écran principal avec animations/audio, temps
  mesuré sur sa machine (pas un objectif de performance universel).
- [Documentation NAND](https://github.com/op1emu/op1emu/blob/264957068266078e5da1d6d298a6e900375aab47/docs/nand-provisioning.md) :
  mainteneur rapporte recette usine 246 native, interface synthé, audio.
  Le provisionnement du contenu seul ne crée pas une image de démarrage
  complète. Les entrées personnelles autorisées restent locales.
- [CI au SHA 2649570](https://github.com/op1emu/op1emu/actions/runs/41616092733) :
  7 jobs `success` (WASM, Python, compilations avec/sans profiling,
  macOS, libc++, Pages). Les tests du moteur sont synthétiques seulement ;
  pas une preuve de boot propriétaire dans CI.
- [PR #75](https://github.com/op1emu/op1emu/pull/75) GPIO niveau de lecture
  vs latch, et [PR #92](https://github.com/op1emu/op1emu/pull/92) porte OU
  active basse sont intégrées avant 2649570. Le fork Vibe indique partir
  de 2649570, donc pas de gain automatique en réappliquant ces deux fixes.
  Voir [audit complémentaire MCP23017](AUDIT-EMULATION-BF524-2026-12-30.md).
- [Forum](https://op-forums.com/t/op-1-origin-emulator/31528) : des
  utilisateurs rapportent également des blocages (écran noir, stockage
  USB). Ne pas présenter le projet comme sans défaut.

### Autres forks et projets récents vérifiés

Les têtes ci-dessous ont été lues, indépendamment de la date de dernière
activité GitHub ; les anciens forks n'ont pas tous les correctifs GPIO
récents. Les noms proches ne signifient pas cible identique.

| Dépôt | Tête main constatée | Verdict |
|---|---|---|
| [Hundekraft/op1emu](https://github.com/Hundekraft/op1emu/tree/4566d1fef2890a6a272e02da7400a368e42a5f46) | 4566d1fe (10 octobre) | ancêtre ; pas plus récent que 2649570 |
| [mardlib](https://github.com/mardlib/op1emu) / [Darthloud](https://github.com/Darthloud/op1emu) / [op1emumac](https://github.com/MrJoshMurray/op1emumac) | fb6436b5 (14 octobre) | même tête ancienne |
| [op1emuAU](https://github.com/dp2911/op1emuAU) | f859c10e (13 octobre) | ancien fork, pas nouvelle implémentation |
| [Chrisedmo](https://github.com/Chrisedmo/op1emu) | 49c059dc (17 octobre) | ancien |
| [squarewave-studio](https://github.com/squarewave-studio/op1emu) | 4519d183 (8 octobre) | ancien |
| [synthi](https://github.com/synthi/op1emu) | 38bf9118 (23 octobre) | ancien |
| [pinktentacle](https://github.com/pinktentacle/op1emu) | 2649570 | identique amont |
| [GosuBoy](https://github.com/GosuBoy/op1emu) | d4a41462 (28 octobre) | ancien main ; PR #90 séparée |
| [hooligan333](https://github.com/hooligan333/op1emu) / [LaP0573](https://github.com/LaP0573/op1emu) | 2a52dddf (30 novembre) | forks Field, BF707 |
| [lightyrs](https://github.com/lightyrs/op1emu) | 2fc6c403 (7 décembre) | fork Field |

[PR op1emu #90, GosuBoy](https://github.com/op1emu/op1emu/pull/90) :
`19b9f1d0`, ouverte **draft**, non fusionnée et non mergeable selon
GitHub le 30 décembre. Elle étudie la préparation locale de profils
firmware dans le navigateur, avec tests Node/Chrome de géométrie
NAND, persistance et annulation. Le
[rapport de validation](https://github.com/GosuBoy/op1emu/blob/19b9f1d008bdb3455853c6419cc5d63922eef924/web/FIRMWARE-VALIDATION.md)
indique que la préparation a atteint une frame de menu TE-BOOT ; pas
de validation complète écran instrument et audio dans cette recette.
Intérêt pour l'UX future, pas remplacement plus fiable du moteur
actuel. Ne pas importer aveuglément un brouillon non fusionné.

## Piste GDB, utile sans refaire la machine

Le [guide SDK](https://github.com/BertBrandstifter/op1-sdk/blob/cc62d819bf1b7abf1309718a50481a35efc024cf/docs/toolchain.md)
documente la construction de GDB 16.3 + simulator Blackfin. Le mainteneur
rapporte deux pièges propres à son environnement macOS :
- à optimisation `-O2` avec clang, exécution de certains sauts/appels
  incorrecte ; il utilise `-O0` pour le simulateur ;
- modules matériels optionnels non inscrits dans la table générée
  lors de build, bloquant l'environnement operating.

Comparer uniquement des programmes synthétiques, registres, états mémoire
et tests de DSP originaux, sans code propriétaire. Il ne faut pas
remplacer notre GCC 13.3.0 / ld 2.42 Hundekraft par la chaîne de cet SDK :
outils indépendants, cible identique mais formats d'extension différents.

## Décision de chantier

1. Cesser de consacrer le chemin critique à QEMU complet. Garder son
   correctif LDR et tests différentiels dans un onglet technique.
2. Sur le poste Vibe qui dispose déjà des artefacts localement, identifier
   empreintes op1emu natif/WASM et état exact des modifications. Tester
   la version amont 2649570 en natif, headless, sur fixture libre ;
   `ctest` avec tests GPIO, parser, timing, smoke. Pas de nouveau
   téléchargement de firmware ni recherche de dumps.
3. Corriger/qualifier les deux défauts MCP23017 et enchaînement des
   interruptions décrits dans l'audit, sur banc synthétique (rouge→vert).
4. Faire la même expérience clavier contrôlée native vs WASM/Electron
   avec la copie autorisée déjà disponible, comparer un run témoin
   sans touche. Un écran affiché ne suffit pas : confirmer pression et
   relâchement, IRQ acquittée, réponse écran, signal audio généré par
   l'émulateur. Deux touches successives et même scénario répétable.
5. Intégrer le moteur derrière l'onglet « Émulation » uniquement une
   fois la preuve acquise. L'atelier de modifications doit fonctionner
   et garder ses documents même si le moteur ne démarre pas.

Aucun nouvel émulateur intégral de l'OP-1 original plus avancé et
indépendamment démontré que op1emu n'a été identifié dans cette passe.
La meilleure chance est de réparer la chaîne des touches de ce moteur,
pas de changer une nouvelle fois de base.
