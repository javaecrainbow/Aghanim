#!/usr/bin/env bash
# Builds the macOS desktop package (DMG + ZIP) and reviews it: disk image, binary architectures,
# bundle metadata, code signature, Gatekeeper, checksums, and a packaged launch smoke test.
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: scripts/build-macos.sh [options]

  --arch arm64|x64|universal   Target architecture (default: arm64)
  --out DIR                    Output directory (default: release/macos-<arch>)
  --version X.Y.Z              Override the stamped app version (default: apps/desktop/package.json)
  --signed                     Sign and notarize with the Developer ID credentials in the environment
  --skip-install               Do not run pnpm install
  --skip-build                 Reuse existing dist output instead of rebuilding the bundles
  --skip-smoke                 Skip launching the packaged app
  --force                      Overwrite an existing DMG for this arch in the output directory
  -h, --help                   Show this help
EOF
}

ARCH=arm64 OUT="" VERSION="" SIGNED="" SKIP_INSTALL="" SKIP_BUILD="" SKIP_SMOKE="" FORCE=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --arch) ARCH="${2:?--arch needs a value}"; shift 2 ;;
    --out) OUT="${2:?--out needs a value}"; shift 2 ;;
    --version) VERSION="${2:?--version needs a value}"; shift 2 ;;
    --signed) SIGNED=1; shift ;;
    --skip-install) SKIP_INSTALL=1; shift ;;
    --skip-build) SKIP_BUILD=1; shift ;;
    --skip-smoke) SKIP_SMOKE=1; shift ;;
    --force) FORCE=1; shift ;;
    -h | --help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage >&2; exit 2 ;;
  esac
done
case "$ARCH" in arm64 | x64 | universal) ;; *) echo "--arch must be arm64, x64 or universal" >&2; exit 2 ;; esac
[[ "$(uname -s)" == Darwin ]] || { echo "macOS packages must be built on macOS." >&2; exit 1; }

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
OUT="$(mkdir -p "${OUT:-release/macos-$ARCH}" && cd "${OUT:-release/macos-$ARCH}" && pwd)"

step() { printf '\n==> %s\n' "$*"; }
fail() { printf 'FAIL: %s\n' "$*" >&2; exit 1; }

WORK="" PNPM_SHIM=""
cleanup() {
  if [[ -n "$WORK" ]]; then
    hdiutil detach "$WORK/mount" -quiet 2>/dev/null || true
    rm -rf "$WORK"
  fi
  [[ -z "$PNPM_SHIM" ]] || rm -rf "$PNPM_SHIM"
}
trap cleanup EXIT

step "Node"
NODE_VERSION="$(sed -n 's/.*"node": *"\([0-9.]*\)".*/\1/p' package.json | head -n 1)"
if [[ "$(node -v 2>/dev/null)" != "v$NODE_VERSION" ]]; then
  NVM_NODE="$HOME/.nvm/versions/node/v$NODE_VERSION/bin"
  [[ -x "$NVM_NODE/node" ]] || fail "Node $NODE_VERSION is required (package.json engines); install it or use vp."
  export PATH="$NVM_NODE:$PATH"
fi
export PATH="$ROOT/node_modules/.bin:$PATH"
echo "node $(node -v)"

# vp shells out to `pnpm`; a global pnpm installed under another Node often fails to start.
PNPM_VERSION="$(sed -n 's/.*"packageManager": *"pnpm@\([0-9.]*\)".*/\1/p' package.json)"
if [[ "$(pnpm --version 2>/dev/null)" != "$PNPM_VERSION" ]]; then
  PNPM_SHIM="$(mktemp -d "${TMPDIR:-/tmp}/aghanim-pnpm.XXXXXX")"
  printf '#!/bin/sh\nexec npx -y "pnpm@%s" "$@"\n' "$PNPM_VERSION" >"$PNPM_SHIM/pnpm"
  chmod +x "$PNPM_SHIM/pnpm"
  export PATH="$PNPM_SHIM:$PATH"
fi
echo "pnpm $(pnpm --version)"

if [[ -z "$FORCE" ]] && compgen -G "$OUT/*-$ARCH.dmg" >/dev/null; then
  fail "$OUT already has a $ARCH DMG. Pass --force to overwrite or --out for another directory."
fi

if [[ -z "$SKIP_INSTALL" ]]; then
  step "Install dependencies"
  pnpm install --frozen-lockfile
fi

