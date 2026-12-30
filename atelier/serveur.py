"""Serveur de l'Atelier ROS 2 : page web, terminaux, bureau, graphe en direct et fichiers.

Il n'écoute que sur 127.0.0.1. Dans Codespaces, GitHub relaie le port 8080 et exige
que tu sois connecté à ton compte : ne rends jamais ce port public, il donne un terminal.
"""
import asyncio
import fcntl
import json
import os
import pty
import re
import shutil
import signal
import struct
import sys
import termios
from pathlib import Path
from urllib.parse import urlparse

from aiohttp import WSMsgType, web

ICI = Path(__file__).resolve().parent
RACINE = ICI.parent
DEMO = RACINE / 'ros2_ws'
CHOIX = Path.home() / '.atelier_workspace'
PORT = int(os.environ.get('ATELIER_PORT', 8080))
VNC = 5900 + int(os.environ.get('DISPLAY', ':1').lstrip(':').split('.')[0])
NOVNC = next((p for p in ('/usr/share/novnc', '/usr/share/webapps/novnc') if os.path.isdir(p)), None)
MAX_TERM = 8
EXT = {'.py', '.xml', '.xacro', '.urdf', '.sdf', '.yaml', '.yml', '.md', '.txt', '.cfg', '.cpp', '.hpp',
       '.h', '.c', '.rviz', '.world', '.msg', '.srv', '.action', '.sh', '.json'}


def workspaces():
    return sorted(d.name for d in RACINE.iterdir() if (d / 'src').is_dir() and not d.name.startswith('.'))


def actif():
    try:
        n = CHOIX.read_text().strip()
    except OSError:
        n = ''
    return n if n in workspaces() else 'ros2_ws'


def src():
    return (RACINE / actif() / 'src').resolve()


# ---------- Sécurité : seule notre propre page peut ouvrir un terminal ----------
def origine_ok(req):
    o = req.headers.get('Origin')
    if not o:
        return req.method == 'GET' and req.headers.get('Upgrade', '').lower() != 'websocket'
    hote = urlparse(o).netloc
    ok = {f'localhost:{PORT}', f'127.0.0.1:{PORT}', req.headers.get('X-Forwarded-Host')}
    cs, dom = os.environ.get('CODESPACE_NAME'), os.environ.get('GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN')
    if cs:
        ok.add(f'{cs}-{PORT}.{dom or "app.github.dev"}')
    return hote in ok


@web.middleware
async def garde(req, handler):
    if (req.method != 'GET' or req.path.startswith('/ws/')) and not origine_ok(req):
        raise web.HTTPForbidden(text='Origine refusée')
    rep = await handler(req)
    if not rep.prepared:
        rep.headers['Cache-Control'] = 'no-cache'
    return rep


# ---------- Terminaux (ils survivent au rechargement de la page) ----------
class Terminal:
    def __init__(self):
        self.pid, self.fd = pty.fork()
        if self.pid == 0:
            os.chdir(RACINE / actif())
            os.environ['TERM'] = 'xterm-256color'
            os.execvp('bash', ['bash', '--rcfile', str(ICI / 'bashrc'), '-i'])
        os.set_blocking(self.fd, False)
        self.histo, self.clients, self.vivant = bytearray(), set(), True
        asyncio.get_running_loop().add_reader(self.fd, self.lire)

    def lire(self):
        try:
            d = os.read(self.fd, 65536)
        except BlockingIOError:
            return
        except OSError:
            d = b''
        if not d:
            self.fermer()
            return
        self.histo += d
        del self.histo[:-200_000]
        for q in self.clients:
            q.put_nowait(d)

    def ecrire(self, d):
        while d and self.vivant:
            try:
                d = d[os.write(self.fd, d):]
            except BlockingIOError:
                break
            except OSError:
                self.fermer()

    def taille(self, c, r):
        fcntl.ioctl(self.fd, termios.TIOCSWINSZ, struct.pack('HHHH', r, c, 0, 0))

    def fermer(self):
        if not self.vivant:
            return
        self.vivant = False
        asyncio.get_running_loop().remove_reader(self.fd)
        try:
            os.killpg(self.pid, signal.SIGHUP)
        except OSError:
            pass
        os.close(self.fd)
        for q in self.clients:
            q.put_nowait(None)

        async def attendre():
            await asyncio.to_thread(os.waitpid, self.pid, 0)
        self._fin = asyncio.ensure_future(attendre())


TERMS = {}


