#!/bin/bash
# Extracts the Avalonia.Browser sources that the nativeaot-llvm and netwasm builds compile themselves.
# usage: prepare.sh <avalonia clone> <version>
set -e
cd "$(dirname "$0")"
for dir in "$2" "$2-netwasm"; do
  rm -rf "src/$dir"; mkdir -p "src/$dir"
  git -C "$1" -c core.autocrlf=false archive "$2" src/Browser/Avalonia.Browser src/Shared/RawEventGrouping.cs build/avalonia.snk | tar -x -C "src/$dir"
  rm -rf "src/$dir"/src/Browser/Avalonia.Browser/{webapp,build,native,staticwebassets}
done
# The patches use LF line endings.
find "src/$2-netwasm" -name '*.cs' -exec sed -i 's/\r$//' {} +
patch -d "src/$2-netwasm" -p1 --binary --no-backup-if-mismatch < "netwasm-$2.patch"
