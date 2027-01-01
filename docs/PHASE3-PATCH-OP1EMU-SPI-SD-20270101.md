# Phase 3 — patch op1emu SPI0 + SD virtuelle (2027-01-01)

Objectif : brancher le prototype SD/SPI dans l’émulateur **sans modifier l’upstream** `/home/azoth/Work/op1emu`. Le livrable est un patch appliquable sur `op1emu` HEAD `264957068266078e5da1d6d298a6e900375aab47`.

## Livrable

- `patches/op1emu-spi-sd-20270101.patch` (394+ lignes) ajoute :
  - `src/cpu/spi.h` / `src/cpu/spi.cpp` : device MMIO `SPI` minimal (base `0xFFC00400`, registres `CTL/FLG/STAT/TDBR/RDBR/BAUD/SHADOW`, transfert 1 octet par écriture `TDBR` quand `MSTR|SPE`, `RDBR` rempli et `RXS|SPIF` levés, lecture `RDBR` qui les efface) ;
  - `src/peripheral/sdcard.h` / `src/peripheral/sdcard.cpp` : périphérique `SdCard` en SPI (CMD0/8/55/41/58/16/13/17/24, blocs 512 o, image en mémoire/fichier) ;
  - `src/cpu/cpu.cpp` : enregistre `SPI` à `0xFFC00400` et branche une `SdCard` si la variable d’environnement `OP1EMU_SD_IMAGE` pointe vers une image disque ;
  - `CMakeLists.txt` + `tests/spi_sd_test.cpp` : cible/test `op1-spi-sd-test`.

## Vérifications faites ici

- Généré depuis `git archive HEAD` d’`op1emu` dans `/tmp/op1emu-spi-base` / `/tmp/op1emu-spi-work` ; **aucun fichier de l’upstream n’a été modifié**.
- `git apply --check patches/op1emu-spi-sd-20270101.patch` sur clone propre de HEAD : **OK**.
- `g++ -std=c++17 -fsyntax-only ...` sur `spi.cpp`, `sdcard.cpp`, `spi_sd_test.cpp` : **OK**.
- Test standalone compilé et exécuté : `g++ -std=c++17 -O2 -I src -I src/cpu tests/spi_sd_test.cpp src/cpu/spi.cpp src/peripheral/sdcard.cpp -o /tmp/op1-spi-sd-test && /tmp/op1-spi-sd-test` → **`spi_sd_test OK`** (init CMD0/8/55/ACMD41/CMD16, lecture bloc 0, écriture bloc 1 relue en mémoire).

## Limites assumées

- Base `0xFFC00400` = SPI0 BF52x **à confirmer datasheet** ; routage CS simplifié (un seul périphérique SD) ; pas d’IRQ SPI modélisée (polling) ; pas de DMA SPI ; modèle SD volontaire minimal, pas une spec complète.
- Le boot réel avec image FAT (`OP1EMU_SD_IMAGE=...`) et le test CMake dans le build complet restent à faire dans une **copie jetable** d’`op1emu`, jamais dans l’upstream.

## Prochaines étapes

1. Copier `op1emu` HEAD ailleurs, `git apply` le patch, lancer `ctest -R op1-spi-sd-test` puis le build complet.
2. Boot R246 émulé avec `OP1EMU_SD_IMAGE` pointant vers une image FAT16 créée par `tools/proto_spi_sd.py`, monter `/sd`, lire un fichier.
3. Porter le driver en C/Blackfin côté firmware ( branche d’étude ), tests unitaires, revue, puis seulement exploration hardware.

## Phase 3B — zéro conflit avec l’état courant d’`op1emu` (2027-01-01)

Le patch initial était généré contre `op1emu` HEAD pristine. Pour éviter tout conflit avec les modifications locales courantes (`dtest`, etc.), un second patch a été régénéré contre un **snapshot de l’arbre de travail courant** d’`op1emu` :

- `patches/op1emu-spi-sd-20270101.working-tree.patch` : s’applique avec `git apply --check` sur un snapshot frais de l’état courant d’`op1emu` → **OK, aucun conflit** (les ajouts `dtest` et `SPI/SD` coexistent).
- Build réel dans une copie jetable `/tmp/op1emu-run` (upstream inchangé) :
  - `cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release -DBUILD_TESTING=OFF -DOP1_BUILD_HEADLESS_TESTS=ON -DOP1_BUILD_DMA_TESTS=OFF -DOP1_MIMALLOC=ON -DLLVM_DIR=/usr/lib/cmake/llvm -DFETCHCONTENT_BASE_DIR=/tmp/op1emu-fetchdeps -DFETCHCONTENT_FULLY_DISCONNECTED=ON`
  - `cmake --build build --target op1-spi-sd-test op1-register-test op1-dtest-test -j4` → **OK**
  - `ctest --test-dir build -R 'op1-spi-sd-test|op1-register-test|op1-dtest-test' --output-on-failure` → **100% tests passed out of 3** (`op1-spi-sd-test`, `op1-register-test`, `op1-dtest-test`).
- Conclusion : le patch SPI/SD ne casse pas les tests existants dans la copie; à appliquer uniquement dans une copie jetable, jamais dans l’upstream.
