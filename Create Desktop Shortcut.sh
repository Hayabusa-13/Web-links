#!/usr/bin/env bash
set -e

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if command -v xdg-user-dir >/dev/null 2>&1; then
  DESKTOP_DIR="$(xdg-user-dir DESKTOP 2>/dev/null || echo "$HOME/Desktop")"
else
  DESKTOP_DIR="$HOME/Desktop"
fi

mkdir -p "$DESKTOP_DIR"
SHORTCUT_PATH="$DESKTOP_DIR/Web Links.desktop"

cat > "$SHORTCUT_PATH" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=Web Links
Comment=Open Web Links Directory
Exec=xdg-open "file://$APP_DIR/index.html"
Icon=$APP_DIR/weblinks-icon.svg
Terminal=false
Categories=Network;WebBrowser;
EOF

chmod +x "$SHORTCUT_PATH"
chmod +x "$0" 2>/dev/null || true

# Mark trusted on GNOME/Ubuntu if gio is available
if command -v gio >/dev/null 2>&1; then
  gio set "$SHORTCUT_PATH" metadata::trusted true 2>/dev/null || true
fi

echo "Created Desktop shortcut: $SHORTCUT_PATH"
