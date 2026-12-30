#!/usr/bin/env bash
# Construit qemu-system-bfin à partir de la branche bfin épinglée de vapier/qemu,
# avec le patch OP-1 de ce dépôt. Deux modes :
#
#   en ligne  : clone git + checkout du commit épinglé (comportement historique)
#   hors-ligne: QEMU_SRC_ARCHIVE=<tarball codeload> et SUBPROJECTS_DIR=<dossier>
#               (machine sans git ni réseau, vérifié sur Debian 13 le 2026-12-30)
#
# Variables:
#   QEMU_SRC_ARCHIVE      archive https://codeload.github.com/vapier/qemu/tar.gz/<commit>
#   SUBPROJECTS_DIR       dossier contenant keycodemapdb/, slirp/, berkeley-softfloat-3/
#   OP1_SKIP_QEMU_TESTS=1 ne pas construire tests/ (tests/fp exige un softfloat avec meson.build)
#   OP1_CONFIGURE_ONLY=1  s'arrêter après ./configure (vérification de recette, sans compilation)
#   OP1_CONFIGURE_ARGS    arguments supplémentaires passés à ./configure
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
QEMU_COMMIT="ae8fe9a85080fab503230411af068507af91a36c"
QEMU_SRC_DIR="${QEMU_SRC_DIR:-$PROJECT_ROOT/.cache/qemu-bfin}"
PATCH_FILE="$PROJECT_ROOT/native/patches/qemu-op1-bf524.patch"
QEMU_SRC_ARCHIVE="${QEMU_SRC_ARCHIVE:-}"
SUBPROJECTS_DIR="${SUBPROJECTS_DIR:-}"
SKIP_TESTS="${OP1_SKIP_QEMU_TESTS:-0}"
CONFIGURE_ONLY="${OP1_CONFIGURE_ONLY:-0}"
EXTRA_CONFIGURE_ARGS="${OP1_CONFIGURE_ARGS:-}"

for command_name in python3 ninja cc pkg-config; do
  if ! command -v "$command_name" >/dev/null 2>&1; then
    echo "Dépendance absente: $command_name" >&2
    exit 1
  fi
done

if [ -n "$QEMU_SRC_ARCHIVE" ]; then
  # Mode hors-ligne : aucune dépendance à git ni au réseau.
  if [ ! -d "$QEMU_SRC_DIR" ]; then
    mkdir -p "$QEMU_SRC_DIR"
    tar -C "$QEMU_SRC_DIR" -xzf "$QEMU_SRC_ARCHIVE" --strip-components=1
  fi
else
  if ! command -v git >/dev/null 2>&1; then
    echo "git absent : fournir QEMU_SRC_ARCHIVE pour un poste isolé." >&2
    exit 1
  fi
  if [ ! -d "$QEMU_SRC_DIR/.git" ]; then
    mkdir -p "$(dirname "$QEMU_SRC_DIR")"
    git clone https://github.com/vapier/qemu.git "$QEMU_SRC_DIR"
  fi
  git -C "$QEMU_SRC_DIR" fetch origin bfin
  git -C "$QEMU_SRC_DIR" checkout --detach "$QEMU_COMMIT"
fi

# Sous-projets : meson les télécharge par git. Sur un poste isolé il faut les fournir.
if [ -n "$SUBPROJECTS_DIR" ]; then
  for subproject in keycodemapdb slirp berkeley-softfloat-3; do
    if [ -d "$SUBPROJECTS_DIR/$subproject" ]; then
      rm -rf "$QEMU_SRC_DIR/subprojects/$subproject"
      cp -a "$SUBPROJECTS_DIR/$subproject" "$QEMU_SRC_DIR/subprojects/$subproject"
    fi
  done
fi

if [ -d "$QEMU_SRC_DIR/.git" ]; then
  if git -C "$QEMU_SRC_DIR" apply --check "$PATCH_FILE" 2>/dev/null; then
    git -C "$QEMU_SRC_DIR" apply "$PATCH_FILE"
  elif ! git -C "$QEMU_SRC_DIR" apply --reverse --check "$PATCH_FILE" 2>/dev/null; then
    echo "Le patch OP-1 ne correspond pas à la révision QEMU épinglée." >&2
    exit 1
  fi
else
  # pas de dépôt git (source extraite d'une archive) : on passe par GNU patch
  if patch --dry-run -p1 -d "$QEMU_SRC_DIR" -i "$PATCH_FILE" >/dev/null 2>&1; then
    patch -p1 -d "$QEMU_SRC_DIR" -i "$PATCH_FILE" >/dev/null
  elif ! patch --reverse --dry-run -p1 -d "$QEMU_SRC_DIR" -i "$PATCH_FILE" >/dev/null 2>&1; then
    echo "Le patch OP-1 ne correspond pas à la révision QEMU épinglée." >&2
    exit 1
  fi
fi

if [ "$SKIP_TESTS" = "1" ]; then
  # tests/fp tire berkeley-softfloat-3 ; sans meson.build amont la configuration échoue.
  # L'émulateur bfin n'en dépend pas : on neutralise l'inclusion, de façon idempotente.
  sed -i "s|^subdir('tests')$|# subdir('tests')  # neutralisé par build-qemu-bfin.sh (OP1_SKIP_QEMU_TESTS=1)|; \
          s|^subdir('tests/qtest/libqos')$|# subdir('tests/qtest/libqos')|; \
          s|^subdir('tests/qtest/fuzz')$|# subdir('tests/qtest/fuzz')|" "$QEMU_SRC_DIR/meson.build"
fi

cd "$QEMU_SRC_DIR"
# shellcheck disable=SC2086
./configure --target-list=bfin-softmmu --disable-werror --disable-docs ${EXTRA_CONFIGURE_ARGS}

if [ "$CONFIGURE_ONLY" = "1" ]; then
  echo "Configuration réussie (OP1_CONFIGURE_ONLY=1) : pas de compilation."
  exit 0
fi

ninja -C build qemu-system-bfin

echo "Moteur construit: $QEMU_SRC_DIR/build/qemu-system-bfin"
