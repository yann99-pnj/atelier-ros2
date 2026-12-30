# Atelier ROS 2

Un vrai ROS 2 Jazzy dans le navigateur : terminaux, bureau (RViz, Gazebo, turtlesim), graphe en direct, éditeur et 12 leçons en français.

[![Ouvrir l'atelier](https://github.com/codespaces/badge.svg)](https://codespaces.new/yann99-pnj/atelier-ros2?quickstart=1)

Présentation : https://yann99-pnj.github.io/atelier-ros2/

## Ouvrir l'atelier

1. Clique sur le bouton ci-dessus et attends l'installation (5 à 10 minutes la première fois).
2. Dans VS Code, onglet **PORTS**, clique sur le globe de la ligne **Atelier ROS 2 (8080)**.

Si l'atelier ne répond pas, tape dans le terminal de VS Code : `bash atelier/demarrer.sh`. Les journaux sont dans `/tmp/atelier`.

Pour recevoir une nouvelle version dans un atelier déjà créé, tape dans le terminal de VS Code : `bash atelier/mettre_a_jour.sh`, puis recharge la page de l'atelier.

Tout le monde peut ouvrir son propre atelier avec un compte GitHub. Pour garder tes modifications, fais un fork du dépôt.

## Le contenu

| Dossier | Rôle |
|---|---|
| `.devcontainer/` | la machine : ROS 2 Jazzy, Gazebo Harmonic, Nav2, SLAM Toolbox, bureau virtuel |
| `atelier/serveur.py` | le serveur : terminaux, bureau, fichiers |
| `atelier/graphe.py` | le nœud qui observe le réseau ROS |
| `atelier/web/` | la page ; les leçons sont dans `lecons.js` |
| `ros2_ws/src/atelier_demo/` | les exemples et le robot simulé |

## Sécurité

L'atelier donne un terminal. Laisse le port 8080 en **Private** : GitHub vérifie alors que c'est bien toi.

Licence Apache 2.0. Bibliothèques incluses dans `atelier/web/lib` : xterm.js (MIT) et Ace (BSD).
