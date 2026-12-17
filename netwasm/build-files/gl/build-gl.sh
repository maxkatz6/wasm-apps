#!/usr/bin/env bash
# Builds libavaloniagl.a and avalonia-gl.mjs in the current directory. Needs emcc and llvm-ar on PATH.
# usage: build-gl.sh <emscripten-sysroot-lib-dir>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"

emcc "$here/glue.c" -Oz -c -o glue.o
cp "$1/libGL-webgl2-getprocaddr.a" libavaloniagl.a
llvm-ar rs libavaloniagl.a glue.o

# A dummy module that references every GL function makes Emscripten emit its whole WebGL library.
{
  sed 's/.*/extern void &(void);/' "$here/glnames.txt"
  echo '__attribute__((used,visibility("default"))) void* const refs[] = {'
  sed 's/$/,/' "$here/glnames.txt"
  echo '};'
  echo '__attribute__((used,visibility("default"))) void* ref(int i){return refs[i];}'
} > refs.c
emcc refs.c -o avalonia-gl.mjs -O2 -Wno-incompatible-library-redeclaration \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=web -sMIN_WEBGL_VERSION=1 -sMAX_WEBGL_VERSION=2 \
  -sALLOW_MEMORY_GROWTH=1 -sEXPORTED_RUNTIME_METHODS=GL -sINCOMING_MODULE_JS_API=instantiateWasm \
  --post-js "$here/post.js" --no-entry -sERROR_ON_UNDEFINED_SYMBOLS=0