async def ws_term(req):
    i = req.match_info['i']
    if not re.fullmatch(r'\d{1,2}', i):
        raise web.HTTPNotFound()
    t = TERMS.get(i)
    if not t or not t.vivant:
        if sum(x.vivant for x in TERMS.values()) >= MAX_TERM:
            raise web.HTTPTooManyRequests()
        t = TERMS[i] = Terminal()
    ws = web.WebSocketResponse(heartbeat=25)
    await ws.prepare(req)
    q = asyncio.Queue()
    await ws.send_bytes(bytes(t.histo))
    t.clients.add(q)

    async def sortie():
        while (d := await q.get()) is not None:
            await ws.send_bytes(d)
        await ws.close()
    tache = asyncio.ensure_future(sortie())
    try:
        async for m in ws:
            if m.type == WSMsgType.TEXT:
                o = json.loads(m.data)
                if 'e' in o:
                    t.ecrire(o['e'].encode())
                elif 't' in o and t.vivant:
                    t.taille(max(2, min(500, int(o['t'][0]))), max(2, min(300, int(o['t'][1]))))
    finally:
        t.clients.discard(q)
        tache.cancel()
    return ws


async def fermer_term(req):
    t = TERMS.pop(req.match_info['i'], None)
    if t:
        t.fermer()
    return web.json_response({})


# ---------- Bureau : relais entre le navigateur et le serveur VNC ----------
async def ws_vnc(req):
    ws = web.WebSocketResponse(protocols=('binary',), heartbeat=25)
    await ws.prepare(req)
    try:
        r, w = await asyncio.open_connection('127.0.0.1', VNC)
    except OSError:
        await ws.close(message=b'bureau absent')
        return ws

    async def descend():
        while d := await r.read(65536):
            await ws.send_bytes(d)
        await ws.close()
    tache = asyncio.ensure_future(descend())
    try:
        async for m in ws:
            if m.type == WSMsgType.BINARY:
                w.write(m.data)
                await w.drain()
    except ConnectionError:
        pass
    finally:
        tache.cancel()
        w.close()
    return ws


# ---------- Graphe ROS en direct ----------
PROC = {}
GRAPHE = {'noeuds': [], 'topics': {}, 'pub': [], 'sub': []}


async def observer(_):
    async def boucle():
        global GRAPHE
        while True:
            p = await asyncio.create_subprocess_exec(sys.executable, str(ICI / 'graphe.py'), limit=2**22,
                                                     stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL)
            PROC['graphe'] = p
            async for ligne in p.stdout:
                try:
                    GRAPHE = json.loads(ligne)
                except ValueError:
                    pass
            await p.wait()
            await asyncio.sleep(3)
    tache = asyncio.ensure_future(boucle())
    yield
    tache.cancel()
    if PROC.get('graphe') and PROC['graphe'].returncode is None:
        PROC['graphe'].terminate()
    for t in TERMS.values():
        t.fermer()


async def api_graphe(_):
    return web.json_response(GRAPHE)


async def api_message(req):
    t = req.query.get('topic', '')
    if t not in GRAPHE['topics'] or not re.fullmatch(r'/[\w/]+', t):
        raise web.HTTPNotFound()
    p = await asyncio.create_subprocess_exec('ros2', 'topic', 'echo', '--once', '--truncate-length', '24', t, GRAPHE['topics'][t],
                                             stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL)
    try:
        s, _ = await asyncio.wait_for(p.communicate(), 8)
        texte = s.decode()[:6000]
    except asyncio.TimeoutError:
        p.kill()
        await p.wait()
        texte = ''
    return web.json_response({'texte': texte})


# ---------- Workspaces ----------
async def api_workspaces(_):
    return web.json_response({'liste': workspaces(), 'actif': actif()})


async def api_choisir(req):
    o = await req.json()
    n = str(o.get('nom', ''))
    if not re.fullmatch(r'[a-z][a-z0-9_]{1,39}', n):
        return web.json_response({'erreur': 'Utilise des minuscules, des chiffres et _ . Exemple : hrc_ws'}, status=400)
    if n not in workspaces():
        d = RACINE / n
        if not o.get('creer'):
            return web.json_response({'erreur': 'Ce workspace n’existe pas.'}, status=404)
        if d.exists():
            return web.json_response({'erreur': 'Ce nom est déjà pris par un dossier de l’atelier.'}, status=409)
        (d / 'src').mkdir(parents=True)
        (d / 'src' / '.gitkeep').touch()  # sans fichier, git ignorerait le dossier vide
        (d / '.gitignore').write_text('build/\ninstall/\nlog/\n')
    CHOIX.write_text(n)
    return await api_workspaces(req)