step "Build $ARCH DMG into $OUT"
BUILD_ARGS=(--platform mac --target dmg --arch "$ARCH" --output-dir "$OUT")
[[ -n "$VERSION" ]] && BUILD_ARGS+=(--build-version "$VERSION")
[[ -n "$SIGNED" ]] && BUILD_ARGS+=(--signed)
[[ -n "$SKIP_BUILD" ]] && BUILD_ARGS+=(--skip-build)
node scripts/build-desktop-artifact.ts "${BUILD_ARGS[@]}"

DMG="$(ls -t "$OUT"/*-"$ARCH".dmg 2>/dev/null | head -n 1)"
[[ -n "$DMG" ]] || fail "No $ARCH DMG found in $OUT."

step "Verify disk image"
hdiutil verify "$DMG"

WORK="$(mktemp -d "${TMPDIR:-/tmp}/aghanim-macos-review.XXXXXX")"
MOUNT="$WORK/mount"
mkdir -p "$MOUNT"
hdiutil attach "$DMG" -nobrowse -readonly -noautoopen -mountpoint "$MOUNT" -quiet
APP_IN_DMG="$(find "$MOUNT" -maxdepth 1 -name '*.app' -print -quit)"
[[ -n "$APP_IN_DMG" ]] || fail "The DMG contains no .app bundle."
APP="$WORK/$(basename "$APP_IN_DMG")"
ditto "$APP_IN_DMG" "$APP"
hdiutil detach "$MOUNT" -quiet

step "Bundle metadata"
plist() { /usr/libexec/PlistBuddy -c "Print :$1" "$APP/Contents/Info.plist" 2>/dev/null || echo "-"; }
EXECUTABLE="$APP/Contents/MacOS/$(plist CFBundleExecutable)"
printf '%-18s %s\n' Name "$(plist CFBundleName)" "Bundle ID" "$(plist CFBundleIdentifier)" \
  Version "$(plist CFBundleShortVersionString)" "Minimum macOS" "$(plist LSMinimumSystemVersion)"
[[ -f "$APP/Contents/Resources/app.asar" ]] || fail "app.asar is missing."
du -sh "$APP" | awk '{print "App size          " $1}'

step "Architectures"
case "$ARCH" in arm64) WANT=(arm64) ;; x64) WANT=(x86_64) ;; universal) WANT=(arm64 x86_64) ;; esac
echo "Main executable: $(lipo -archs "$EXECUTABLE")"
MACHO=0 MISMATCH=0
while IFS= read -r -d '' file; do
  archs="$(lipo -archs "$file" 2>/dev/null)" || continue
  MACHO=$((MACHO + 1))
  for want in "${WANT[@]}"; do
    if [[ " $archs " != *" $want "* ]]; then
      MISMATCH=$((MISMATCH + 1))
      echo "  missing $want: ${file#"$APP/"} ($archs)"
      break
    fi
  done
done < <(find "$APP" -type f \( -perm -u+x -o -name '*.node' -o -name '*.dylib' \) -print0)
echo "Mach-O files checked: $MACHO, missing ${WANT[*]}: $MISMATCH"
[[ "$MISMATCH" -eq 0 ]] || fail "Some binaries are not built for ${WANT[*]}."

step "Code signature"
codesign --verify --deep --strict "$APP" && echo "Signature is valid."
codesign -dv "$APP" 2>&1 | grep -E '^(Authority|Signature|TeamIdentifier)=' | head -n 3 || true
if spctl --assess --type execute "$APP" 2>/dev/null; then
  echo "Gatekeeper: accepted"
else
  echo "Gatekeeper: rejected (expected for an unsigned local build; open it once with right-click > Open)"
fi

step "Checksums"
(
  cd "$OUT"
  shopt -s nullglob
  packages=(*-"$ARCH".dmg *-"$ARCH".zip)
  shasum -a 256 -- "${packages[@]}" | tee "SHA256SUMS-$ARCH.txt"
)

if [[ -z "$SKIP_SMOKE" ]]; then
  step "Launch smoke test"
  # A separate profile keeps this launch out of a running copy's single-instance lock and data.
  T3CODE_DESKTOP_USER_DATA_DIR="$WORK/profile" \
    node scripts/smoke-desktop-app.ts --executable "$EXECUTABLE" --artifacts-dir "$OUT/launch-check"
fi

step "Done"
ls -lh "$OUT" | grep -E "\-$ARCH\.(dmg|zip)$|SHA256SUMS-$ARCH" || true
