#!/usr/bin/env bash
# Importe un projet ROS 2 reçu en ZIP dans un nouveau workspace, installe ses dépendances et le compile.
# Usage : bash atelier/importer_zip.sh projet.zip nom_ws
set -e
ZIP="$(realpath "$1")"; NOM="$2"
cd "$(dirname "$0")/.."
[[ "$NOM" =~ ^[a-z][a-z0-9_]{1,39}$ ]] || { echo "Donne un nom de workspace en minuscules, par exemple projet_ws."; exit 1; }
[ -e "$NOM" ] && { echo "Le dossier $NOM existe déjà. Choisis un autre nom."; exit 1; }
TMP="$(mktemp -d)"; python3 -m zipfile -e "$ZIP" "$TMP"
PAQUET="$(find "$TMP" -name package.xml -printf '%d %h\n' | sort -n | head -1 | cut -d' ' -f2-)"
[ -n "$PAQUET" ] || { echo "Aucun paquet ROS 2 (package.xml) dans ce ZIP."; exit 1; }
mkdir -p "$NOM/src"
echo '*' > "$NOM/.gitignore"   # ce projet n'est pas à toi : git ne l'enverra jamais dans ton dépôt
S="$(find "$TMP" -maxdepth 3 -type d -name src | head -1)"
if [ -n "$S" ] && [ -n "$(find "$S" -name package.xml | head -1)" ]; then cp -r "$S/." "$NOM/src/"; else cp -r "$TMP/." "$NOM/src/"; fi
find "$NOM/src" -path '*/scripts/*.py' -exec chmod +x {} +   # un ZIP perd les droits d'exécution
rm -rf "$TMP"
set +e; . atelier/bashrc; set -e
sudo apt-get update -q; rosdep update -q || true
rosdep install --from-paths "$NOM/src" --ignore-src -r -y
echo "$NOM" > "$HOME/.atelier_workspace"
(cd "$NOM" && colcon build --symlink-install)
echo "Prêt. Recharge la page de l'atelier : le workspace $NOM est sélectionné."
