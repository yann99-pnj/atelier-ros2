from glob import glob

from setuptools import find_packages, setup

nom = 'atelier_demo'

setup(
    name=nom,
    version='1.0.0',
    packages=find_packages(),
    data_files=[
        ('share/ament_index/resource_index/packages', ['resource/' + nom]),
        ('share/' + nom, ['package.xml']),
        *[('share/' + nom + '/' + d, glob(d + '/*')) for d in ('launch', 'urdf', 'worlds', 'config')],
    ],
    install_requires=['setuptools'],
    zip_safe=True,
    maintainer='Atelier ROS 2',
    maintainer_email='atelier@example.com',
    description="Exemples de l'Atelier ROS 2",
    license='Apache-2.0',
    # nom de la commande = fichier : fonction
    entry_points={'console_scripts': [
        'emetteur = atelier_demo.emetteur:main',
        'recepteur = atelier_demo.recepteur:main',
        'addition = atelier_demo.addition:main',
        'evite_obstacle = atelier_demo.evite_obstacle:main',
    ]},
)
