#!/usr/bin/env bash
# Lancé à chaque ouverture : bureau virtuel, puis serveur de l'atelier
cd "$(dirname "$0")/.." || exit 1
. atelier/bashrc
J=/tmp/atelier; mkdir -p "$J"
N="${DISPLAY#:}"
if ! xdpyinfo -display "$DISPLAY" >/dev/null 2>&1; then
  rm -f "/tmp/.X$N-lock" "/tmp/.X11-unix/X$N"
  # -localhost : le bureau n'est joignable que par le serveur de l'atelier
  setsid nohup Xvnc "$DISPLAY" -localhost -SecurityTypes None -geometry 1280x720 -depth 24 -AlwaysShared >"$J/bureau.log" 2>&1 &
  for _ in $(seq 40); do xdpyinfo -display "$DISPLAY" >/dev/null 2>&1 && break; sleep .25; done
  xsetroot -solid '#24405a' 2>/dev/null
  setsid nohup openbox >"$J/openbox.log" 2>&1 &
fi
P="${ATELIER_PORT:-8080}"
if ! curl -fs "http://127.0.0.1:$P/api/etat" >/dev/null 2>&1; then
  setsid nohup python3 atelier/serveur.py >"$J/serveur.log" 2>&1 &
  for _ in $(seq 40); do curl -fs "http://127.0.0.1:$P/api/etat" >/dev/null 2>&1 && break; sleep .25; done
fi
if curl -fs "http://127.0.0.1:$P/api/etat" >/dev/null 2>&1; then
  echo "Atelier ROS 2 prêt. Onglet PORTS, ligne 8080, icône du globe."
else
  echo "L'atelier n'a pas démarré. Dernières lignes du journal :"; tail -n 15 "$J/serveur.log"; exit 1
fi
