#!/bin/sh
# Build del sito con la versione del design scelta da `rev` in config.toml.
# Uso: sh build.sh [opzioni di hugo]   (es. sh build.sh --gc --minify -b "$URL")
set -eu
cd "$(dirname "$0")"

rev=$(sed -n 's/^rev[[:space:]]*=[[:space:]]*"\([^"]*\)".*/\1/p' config.toml | head -n 1)

case "$rev" in
  v2) config=config.v2.toml ;;
  v1) config=config.toml ;;
  *)  echo "build.sh: rev in config.toml deve essere \"v1\" o \"v2\" (trovato: \"$rev\")" >&2
      exit 1 ;;
esac

echo "build.sh: design $rev ($config)"
exec hugo --config "$config" "$@"
