"""Le lidar décide, les roues obéissent : /scan entre, /cmd_vel sort."""
import math

import rclpy
from geometry_msgs.msg import Twist
from rclpy.executors import ExternalShutdownException
from rclpy.node import Node
from rclpy.signals import SignalHandlerOptions
from sensor_msgs.msg import LaserScan


class EviteObstacle(Node):
    def __init__(self):
        super().__init__('evite_obstacle')
        self.declare_parameter('distance', 0.6)
        self.declare_parameter('vitesse', 0.2)
        self.pub = self.create_publisher(Twist, 'cmd_vel', 10)
        self.create_subscription(LaserScan, 'scan', self.decider, 10)

    def decider(self, scan):
        # On ne garde que les rayons devant le robot, à plus ou moins 30 degrés
        devant = [d for i, d in enumerate(scan.ranges)
                  if abs(scan.angle_min + i * scan.angle_increment) < math.radians(30)
                  and scan.range_min < d < scan.range_max]
        ordre = Twist()
        if devant and min(devant) < self.get_parameter('distance').value:
            ordre.angular.z = 0.7   # obstacle : tourner sur place
        else:
            ordre.linear.x = self.get_parameter('vitesse').value
        self.pub.publish(ordre)


def main():
    # Sans cette option, ROS se ferme avant qu'on puisse envoyer l'ordre d'arrêt
    rclpy.init(signal_handler_options=SignalHandlerOptions.NO)
    noeud = EviteObstacle()
    try:
        while True:  # on rend la main 5 fois par seconde, pour que Ctrl + C soit toujours entendu
            rclpy.spin_once(noeud, timeout_sec=0.2)
    except (KeyboardInterrupt, ExternalShutdownException):
        if rclpy.ok():
            noeud.pub.publish(Twist())  # arrêter le robot en partant


if __name__ == '__main__':
    main()
