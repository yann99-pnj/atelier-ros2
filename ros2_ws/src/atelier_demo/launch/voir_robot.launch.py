"""Montre le robot dans RViz, avec des curseurs pour tourner les roues. Aucune physique ici."""
from launch import LaunchDescription
from launch.substitutions import Command, PathJoinSubstitution
from launch_ros.actions import Node
from launch_ros.parameter_descriptions import ParameterValue
from launch_ros.substitutions import FindPackageShare


def generate_launch_description():
    p = FindPackageShare('atelier_demo')
    urdf = ParameterValue(Command(['xacro ', PathJoinSubstitution([p, 'urdf', 'robot.urdf.xacro'])]), value_type=str)
    return LaunchDescription([
        Node(package='robot_state_publisher', executable='robot_state_publisher', parameters=[{'robot_description': urdf}]),
        Node(package='joint_state_publisher_gui', executable='joint_state_publisher_gui'),
        Node(package='rviz2', executable='rviz2', arguments=['-d', PathJoinSubstitution([p, 'config', 'robot.rviz'])]),
    ])
