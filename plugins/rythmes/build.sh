#!/usr/bin/env bash
# rythmes — deux vérifications, aucune ne touche la machine :
#   ./build.sh test    compile et exécute les tests de la grille sur l'hôte (gcc natif)
#   ./build.sh check   vérifie la syntaxe du plugin contre les en-têtes du SDK (32 bits)
#
# Le SDK se trouve par défaut dans repos/hundekraft-3.3.3-src/ext/kennel/synth_sdk du
# projet OP-1 ; passer un autre chemin en second argument.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
project="$(cd "$here/../../.." && pwd)"
sdk="${2:-$project/repos/hundekraft-3.3.3-src/ext/kennel/synth_sdk}"
sources=(rythmes_grid.c rythmes_grid_test.c)

case "${1:-}" in
test)
    cd "$here"
    gcc -std=c11 -Wall -Wextra -Werror -O1 -o rythmes_grid_test.exe "${sources[@]}"
    ./rythmes_grid_test.exe
    ;;
check)
    [ -f "$sdk/op1_feature_seq.h" ] || { echo "SDK introuvable : $sdk" >&2; exit 2; }
    # Les sources vivent hors du SDK : on les copie à l'emplacement que le packer attend,
    # dans l'arbre extrait (jamais dans le dépôt du SDK).
    mkdir -p "$sdk/plugins/rythmes"
    cp "$here"/*.c "$here"/*.h "$here"/*.svg "$here"/plugin.json "$sdk/plugins/rythmes/"
    # -m32 : la vtable du player est un tableau de uint32_t d'adresses, comme sur le Blackfin.
    gcc -m32 -std=gnu11 -Wall -Wextra -Werror \
        -Wno-int-to-pointer-cast -Wno-pointer-to-int-cast \
        -fsyntax-only "$sdk/plugins/rythmes/rythmes.c"
    echo "syntaxe du plugin : conforme aux en-têtes du SDK"
    ;;
*)
    echo "usage : $0 test|check [chemin du synth_sdk]" >&2
    exit 2
    ;;
esac
