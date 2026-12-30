# Émulation réelle : ce que `op1emu` apporte (et ce qu'il exige)

> Constat de recherche, pas une fonctionnalité livrée. Rien ici n'est branché dans l'atelier à ce
> jour ; le document dit ce qui a été vérifié sur disque et ce qui manque.

## Le blocage connu

Le patch QEMU `op1-bf524` du dépôt exécute de vraies instructions Blackfin, mais son propre
`native/README.md` liste l'**affichage, la NAND, la DMA et l'audio** comme non implémentés : aucun
framebuffer à lire, donc aucune comparaison possible avec l'appareil. C'est ce qui empêche de
promettre « l'émulation totale ».

## Ce que `op1emu` implémente

Dépôt local : `repos/op1emu_op1emu` (MIT). Vérifié dans les sources, pas dans un README :

| Fichier | Rôle |
|---|---|
| `src/cpu/ppi.cpp` / `ppi.h` | **PPI** — le port parallèle qui pilote l'écran |
| `src/cpu/nand.cpp` / `nand.h` | contrôleur **NAND** |
| `src/cpu/dma.cpp` / `dma.h` | **DMA** |
| `src/peripheral/MT29F4G08.cpp` | la puce flash exacte de l'OP-1 (Micron **MT29F4G08**) |
| `src/cpu/gptimer.h` | timers |

Et leur README annonce : démarrage avec `op1_246.op1` + `te-boot.ldr`, un **mode headless**
(`--nand-snapshot --headless`) et une version **WebAssembly** qui boote dans Chrome/Edge 133+ avec
le dump NAND de l'utilisateur, qui ne quitte pas le navigateur.

C'est donc le seul code connu ici qui aille jusqu'au framebuffer.

## Ce qu'il exige, et ce qui est déjà sur la machine

Il faut un **dump NAND** de l'appareil et son **OTP**. Les deux sont dans `repos/Tolsi_op1dumps` :

| Élément | Fichier mesuré |
|---|---|
| Dump flash | `TE-OP-1-flash-dump-fw241-boot-ok-formated-fw-MT29F4G08ABBDA@BGA63_2131.BIN.zip` (2 001 586 o compressé) → `MT29F4G08ABBDA@BGA63_2131_without_3627_BB.BIN`, **553 648 128 o** : dump de boot v2.27, firmware 2.41 formaté vide |
| OTP du BF524 | `TE-OP-1-BF524-OTP-dump.txt` (819 o, 16 lignes de mots little-endian) |
| Loader de boot | `te-boot-otp-ops-2.28-10.ldr` (258 708 o) |
| Outils ECC | `ADSP_ecc.py`, `check_fw.py`, `fix_fw_ecc.py`, `add_ecc_to_data.py` — l'OP-1 calcule un ECC propre, un dump retouché sans recalcul ne boote pas |

Le dump est **formaté vide** : il boote, mais il n'a ni les presets ni les plugins d'un appareil
utilisé. Il ne remplace pas le contenu de l'OP-1 branché ; il sert à faire démarrer l'émulateur.

## Le chemin, par ordre de coût

1. **Le plus court** : ouvrir leur version WebAssembly (`https://op1emu.github.io/op1emu/`) dans
   un Chrome/Edge récent, lui donner le dump et l'OTP. Aucune compilation. Cela dit tout de suite
   si un framebuffer sort de ce dump — c'est le test qui vaut preuve.
2. **Dans l'atelier** : embarquer ce même build WebAssembly (il n'a besoin que du dump et de
   l'OTP) et afficher son framebuffer dans la découpe de l'écran du panneau, qui est déjà en place
   (`src/midi/panelGeometry.ts` décrit la fenêtre 231 × 115,5 du dessin).
3. **Le plus lourd** : compiler leur binaire natif (CMake + Ninja + GLFW/OpenGL) et l'appeler comme
   un processus séparé.

Tant qu'aucun de ces trois chemins n'a produit une image, l'atelier continue d'afficher les SVG de
`content/display` et de l'écrire : **rendu statique, pas d'exécution**.
