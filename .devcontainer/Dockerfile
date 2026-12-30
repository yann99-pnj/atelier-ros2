# ROS 2 Jazzy complet (RViz, rqt, turtlesim, Gazebo Harmonic) + bureau visible dans le navigateur
FROM osrf/ros:jazzy-desktop-full

RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      sudo git curl nano less bash-completion procps psmisc \
      tigervnc-standalone-server openbox novnc xterm x11-utils x11-xserver-utils libgl1-mesa-dri \
      python3-aiohttp python3-colcon-common-extensions \
      ros-jazzy-ros-gz ros-jazzy-xacro ros-jazzy-joint-state-publisher-gui \
      ros-jazzy-teleop-twist-keyboard ros-jazzy-slam-toolbox \
      ros-jazzy-navigation2 ros-jazzy-nav2-bringup \
 && rm -rf /var/lib/apt/lists/*

# L'utilisateur « ubuntu » (uid 1000) existe déjà dans l'image
RUN echo 'ubuntu ALL=(ALL) NOPASSWD:ALL' > /etc/sudoers.d/ubuntu \
 && echo 'for f in /workspaces/*/atelier/bashrc; do [ -r "$f" ] && . "$f"; done' >> /home/ubuntu/.bashrc \
 && touch /home/ubuntu/.sudo_as_admin_successful
