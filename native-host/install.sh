#!/usr/bin/env bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOST_SCRIPT="$SCRIPT_DIR/host.py"
MANIFEST_TEMPLATE="$SCRIPT_DIR/com.ytdownloader.host.json"

# Detect Chrome native messaging host directory
if [[ "$OSTYPE" == "darwin"* ]]; then
  HOSTS_DIR="$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts"
else
  HOSTS_DIR="$HOME/.config/google-chrome/NativeMessagingHosts"
fi

mkdir -p "$HOSTS_DIR"

echo ""
echo "YT Downloader — Native Host Setup"
echo "===================================="
echo ""
echo "1. Load the extension in Chrome (chrome://extensions → Load unpacked → select extension/)"
echo "2. Copy your Extension ID from the extensions page"
echo ""
read -p "Paste your Extension ID here: " EXTENSION_ID

if [[ -z "$EXTENSION_ID" ]]; then
  echo "Error: Extension ID cannot be empty."
  exit 1
fi

# Make host.py executable
chmod +x "$HOST_SCRIPT"

# Write native messaging manifest
MANIFEST_PATH="$HOSTS_DIR/com.ytdownloader.host.json"
sed \
  -e "s|__HOST_PATH__|$HOST_SCRIPT|g" \
  -e "s|__EXTENSION_ID__|$EXTENSION_ID|g" \
  "$MANIFEST_TEMPLATE" > "$MANIFEST_PATH"

echo ""
echo "✓ Native host registered at: $MANIFEST_PATH"
echo ""
echo "Checking dependencies..."

if ! command -v yt-dlp &>/dev/null; then
  echo "⚠  yt-dlp not found. Install with: pip install yt-dlp"
else
  echo "✓ yt-dlp found: $(yt-dlp --version)"
fi

if ! command -v ffmpeg &>/dev/null; then
  echo "⚠  ffmpeg not found. Install with: brew install ffmpeg"
else
  echo "✓ ffmpeg found: $(ffmpeg -version | head -1)"
fi

echo ""
echo "Setup complete. Reload the extension in Chrome."
