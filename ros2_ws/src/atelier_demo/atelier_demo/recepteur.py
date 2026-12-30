"""Écoute /message. Il ne connaît pas l'émetteur : seul le nom du topic les relie."""
import rclpy
from rclpy.executors import ExternalShutdownException
from rclpy.node import Node
from std_msgs.msg import String


class Recepteur(Node):
    def __init__(self):
        super().__init__('recepteur')
        # ROS appelle recevoir() à chaque message : c'est un « callback »
        self.create_subscription(String, 'message', self.recevoir, 10)

    def recevoir(self, m):
        self.get_logger().info(f'Reçu : {m.data}')


def main():
    rclpy.init()
    try:
        rclpy.spin(Recepteur())
    except (KeyboardInterrupt, ExternalShutdownException):
        pass


if __name__ == '__main__':
    main()
