# Phase 5 — build émulateur patché + SD virtuelle branchée (2027-01-01)

Toujours **sans toucher l’upstream** : tout est fait dans la copie jetable `/tmp/op1emu-run` (snapshot de l’arbre courant + `patches/op1emu-spi-sd-20270101.working-tree.patch`).

## Build

- `cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release -DBUILD_TESTING=OFF -DOP1_BUILD_HEADLESS_TESTS=ON -DOP1_BUILD_DMA_TESTS=OFF -DOP1_MIMALLOC=ON -DLLVM_DIR=/usr/lib/cmake/llvm -DFETCHCONTENT_BASE_DIR=/tmp/op1emu-fetchdeps -DFETCHCONTENT_FULLY_DISCONNECTED=ON`
- `cmake --build build --target op1emu op1-headless-test op1-spi-sd-test op1-register-test op1-dtest-test -j4` → **OK**, binaires construits (`build/op1emu` 5,7 Mo, `build/op1-headless-test`, etc.).

## Tests

- `ctest --test-dir build -R 'op1-spi-sd-test|op1-headless-test|op1-register-test|op1-dtest-test' --output-on-failure` → **100% tests passed out of 4**.
- `OP1EMU_SD_IMAGE=/tmp/op1-sd.img ./build/op1-headless-test` → **OK** (`Headless frontend and CPU input integration tests passed`), donc brancher la SD virtuelle via `OP1EMU_SD_IMAGE` ne casse pas l’intégration headless.
- Image SD générée par `tools/proto_spi_sd.make_sd_image_layout('/tmp/op1-sd.img', 32)` (FAT16 32 Mo + README).

## Interprétation honnête

- Le patch SPI/SD **ne casse pas** le build ni les tests headless d’`op1emu`.
- Le firmware **stock R246 ne montera pas `/sd` tout seul** : il n’a pas de driver SD. Le montage `/sd` + routage `REC` arriveront quand on intégrera `firmware/sdspi/*` dans le firmware (fs_front/FatFs + registres SPI0), puis compilation `bfin-elf-gcc`.
- Aucun dump NAND/OTP/bootrom/clé n’a été copié, affiché ou modifié ici.
