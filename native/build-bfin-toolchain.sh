#!/usr/bin/env bash
# Construit la chaîne croisée bfin-elf exigée par tools/build_az_drive.py :
#   binutils 2.42 + GCC 13.3.0, --target=bfin-elf, C seulement, libgcc seulement.
#
# Vérifié le 2026-12-30 sur Debian 13 (GCC hôte 14.2) : binutils 1 min, GCC 9 min.
# AUCUN patch n'est nécessaire : contrairement à une idée répandue, GCC 13.3.0
# configure et compile encore pour bfin-elf. Seules les archives sont épinglées.
#
# Prérequis hôte : gcc, g++, make, tar, xz-utils, bzip2, gzip.
# Aucune bibliothèque de développement n'est requise : GMP/MPFR/MPC/ISL sont
# construits dans l'arbre GCC depuis les archives fournies (pas de téléchargement).
# m4 est en revanche indispensable à GMP : il est construit ici s'il manque.
#
# Variables:
#   ARCHIVES_DIR  dossier des archives (défaut <repo>/.cache/toolchain-src)
#   PREFIX_DIR    préfixe d'installation (défaut <repo>/.cache/toolchain)
#   JOBS          parallélisme (défaut nproc)
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ARCHIVES_DIR="${ARCHIVES_DIR:-$PROJECT_ROOT/.cache/toolchain-src}"
PREFIX_DIR="${PREFIX_DIR:-$PROJECT_ROOT/.cache/toolchain}"
WORK="${WORK:-$PROJECT_ROOT/.cache/toolchain-work}"
JOBS="${JOBS:-$(nproc 2>/dev/null || echo 4)}"
TARGET=bfin-elf

BINUTILS_VERSION=2.42
BINUTILS_SHA256=f6e4d41fd5fc778b06b7891457b3620da5ecea1006c6a4a41ae998109f85a800
GCC_VERSION=13.3.0
GCC_SHA256=0845e9621c9543a13f484e94584a49ffc0129970e9914624235fc1d061a0c083
M4_VERSION=1.4.19

GNU_MIRROR="${GNU_MIRROR:-https://ftp.gnu.org/gnu}"

# makeinfo absent : les Makefiles de binutils ÉCRASENT la variable d'environnement,
# un simple `export MAKEINFO=true` ne suffit pas (échec "doc/bfd.info: Error 127").
# Il faut la passer sur la ligne de commande de make. Voir docs/TOOLCHAIN.md.
export MAKEINFO=true

sha256() { sha256sum "$1" | cut -d' ' -f1; }

fetch() {  # url fichier sha_attendu
  local url="$1" file="$2" want="$3"
  if [ ! -f "$file" ]; then
    echo "téléchargement $url"
    curl -fL --retry 4 --retry-delay 2 -o "$file.part" "$url"
    mv "$file.part" "$file"
  fi
  local got; got="$(sha256 "$file")"
  if [ "$got" != "$want" ]; then
    echo "SHA-256 inattendu pour $file : $got" >&2
    exit 1
  fi
  echo "SHA-256 OK : $(basename "$file")"
}

mkdir -p "$ARCHIVES_DIR" "$WORK" "$PREFIX_DIR"

BIN_PREFIX="$PREFIX_DIR/bfin"
GCC_PREFIX="$PREFIX_DIR/bfin-gcc"
LIBGCC="$GCC_PREFIX/lib/gcc/$TARGET/$GCC_VERSION/libgcc.a"

fetch "$GNU_MIRROR/binutils/binutils-$BINUTILS_VERSION.tar.xz" \
      "$ARCHIVES_DIR/binutils-$BINUTILS_VERSION.tar.xz" "$BINUTILS_SHA256"
fetch "$GNU_MIRROR/gcc/gcc-$GCC_VERSION/gcc-$GCC_VERSION.tar.xz" \
      "$ARCHIVES_DIR/gcc-$GCC_VERSION.tar.xz" "$GCC_SHA256"

for prereq in gmp-6.2.1.tar.bz2 mpfr-4.1.0.tar.bz2 mpc-1.2.1.tar.gz isl-0.24.tar.bz2; do
  if [ ! -f "$ARCHIVES_DIR/$prereq" ]; then
    echo "archive de prérequis absente: $ARCHIVES_DIR/$prereq" >&2
    echo "la récupérer depuis https://gcc.gnu.org/pub/gcc/infrastructure/$prereq" >&2
    exit 1
  fi
done

