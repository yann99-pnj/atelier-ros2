"""Publie un message sur /message, à une période réglable par paramètre."""
import rclpy
from rclpy.executors import ExternalShutdownException
from rclpy.node import Node
from std_msgs.msg import String


class Emetteur(Node):
    def __init__(self):
        super().__init__('emetteur')
        # Un paramètre se règle au lancement, sans toucher au code
        self.declare_parameter('texte', 'Bonjour ROS 2')
        self.declare_parameter('periode', 1.0)
        # 10 = nombre de messages gardés si le récepteur est en retard
        self.pub = self.create_publisher(String, 'message', 10)
        self.n = 0
        # Le timer rappelle parler() : jamais de while True, il bloquerait le nœud
        self.create_timer(self.get_parameter('periode').value, self.parler)

    def parler(self):
        self.n += 1
        m = String(data=f"{self.get_parameter('texte').value} n°{self.n}")
        self.pub.publish(m)
        self.get_logger().info(f'Envoyé : {m.data}')


def main():
    rclpy.init()
    try:
        rclpy.spin(Emetteur())
    except (KeyboardInterrupt, ExternalShutdownException):
        pass


if __name__ == '__main__':
    main()
