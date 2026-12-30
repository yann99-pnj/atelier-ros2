#!/usr/bin/env bash
# À lancer dans le terminal de VS Code (pas dans l'atelier, qui redémarre) : récupère la dernière version
cd "$(dirname "$0")/.." || exit 1
git pull --ff-only || { echo "Mise à jour impossible : tu as sans doute modifié les mêmes fichiers. Enregistre-les d'abord avec git commit."; exit 1; }
pkill -f 'atelier/serveur[.]py'; sleep 2
bash atelier/demarrer.sh && echo "Recharge maintenant la page de l'atelier."