# m4 : requis par GMP, absent de certains systèmes minimaux (Debian minimal, par ex.).
# Construit localement plutôt que d'exiger un paquet système.
if ! command -v m4 >/dev/null 2>&1 && [ ! -x "$PREFIX_DIR/host/bin/m4" ]; then
  if [ ! -f "$ARCHIVES_DIR/m4-$M4_VERSION.tar.xz" ]; then
    echo "m4 absent et archive absente: $ARCHIVES_DIR/m4-$M4_VERSION.tar.xz" >&2
    echo "la récupérer depuis $GNU_MIRROR/m4/m4-$M4_VERSION.tar.xz puis relancer." >&2
    exit 1
  fi
  echo "== m4 $M4_VERSION (construit localement)"
  tar -C "$WORK" -xf "$ARCHIVES_DIR/m4-$M4_VERSION.tar.xz"
  ( cd "$WORK/m4-$M4_VERSION" && ./configure --prefix="$PREFIX_DIR/host" -q \
      && make -j"$JOBS" >/dev/null && make install >/dev/null )
fi
export PATH="$PREFIX_DIR/host/bin:$PATH"

if [ -x "$BIN_PREFIX/bin/$TARGET-ld" ] && [ -x "$BIN_PREFIX/bin/$TARGET-as" ]; then
  echo "binutils déjà construit"
else
  echo "== binutils $BINUTILS_VERSION"
  rm -rf "$WORK/binutils-$BINUTILS_VERSION" "$WORK/build-binutils" "$BIN_PREFIX"
  tar -C "$WORK" -xf "$ARCHIVES_DIR/binutils-$BINUTILS_VERSION.tar.xz"
  mkdir -p "$WORK/build-binutils"
  cd "$WORK/build-binutils"
  "../binutils-$BINUTILS_VERSION/configure" --target="$TARGET" --prefix="$BIN_PREFIX" \
      --disable-nls --disable-werror --disable-gdb --disable-sim --disable-gprofng --disable-docs
  make -j"$JOBS" MAKEINFO=true
  make install MAKEINFO=true
  echo "== binutils terminé"
fi

if [ -x "$GCC_PREFIX/bin/$TARGET-gcc" ] && [ -f "$LIBGCC" ]; then
  echo "gcc déjà construit"
else
  echo "== gcc $GCC_VERSION"
  export PATH="$BIN_PREFIX/bin:$PATH"
  rm -rf "$WORK/gcc-$GCC_VERSION" "$WORK/build-gcc" "$GCC_PREFIX"
  tar -C "$WORK" -xf "$ARCHIVES_DIR/gcc-$GCC_VERSION.tar.xz"
  cp "$ARCHIVES_DIR"/gmp-6.2.1.tar.bz2 "$ARCHIVES_DIR"/mpfr-4.1.0.tar.bz2 \
     "$ARCHIVES_DIR"/mpc-1.2.1.tar.gz "$ARCHIVES_DIR"/isl-0.24.tar.bz2 \
     "$WORK/gcc-$GCC_VERSION/"
  # les archives sont déjà là : download_prerequisites ne télécharge rien et vérifie leurs sommes
  ( cd "$WORK/gcc-$GCC_VERSION" && ./contrib/download_prerequisites 2>&1 | tail -n 5 )
  mkdir -p "$WORK/build-gcc"
  cd "$WORK/build-gcc"
  "../gcc-$GCC_VERSION/configure" --target="$TARGET" --prefix="$GCC_PREFIX" \
      --with-as="$BIN_PREFIX/bin/$TARGET-as" --with-ld="$BIN_PREFIX/bin/$TARGET-ld" \
      --enable-languages=c --without-headers --with-newlib \
      --disable-nls --disable-shared --disable-threads --disable-multilib --disable-bootstrap \
      --disable-libssp --disable-libquadmath --disable-libgomp --disable-libatomic --disable-libsanitizer \
      --disable-libstdcxx --disable-lto --disable-plugin
  make -j"$JOBS" all-gcc MAKEINFO=true
  make install-gcc MAKEINFO=true
  make -j"$JOBS" all-target-libgcc
  make install-target-libgcc
  echo "== gcc terminé"
fi

echo "=== chaîne prête: $PREFIX_DIR ==="
"$GCC_PREFIX/bin/$TARGET-gcc" --version | head -n 1
"$GCC_PREFIX/bin/$TARGET-gcc" -dumpmachine
"$GCC_PREFIX/bin/$TARGET-gcc" -dumpfullversion
"$BIN_PREFIX/bin/$TARGET-ld" --version | head -n 1
test -f "$LIBGCC" && echo "libgcc: $LIBGCC"
