// Une étape : [texte, commande ou null, numéro du terminal, vue à ouvrir, fichier à ouvrir]
const SIM='ros2 launch atelier_demo simulation.launch.py';
const LECONS=[
{t:'Deux nœuds qui se parlent',p:'Un nœud est un programme qui fait une seule chose. Les nœuds ne s’appellent pas entre eux : l’un publie sur un topic, l’autre l’écoute. On peut donc remplacer un capteur réel par un capteur simulé sans toucher au reste.',e:[
['Lance l’émetteur. Il publie un message par seconde sur <code>/message</code>.','ros2 run atelier_demo emetteur',1,'graphe'],
['Lance le récepteur dans un autre terminal. Regarde le graphe : le lien apparaît tout seul.','ros2 run atelier_demo recepteur',2,'graphe'],
['Clique sur le topic <code>/message</code> dans le graphe pour lire un message. Mesure aussi sa fréquence.','ros2 topic hz /message',3,'graphe'],
['Arrête l’émetteur (terminal 1, bouton « Arrêter le programme »). Le récepteur ne plante pas : il attend. C’est tout l’intérêt.',null,1]]},
{t:'Lire et modifier le code',p:'Le paquet a été compilé avec <code>--symlink-install</code> : ROS utilise directement tes fichiers Python. Tu peux donc modifier, relancer et voir l’effet, sans recompiler.',e:[
['Ouvre le code de l’émetteur. Repère le <code>create_publisher</code> et le <code>create_timer</code>.',null,0,'fichiers','atelier_demo/atelier_demo/emetteur.py'],
['Change le texte « Bonjour ROS 2 », puis enregistre avec Ctrl + S.',null,0],
['Relance pour voir ton message.','ros2 run atelier_demo emetteur',1],
['Compare avec le récepteur : seuls le nom du topic et le type du message doivent être identiques des deux côtés.',null,0,'fichiers','atelier_demo/atelier_demo/recepteur.py']]},
{t:'Régler sans toucher au code',p:'Un paramètre est un réglage que le nœud accepte de l’extérieur. Le même programme sert alors à plusieurs robots : seules les valeurs changent.',e:[
['Lance l’émetteur cinq fois plus vite, avec un autre texte.','ros2 run atelier_demo emetteur --ros-args -p periode:=0.2 -p texte:="Je vais vite"',1],
['Liste les paramètres du nœud.','ros2 param list /emetteur',2],
['Change le texte pendant qu’il tourne. Le terminal 1 réagit aussitôt.','ros2 param set /emetteur texte "Modifié en direct"',2],
['Essaie la même chose avec <code>periode</code> : rien ne change, car le code ne la lit qu’au démarrage. Vérifie-le dans le fichier.','ros2 param set /emetteur periode 2.0',2,'fichiers','atelier_demo/atelier_demo/emetteur.py']]},
{t:'Poser une question : le service',p:'Un topic coule en continu, comme une radio. Un service attend une demande et renvoie une réponse, comme un guichet. On l’utilise pour une action courte : remettre à zéro, enregistrer, calculer.',e:[
['Lance le serveur d’addition.','ros2 run atelier_demo addition',1],
['Pose une question depuis le terminal.','ros2 service call /additionner example_interfaces/srv/AddTwoInts "{a: 2, b: 3}"',2],
['Regarde la forme du message : la demande est au-dessus des tirets, la réponse en dessous.','ros2 interface show example_interfaces/srv/AddTwoInts',2]]},
{t:'Une tâche longue : l’action',p:'Tourner prend du temps. Une action sert à ça : on envoie un but, on reçoit l’avancement, on peut annuler. La navigation autonome fonctionne exactement ainsi.',e:[
['Ouvre la tortue sur le bureau.','ros2 run turtlesim turtlesim_node',1,'bureau'],
['Demande-lui de tourner à 1,57 radian (90 degrés) et suis l’avancement.','ros2 action send_goal /turtle1/rotate_absolute turtlesim/action/RotateAbsolute "{theta: 1.57}" --feedback',2],
['Pilote-la au clavier : clique dans le terminal 3, puis utilise les flèches.','ros2 run turtlesim turtle_teleop_key',3]]},
{t:'Créer ton workspace et ton paquet',p:'Un workspace est le dossier d’un projet : ton code va dans <code>src</code>, et colcon range le résultat dans <code>build</code> et <code>install</code>. Un paquet regroupe ce qui se partage et se compile ensemble. Crée un nouveau paquet quand le code a un autre rôle ou peut servir ailleurs. Crée seulement un nœud quand c’est une tâche de plus dans le même rôle.',e:[
['En haut de la page, clique sur « Nouveau workspace » et donne-lui un nom, par exemple <code>hrc_ws</code>. Le terminal s’y place tout seul. Les exemples restent utilisables.',null,0,'fichiers'],
['Crée le paquet et un premier nœud.','cd $ROS_WS/src && ros2 pkg create mon_paquet --build-type ament_python --license Apache-2.0 --node-name mon_noeud --dependencies rclpy std_msgs',1],
['Compile. La commande <code>construire</code> lance <code>colcon build --symlink-install</code>, puis recharge l’environnement pour que ROS trouve ton paquet.','construire',1],
['Lance ton nœud.','ros2 run mon_paquet mon_noeud',1],
['Ouvre son code et transforme-le en copiant la structure de l’émetteur. Dans un terminal déjà ouvert, tape <code>construire</code> après chaque nouveau nœud ajouté à <code>setup.py</code>.',null,0,'fichiers','mon_paquet/mon_paquet/mon_noeud.py']]},
{t:'Voir le robot dans RViz',p:'L’URDF décrit les pièces (links) et les liaisons (joints). <code>robot_state_publisher</code> le lit et calcule où se trouve chaque pièce : c’est l’arbre TF. RViz ne simule rien, il affiche ce que ROS sait.',e:[
['Affiche le robot. Bouge les curseurs : les roues tournent.','ros2 launch atelier_demo voir_robot.launch.py',1,'bureau'],
['Demande où est la roue gauche par rapport au châssis.','ros2 run tf2_ros tf2_echo base_link left_wheel',2],
['Ouvre la description. Change <code>rayon</code> ou <code>longueur</code>, enregistre, puis arrête et relance.',null,0,'fichiers','atelier_demo/urdf/robot.urdf.xacro']]},
{t:'Simuler et piloter',p:'Gazebo calcule la physique et les capteurs. Le pont traduit ses messages vers ROS. Ton code voit donc les mêmes topics qu’avec un vrai robot : <code>/cmd_vel</code> pour commander, <code>/odom</code> et <code>/scan</code> pour observer.',e:[
['Lance la simulation. Le premier démarrage prend une minute. RViz montre le robot et les points du lidar.',SIM,1,'bureau'],
['Pilote au clavier : clique dans le terminal 2, touches <code>i</code> avancer, <code>j</code> et <code>l</code> tourner, <code>k</code> stop.','ros2 run teleop_twist_keyboard teleop_twist_keyboard',2],
['Suis le trajet des données dans le graphe : clavier, <code>/cmd_vel</code>, pont, Gazebo.',null,0,'graphe'],
['Tu veux la vue 3D de Gazebo ? Relance ainsi : l’ancienne simulation est arrêtée pour toi. C’est plus lent, car il n’y a pas de carte graphique, d’où RViz fermé.',SIM+' gazebo:=true rviz:=false',1,'bureau']]},
{t:'Un robot qui décide seul',p:'La boucle de toute la robotique mobile : percevoir (<code>/scan</code>), décider (ton nœud), agir (<code>/cmd_vel</code>).',e:[
['Lance la simulation si elle ne tourne pas déjà.',SIM,1,'bureau'],
['Lance le nœud qui évite les obstacles.','ros2 run atelier_demo evite_obstacle',2],
['Lis comment il choisit. Il ne garde que les rayons devant le robot.',null,0,'fichiers','atelier_demo/atelier_demo/evite_obstacle.py'],
['Rends-le plus prudent sans modifier le code (arrête-le d’abord).','ros2 run atelier_demo evite_obstacle --ros-args -p distance:=1.0 -p vitesse:=0.15',2]]},
{t:'Cartographier avec SLAM',p:'L’odométrie dérive : les roues glissent. SLAM recale la position en comparant chaque scan à la carte en construction. Il publie la carte et la correction <code>map</code> vers <code>odom</code>.',e:[
['Relance la simulation avec la cartographie. L’ancienne est arrêtée pour toi.',SIM+' slam:=true',1,'bureau'],
['Laisse le robot explorer seul, ou pilote-le au clavier.','ros2 run atelier_demo evite_obstacle',2],
['Quand la carte te plaît, enregistre-la.','mkdir -p $ROS_WS/cartes && ros2 run nav2_map_server map_saver_cli -f $ROS_WS/cartes/piece --ros-args -p save_map_timeout:=10.0',3]]},
{t:'Naviguer tout seul avec Nav2',p:'Nav2 planifie un chemin sur la carte, puis le suit en évitant les obstacles vus par le lidar. Il commande les roues par le même <code>/cmd_vel</code> que toi au clavier.',e:[
['Lance la simulation avec la cartographie, et attends que la carte apparaisse. Arrête <code>evite_obstacle</code> : deux pilotes se gêneraient.',SIM+' slam:=true',1,'bureau'],
['Lance Nav2. Attends le message « Managed nodes are active ».','ros2 launch nav2_bringup navigation_launch.py use_sim_time:=true',2,'bureau'],
['Dans RViz, clique sur « 2D Goal Pose », puis sur la carte. Ou envoie le but par une commande :','ros2 action send_goal /navigate_to_pose nav2_msgs/action/NavigateToPose "{pose: {header: {frame_id: map}, pose: {position: {x: -1.0, y: 1.0}, orientation: {w: 1.0}}}}"',3]]},
{t:'Travailler sur ton projet',p:'L’atelier est un vrai Linux avec un vrai ROS 2. Tu peux y apporter ton workspace. Tes fichiers restent dans le codespace, mais seul GitHub les garde pour de bon.',e:[
['Choisis ou crée le workspace qui va l’accueillir, en haut de la page.',null,0],
['Récupère ton paquet : remplace l’adresse par celle de ton dépôt.','cd $ROS_WS/src && git clone https://github.com/TON-COMPTE/TON-DEPOT.git',1],
['Installe ce qui manque.','rosdep update && sudo apt-get update && rosdep install --from-paths $ROS_WS/src --ignore-src -r -y',1],
['Compile.','construire',1],
['Projet fait sous Humble ? Le code Python passe en général tel quel. Côté simulation, Gazebo Fortress devient Harmonic : <code>ignition</code> s’écrit <code>gz</code> dans les plugins et les types de messages.',null,0,'fichiers'],
['Pour garder ton travail, enregistre-le sur GitHub depuis l’onglet VS Code (icône Contrôle de code source), ou dans le dossier de ton dépôt avec <code>git add</code>, <code>git commit</code> et <code>git push</code>.',null,0]]}
];
