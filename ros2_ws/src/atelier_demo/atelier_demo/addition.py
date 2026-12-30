"""Un service : une question, une réponse. À l'inverse d'un topic, qui coule en continu."""
import rclpy
from example_interfaces.srv import AddTwoInts
from rclpy.executors import ExternalShutdownException
from rclpy.node import Node


class Addition(Node):
    def __init__(self):
        super().__init__('addition')
        self.create_service(AddTwoInts, 'additionner', self.calculer)
        self.get_logger().info('Service /additionner prêt')

    def calculer(self, demande, reponse):
        reponse.sum = demande.a + demande.b
        self.get_logger().info(f'{demande.a} + {demande.b} = {reponse.sum}')
        return reponse


def main():
    rclpy.init()
    try:
        rclpy.spin(Addition())
    except (KeyboardInterrupt, ExternalShutdownException):
        pass


if __name__ == '__main__':
    main()
