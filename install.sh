#!/bin/sh
# One-command installer for the secrets-api-safety Agent Skill on macOS / Linux (Codex, user scope).
# Usage: curl -fsSL https://raw.githubusercontent.com/benjaminwng/secrets-api-safety/main/install.sh | bash
# Downloads the public GitHub archive (git is NOT required) and copies the skill into ~/.agents/skills.
set -eu

ZIP_URL="https://codeload.github.com/benjaminwng/secrets-api-safety/zip/refs/heads/main"
TARGET="${HOME}/.agents/skills/secrets-api-safety"

TMP="$(mktemp -d 2>/dev/null || mktemp -d -t secrets-api-safety)"
cleanup() { rm -rf "$TMP"; }
trap cleanup EXIT HUP INT TERM

echo "Downloading secrets-api-safety ..."
if command -v curl >/dev/null 2>&1; then
  curl -fsSL "$ZIP_URL" -o "$TMP/skill.zip"
elif command -v wget >/dev/null 2>&1; then
  wget -q "$ZIP_URL" -O "$TMP/skill.zip"
else
  echo "Install failed: curl or wget is required." >&2
  exit 1
fi

echo "Installing ..."
if command -v unzip >/dev/null 2>&1; then
  unzip -q "$TMP/skill.zip" -d "$TMP/extract"
else
  echo "Install failed: unzip is required." >&2
  exit 1
fi

SRC="$TMP/extract/secrets-api-safety-main"
if [ ! -f "$SRC/SKILL.md" ]; then
  echo "Install failed: SKILL.md not found in the downloaded archive." >&2
  exit 1
fi

mkdir -p "$TARGET"
cp -R "$SRC"/. "$TARGET"/

if [ ! -f "$TARGET/SKILL.md" ]; then
  echo "Install failed: SKILL.md not found after copy." >&2
  exit 1
fi

echo ""
echo "Installed secrets-api-safety to: $TARGET"
echo "Open a NEW Codex session to use it."
