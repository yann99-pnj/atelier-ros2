"""Observe le réseau ROS 2 et écrit une ligne JSON par seconde (lue par serveur.py)."""
import json
import sys
import time

import rclpy

MOI = 'atelier_observateur'


def nom(n, ns):
    return (ns.rstrip('/') + '/' + n)


def main():
    rclpy.init(args=['--ros-args', '--log-level', 'fatal'])
    noeud = rclpy.create_node(MOI, enable_rosout=False, start_parameter_services=False)
    avant = None
    while rclpy.ok():
        types = {t: ty[0] for t, ty in noeud.get_topic_names_and_types()}
        etat = {'noeuds': [], 'topics': types, 'pub': [], 'sub': []}
        for n, ns in sorted(set(noeud.get_node_names_and_namespaces())):
            if n == MOI or n.startswith('_ros2cli') or n.startswith('launch_ros_'):
                continue
            complet = nom(n, ns)
            etat['noeuds'].append(complet)
            try:
                etat['pub'] += [[complet, t] for t, _ in noeud.get_publisher_names_and_types_by_node(n, ns)]
                etat['sub'] += [[t, complet] for t, _ in noeud.get_subscriber_names_and_types_by_node(n, ns)]
            except Exception:  # le nœud vient de s'arrêter
                pass
        texte = json.dumps(etat, sort_keys=True)
        if texte != avant:
            print(texte, flush=True)
            avant = texte
        rclpy.spin_once(noeud, timeout_sec=0.05)
        time.sleep(1)


try:
    main()
except (KeyboardInterrupt, BrokenPipeError):
    sys.exit(0)