# ---------- Fichiers du workspace actif ----------
def chemin(req):
    f, base = req.query.get('f', ''), src()
    if f.startswith('atelier_demo/') and not (base / 'atelier_demo').is_dir():
        base = (DEMO / 'src').resolve()  # les leçons ouvrent les exemples depuis n'importe quel workspace
    p = (base / f).resolve()
    if not p.is_relative_to(base) or (p.suffix not in EXT):
        raise web.HTTPForbidden(text='Chemin refusé')
    return p


async def api_fichiers(_):
    base = src()

    def lister():
        r = []
        for d, ds, fs in os.walk(base):
            ds[:] = sorted(x for x in ds if not x.startswith('.') and x not in ('__pycache__', 'build', 'install', 'log'))
            r += [str((Path(d) / f).relative_to(base)) for f in sorted(fs) if Path(f).suffix in EXT]
            if len(r) > 1500:
                break
        return r
    return web.json_response(await asyncio.to_thread(lister))


async def api_lire(req):
    p = chemin(req)
    if not p.is_file() or p.stat().st_size > 1_000_000:
        raise web.HTTPNotFound(text='Fichier absent ou trop gros')
    return web.json_response({'texte': p.read_text(errors='replace')})


async def api_ecrire(req):
    p = chemin(req)
    texte = (await req.json())['texte']
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(texte)
    return web.json_response({})


def programmes_ros():
    """Nœuds, RViz et Gazebo encore en vie, même orphelins d'un terminal fermé."""
    marques = [p + '/lib/' for p in os.environ.get('AMENT_PREFIX_PATH', '').split(':') if p] + ['gz sim', 'ros2 launch', 'ros2 run']
    marques += [str(RACINE / w / 'install') for w in workspaces()]
    r = []
    for d in Path('/proc').iterdir():
        if d.name.isdigit() and int(d.name) != os.getpid():
            try:
                c = (d / 'cmdline').read_bytes().replace(b'\0', b' ').decode(errors='replace')
            except OSError:
                continue
            if any(m in c for m in marques) and 'graphe.py' not in c and '--rcfile' not in c and 'daemon' not in c:
                r.append(int(d.name))
    return r


async def api_nettoyer(_):
    for sig, attente in ((signal.SIGINT, 3), (signal.SIGKILL, .3)):
        for p in programmes_ros():
            try:
                os.kill(p, sig)
            except OSError:
                pass
        for _i in range(int(attente * 5)):
            await asyncio.sleep(.2)
            if not programmes_ros():
                return web.json_response({})
    return web.json_response({})


async def fenetres():
    try:
        p = await asyncio.create_subprocess_exec('xprop', '-root', '_NET_CLIENT_LIST', stdout=asyncio.subprocess.PIPE,
                                                 stderr=asyncio.subprocess.DEVNULL)
        return b'0x' in (await p.communicate())[0]
    except OSError:
        return True


async def api_etat(_):
    lib = shutil.disk_usage('/').free // 2**30
    return web.json_response({'charge': round(os.getloadavg()[0] / (os.cpu_count() or 1), 2), 'disque_libre_go': lib,
                              'fenetres': await fenetres()})


async def accueil(_):
    return web.FileResponse(ICI / 'web' / 'index.html')


def main():
    app = web.Application(middlewares=[garde], client_max_size=2**21)
    app.cleanup_ctx.append(observer)
    app.add_routes([
        web.get('/', accueil), web.get('/ws/term/{i}', ws_term), web.delete('/api/term/{i}', fermer_term),
        web.get('/ws/vnc', ws_vnc), web.get('/api/graphe', api_graphe), web.get('/api/message', api_message),
        web.get('/api/workspaces', api_workspaces), web.post('/api/workspaces', api_choisir),
        web.get('/api/fichiers', api_fichiers), web.get('/api/fichier', api_lire), web.put('/api/fichier', api_ecrire),
        web.get('/api/etat', api_etat), web.post('/api/nettoyer', api_nettoyer), web.static('/web', ICI / 'web')])
    if NOVNC:
        app.add_routes([web.static('/novnc', NOVNC, follow_symlinks=True)])
    web.run_app(app, host='127.0.0.1', port=PORT, print=None)


if __name__ == '__main__':
    main()
