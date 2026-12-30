#!/usr/bin/env bash
# Lancé une seule fois, à la création : compile le workspace de démonstration
cd "$(dirname "$0")/.." || exit 1
. atelier/bashrc
cd ros2_ws && colcon build --symlink-install
