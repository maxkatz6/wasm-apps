#!/bin/bash
# Patches a private NuGet cache so the .NET 12 alpha NativeAOT packages can link a browser app. Do not use your global cache.
# The targets come from dotnet/runtime commit d5ed04a01c6, which is newer than the packages.
# usage: prepare.sh <dotnet/runtime clone> <nuget packages dir> <.NET 12 SDK dir>
set -e
here="$(cd "$(dirname "$0")" && pwd)"
rev=d5ed04a01c60ce6589c771935d0212bdfcbf0670
version=12.0.0-alpha.1.26616.117
build="$2/microsoft.dotnet.ilcompiler/$version/build"
native="$2/microsoft.netcore.app.runtime.nativeaot.browser-wasm/$version/runtimes/browser-wasm/native"
show() { git -C "$1" show "$rev:$2"; }
for f in Microsoft.NETCore.Native.Wasm.targets Microsoft.NETCore.Native.Browser.js; do
  show "$1" "src/coreclr/nativeaot/BuildIntegration/$f" > "$build/$f"
done
show "$1" src/wasm/browser/build/BrowserWasmApp.Native.targets > "$build/BrowserWasmApp.Native.targets"

# The browser host object is missing from the runtime pack.
work="$here/obj/prepare"; mkdir -p "$work"
show "$1" src/coreclr/nativeaot/Bootstrap/browserhost/browserhost.cpp > "$work/browserhost.cpp"
packs="$3/packs"
sdk=$(echo "$packs"/Microsoft.NET.Runtime.Emscripten.*.Sdk.*/*/tools)
export DOTNET_EMSCRIPTEN_LLVM_ROOT="$(cygpath -m "$sdk/bin")" DOTNET_EMSCRIPTEN_BINARYEN_ROOT="$(cygpath -m "$sdk")"
export DOTNET_EMSCRIPTEN_NODE_JS="$(cygpath -m "$(echo "$packs"/Microsoft.NET.Runtime.Emscripten.*.Node.*/*/tools/bin/node.exe)")"
export EMSDK_PYTHON="$(cygpath -w "$(echo "$packs"/Microsoft.NET.Runtime.Emscripten.*.Python.*/*/tools/python.exe)")"
export EM_FROZEN_CACHE=1 EM_CACHE="$(cygpath -m "$(echo "$packs"/Microsoft.NET.Runtime.Emscripten.*.Cache.*/*/tools/emscripten/cache)")"
"$sdk/emscripten/em++.bat" -c -O2 "$(cygpath -m "$work/browserhost.cpp")" -o "$(cygpath -m "$native/libbrowserhost.o")"

"$3/dotnet.exe" run --project "$here/../tools/patch-corelib" -- "$(cygpath -m "$native/System.Private.CoreLib.dll")"
