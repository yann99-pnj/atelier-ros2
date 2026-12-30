"""Gazebo + robot + pont. Options : gazebo:=true ouvre la fenêtre 3D, rviz:=false ferme RViz, slam:=true cartographie."""
from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument, ExecuteProcess, IncludeLaunchDescription
from launch.conditions import IfCondition
from launch.launch_description_sources import PythonLaunchDescriptionSource
from launch.substitutions import Command, LaunchConfiguration, PathJoinSubstitution
from launch_ros.actions import Node
from launch_ros.parameter_descriptions import ParameterValue
from launch_ros.substitutions import FindPackageShare


def generate_launch_description():
    p = FindPackageShare('atelier_demo')
    horloge = {'use_sim_time': True}  # tout le monde suit l'heure de Gazebo, pas celle du PC
    urdf = ParameterValue(Command(['xacro ', PathJoinSubstitution([p, 'urdf', 'robot.urdf.xacro'])]), value_type=str)
    return LaunchDescription([
        DeclareLaunchArgument('gazebo', default_value='false', description='Ouvrir la fenêtre 3D (plus lent)'),
        DeclareLaunchArgument('rviz', default_value='true'),
        DeclareLaunchArgument('slam', default_value='false'),
        # 1. Le moteur physique, sans fenêtre
        IncludeLaunchDescription(
            PythonLaunchDescriptionSource(PathJoinSubstitution([FindPackageShare('ros_gz_sim'), 'launch', 'gz_sim.launch.py'])),
            launch_arguments={'gz_args': ['-r -s -v 1 ', PathJoinSubstitution([p, 'worlds', 'piece.sdf'])],
                              'on_exit_shutdown': 'true'}.items()),
        # 2. La fenêtre 3D, seulement si on la demande
        ExecuteProcess(cmd=['gz', 'sim', '-g', '-v', '1'], condition=IfCondition(LaunchConfiguration('gazebo'))),
        # 3. La description du robot, publiée sur /robot_description
        Node(package='robot_state_publisher', executable='robot_state_publisher', parameters=[{'robot_description': urdf}, horloge]),
        # 4. Le robot est déposé dans le monde
        Node(package='ros_gz_sim', executable='create', arguments=['-topic', 'robot_description', '-name', 'atelier_bot', '-x', '-0.5', '-z', '0.05']),
        # 5. Le traducteur Gazebo / ROS
        Node(package='ros_gz_bridge', executable='parameter_bridge', parameters=[{'config_file': PathJoinSubstitution([p, 'config', 'pont.yaml'])}, horloge]),
        # 6. La cartographie
        IncludeLaunchDescription(
            PythonLaunchDescriptionSource(PathJoinSubstitution([FindPackageShare('slam_toolbox'), 'launch', 'online_async_launch.py'])),
            launch_arguments={'slam_params_file': PathJoinSubstitution([p, 'config', 'slam.yaml']), 'use_sim_time': 'true'}.items(),
            condition=IfCondition(LaunchConfiguration('slam'))),
        Node(package='rviz2', executable='rviz2', arguments=['-d', PathJoinSubstitution([p, 'config', 'simulation.rviz'])],
             parameters=[horloge], condition=IfCondition(LaunchConfiguration('rviz'))),
    ])
