# Statut et contrat de vérité de l’émulation

## Définitions

- **Analyseur** : inspecte un fichier sans exécuter son code.
- **Simulateur fonctionnel** : reproduit un comportement musical ou une UI.
- **Émulateur CPU** : exécute les instructions de la cible.
- **Émulateur de machine** : ajoute la mémoire, les interruptions et tous les
  périphériques nécessaires au firmware.

Le projet fournit aujourd'hui un analyseur de formats, un petit émulateur CPU
expérimental, et — depuis le 2026-12-30 — un **émulateur de machine** :
`op1emu` (MIT, module WebAssembly) **boote le firmware OP-1 2.45 réel** avec
son contenu d'usine et son interface dessinée (`docs/EMULATION-OP1EMU.md`).
Depuis la nuit du 2026-12-30 : **les touches atteignent le firmware** (trois
défauts MCP23017 corrigés selon l'audit, temporisation des taps réparée), **le
2.46 et Hundekraft atteignent leur UI**, et **le SPORT sort** — la note jouée
est mesurée dans le flux (do 130,8 Hz, harmoniques 1×/2×/3×/4×), l'atelier la
joue par ses haut-parleurs. Vitesse mesurée : boot ~2-4× ralenti, régime établi
**1,38×** avec le tier chaud.

## Corrections issues de l’audit

1. La cible documentée est ADSP-BF524C2, pas BF533.
2. L’écran de l’OP-1 original est traité en 320 × 160.
3. Un conteneur .op1 est vérifié comme CRC32 + flux LZMA-Alone.
4. Un en-tête LDR BF52x est lu dans l’ordre ADI réel : block code, adresse,
   taille, argument.
5. La signature 0xAD, le checksum XOR de l’en-tête et le bloc FINAL sont
   contrôlés.
6. Les opcodes non implémentés arrêtent le cœur TypeScript.
7. Les pseudo-firmwares officiels intégrés ont été remplacés par une fixture de
   diagnostic explicitement identifiée.

## Limites bloquant le démarrage d’un firmware réel

> **État du 2026-12-30** : cette liste décrivait le cœur TypeScript et le port QEMU.
> Pour `op1emu`, les preuves de boot, écran, clavier et audio sont consignées
> dans `docs/EMULATION-OP1EMU.md`. Restent l’identification fine des écrans,
> la validation différentielle et la reproductibilité sur plusieurs firmwares.

Pour le cœur TypeScript et le port QEMU public :

- Couverture incomplète du jeu d’instructions Blackfin, notamment les
  instructions parallèles DSP.
- Pas de modèle BF524 complet dans le port QEMU public étudié.
- Cartographie OP-1 des périphériques non vérifiée par traces.
- Pas de décompression LZMA/TAR embarquée dans le navigateur.
- Le cœur TypeScript simplifié ne modélise pas NAND, codec audio, USB boot ni écran fidèle.
  Ces composants existent dans le backend machine `op1emu`, avec les limites détaillées
  dans le rapport de preuve.
- Pas de suite différentielle contre GNU Simulator ou matériel réel.

## Critères avant d’écrire « émulateur OP-1 fonctionnel »

- Les tests d’instructions Blackfin publics passent sur le cœur choisi.
- te-boot.ldr atteint une boucle stable avec interruptions cohérentes. **Fait**
  dans op1emu (menu TE-BOOT v2.28 stable, 400 frames / 14 s invitées).
- Les lectures/écritures MMIO inconnues sont journalisées et bloquantes.
- Le firmware principal atteint son initialisation sans opcode ignoré.
  **Fait mesuré le 2026-12-30** : firmware 2.45 booté via LDR en clair, YAFFS
  monté sur NAND provisionné, 40 frames animées sur 2 s invitées
  (`prov245.png`, recette reproductible au bit près).
- L’audio et l’écran proviennent des sorties du firmware, pas d’une animation
  parallèle créée par l’interface. **Écran : fait** (framebuffer PPI ; le firmware
  dessine, y compris dans l’atelier). **Touches et audio : faits mesurés** dans op1emu
  avec le firmware 2.45; voir les traces ISR, changement d’écran et analyse du flux SPORT
  dans `docs/EMULATION-OP1EMU.md`. La comparaison différentielle au matériel reste à faire.
- Trois versions de firmware fournies par l’utilisateur produisent des traces
  de démarrage reproductibles. **2.45, 2.46 déchiffré et Hundekraft démarrent**
  selon les mesures consignées dans `docs/EMULATION-OP1EMU.md`. L’hybride 2.46
  à tranches L1 incertaines crashe et reste réservé à l’analyse.

## Backend retenu

> **Mise à jour 2026-12-30** : le candidat retenu n’est plus QEMU mais **`op1emu`**
> (MIT), qui implémente déjà BF524, PPI, NAND, DMA, expander clavier et sort un
> framebuffer — et boote le firmware réel avec notre correctif
> (`patches/op1emu-050-tolerant-nand-et-windows.patch`). Le port QEMU `bfin`
> (dérivé du GNU Simulator, cartes BF537 expérimentales) reste une **référence
> CPU** pour la validation différentielle, pas le moteur de l’atelier.

Le frontend doit communiquer avec ce moteur via un protocole versionné :
chargement des blocs, run/pause/step, registres, mémoire, interruptions,
événements MMIO et framebuffer. Le cœur TypeScript peut rester comme fixture
rapide pour l’UI et les tests de contrat.
