"""Las tres edades que no son la adulta: cachorra, joven y vieja.

La adulta es la de siempre, la que dibuja cada generar.py en su carpeta. Las
otras tres no son esa misma hoja estirada: son los mismos dibujos con otro
esqueleto (cabeza, torso, patas y porte), otros andares y sus rasgos encima.

- Cachorra: cabeza grande sobre un cuerpo corto. Los ojos no encogen, así que
  en proporción le comen media cara. Mofletes, y anda a saltitos. Es la única
  que sabe tropezarse (`trip`).
- Joven: larga de patas, estrecha y con la cabeza pequeña y alta. Lleva el
  flequillo de punta y zancadas largas.
- Vieja: la cabeza adelantada y hundida entre los hombros, los párpados caídos,
  las cejas pobladas y los colores apagados (`apagar`). Y además, lo suyo de
  cada especie (`VEJEZ`): la barba, los bigotes, las orejas que ya no se tienen.

Cada edad de cada peso va en **un solo fichero**, con todas las poses dentro.
Con un PNG por pose serían casi cuatro mil ficheros más, cada uno con su
cabecera, su paleta repetida y su línea en el código. El fichero es un PNG
válido —se ve la hoja de `idle`— con las demás poses en trozos `poSe`, que
comparten su paleta; lo abre `src/game/paquete.ts`. Las que miran a la
izquierda no van: son las de la derecha del revés, y la app ya sabe girarlas.

De paso escribe dónde cae la cabeza en cada fotograma, para colgarle los
accesorios: `src/components/anclajesEdades.ts`. No se mide en el PNG: el
generador sabe cuánto se ha movido respecto a la adulta, y lo de la adulta sí
está medido (accesorios/medir.py), así que se traslada.

Uso:  python edades.py [especie ...]
"""
import importlib.util
import json
import math
import os
import struct
import sys
import zlib

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
SALIDA = os.path.join(AQUI, 'edades')
ESPECIES = ['conejo', 'gatito', 'hamster', 'panda', 'rana',
            'perro', 'pinguino', 'unicornio', 'dinosaurio', 'zorro', 'tortuga', 'ninfa']
VARIANTES = ['normal', 'flaco', 'enclenque', 'obeso']

# Lo que cambia el esqueleto. `escala` es todo el bicho; `kx` y `ky`, el
# cuerpo a lo ancho y a lo alto (desde los pies); `cabeza`, la cabeza, que
# además baja o sube con el cuello. `porte` es cuánto la adelanta y la hunde de
# frente, y `perfil`, de lado y en las posturas echadas.
EDADES = {
    'cachorra': dict(escala=0.80, kx=0.96, ky=0.78, cabeza=1.14, porte=(0, 0), perfil=(0, 0), tumbada=(0, 1.5)),
    'joven': dict(escala=0.97, kx=0.80, ky=1.13, cabeza=0.88, porte=(0, 0), perfil=(0, 0), tumbada=(0, -1.0)),
    'vieja': dict(escala=0.97, kx=1.04, ky=0.93, cabeza=1.0, porte=(0, 2.6), perfil=(3.6, 3.4), tumbada=(1.0, 1.6)),
}
CUELLO = 40.0
PIES = 61.5

# Los andares: lo mismo que `side_cycle` del panda.
ANDARES = {
    'cachorra': dict(stride=3.2, lift=3.0, bob=4, arm=3, lean=-2, hand_y=49),
    'joven': dict(stride=5.6, lift=3.6, bob=2, arm=5.5, lean=5, hand_y=49),
    'vieja': dict(stride=2.4, lift=1.0, bob=0, arm=2, lean=5, hand_y=51),
}
SIN_IZQUIERDA = ('walk_left', 'run_left')


def apagar(rgb):
    """El color de una vieja: pierde color y se aclara un poco.

    Es la misma cuenta, con enteros, que `apagar` en src/game/colores.ts: la app
    la hace con los colores que elige cada uno. Si cambia aquí, cambia allí.
    """
    r, g, b = (int(v) for v in rgb)
    gris = (r * 299 + g * 587 + b * 114) // 1000
    fuera = []
    for v in (r, g, b):
        v = (v * 58 + gris * 42) // 100
        fuera.append(v + (255 - v) * 7 // 100)
    return tuple(fuera)


def cargar(especie):
    sys.path.insert(0, AQUI)
    ruta = os.path.join(AQUI, especie, 'generar.py')
    spec = importlib.util.spec_from_file_location(f'gen_{especie}', ruta)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod
    spec.loader.exec_module(mod)
    if especie == 'panda':
        mod.posturas.montar(mod, vars(mod))
        return mod, mod
    return mod, mod.g


# ---------------------------------------------------------------- los rasgos
CANA = (236, 234, 230)
CANA_SH = (190, 188, 194)
# En las que ya son casi blancas, las canas son grises.
CANA_GRIS = (204, 202, 212)
CANA_GRIS_SH = (158, 156, 172)
CLARITAS = ('conejo', 'unicornio')

CEJAS = {  # la izquierda; la derecha se espeja
    None:    ['..TT..', 'TTTTT.', 'T...TT'],
    'sad':   ['...TTT', '.TTTT.', 'TT....'],
    'angry': ['TTT...', '.TTTT.', '....TT'],
}
# El párpado que se cae hacia fuera. `L` es el párpado y el resto, el ojo.
OJO_VIEJO = {
    8: ['..LLLLLL', 'LLKXWWKK', 'KKXXWWKK', 'KKUUKKKK', '.KUUUKK.', '..KKKK..'],
    6: ['..LLLL', 'LLWKKK', 'KWWKKK', 'KKKKKK', '.KKKK.'],
    5: ['..LLL', 'LLWKK', 'KWKKK', '.KKK.'],
}
OJO_VIEJO_RANA = ['...LLLLL', 'LLLKKKKK', 'KWWKKKKK', 'KKKKKKKK', '.KKKKKK.', '..KKKK..']


def rasgos(especie, g, mod, edad):
    """Lo que cada edad pinta en la cabeza: (antes de la cara, después)."""
    import posturas
    gota, union, suave, pol, ell, cap = posturas.gota, posturas.union, posturas.suave, posturas.pol, posturas.ell, posturas.cap
    ns = vars(mod)
    pelo = {'panda': 'CREAM', 'rana': 'SKIN', 'pinguino': 'PLUMA', 'dinosaurio': 'PIEL', 'tortuga': 'PIEL',
            'ninfa': 'AMARILLO'}.get(especie) or ('FUR' if 'FUR' in ns else 'PELO')
    claro, oscuro = (CANA_GRIS, CANA_GRIS_SH) if especie in CLARITAS else (CANA, CANA_SH)
    claro, oscuro = g.C(*claro), g.C(*oscuro)
    g.GCOL['T'] = claro
    del_bicho = [n for z in ('principal', 'secundario') for n in mod.ZONAS_COLOR[z] if n != 'OUT']

    def mechon(cv, Q, vista):
        """El flequillo de punta de la joven, detrás de la cabeza."""
        if especie in ('unicornio', 'dinosaurio', 'pinguino', 'ninfa'):
            return  # ya llevan cuerno, pinchos o copete
        y = {'rana': 14, 'conejo': 10}.get(especie, 9)
        x = 32 if vista != 'lado' else 34
        if especie == 'rana':
            return
        g.part(cv, Q, union(gota(x - 2, y + 2, x - 6.5, y - 5.5, 2.8, 0.9), gota(x + 0.5, y + 2, x + 0.5, y - 8.5, 3.0, 0.9),
                            gota(x + 3, y + 2, x + 7, y - 4.5, 2.6, 0.9)), ns[pelo])

    def en_el_pelo(cv, Q, cara, f, col):
        """Pinta f sólo donde hay pelo de la cara: ni ojos ni boca."""
        es = np.zeros(cv.shape[:2], bool)
        for n in del_bicho:
            es |= (cv == ns[n]).all(-1)
        cv[es & cara & f(*Q)] = col

    def pieza(cv, Q, f, sh=(0.8, 1.2)):
        g.part(cv, Q, f, claro, shade=oscuro, sh=sh)

    def barba(cv, Q, vista, largo=8.0, ancho=5.5, y=38.0):
        if vista == 'lado':
            pieza(cv, Q, suave((42, y - 3), (51, y - 4), (51, y + 1), (48.5, y + largo), (44, y + largo * 0.55)))
        else:
            pieza(cv, Q, suave((32 - ancho, y - 1), (32 + ancho, y - 1), (32 + ancho * 0.75, y + largo * 0.5), (32.6, y + largo),
                               (32 - ancho * 0.75, y + largo * 0.5)))

    def bigotes(cv, Q, vista, y=33.0, sale=17.0, cae=7.0):
        """Largos y vencidos: asoman por los lados de la cara."""
        lados = (1,) if vista == 'lado' else (-1, 1)
        x0 = 48 if vista == 'lado' else 32
        for s in lados:
            for k in (0, 1):
                a = (x0 - 1.5 if vista == 'lado' else x0 + s * 9, y + k * 2.2)
                b = (x0 + s * (10 if vista == 'lado' else sale + 5 - k * 2), y + cae * (0.55 + k * 0.55))
                g.part(cv, Q, cap(*a, *b, 0.75), claro, outline=False)

    def patillas(cv, Q, cara, vista, y=31.0, cae=5.0):
        """Los carrillos canos, con un mechón que asoma por abajo."""
        for s in ((-1,) if vista == 'lado' else (-1, 1)):
            x = 32 + s * (16 if vista != 'lado' else 12)
            pieza(cv, Q, gota(x, y + 2, x + s * 3.5, y + 2 + cae, 2.6, 0.9))
            en_el_pelo(cv, Q, cara, ell(x + s * 1.5, y, 4.4, 5.2), claro)

    def sienes(cv, Q, cara, vista, y=24.0, x=17.5, ancho=4.2, alto=7.0):
        for s in ((-1,) if vista == 'lado' else (-1, 1)):
            en_el_pelo(cv, Q, cara, ell(32 + s * x, y, ancho, alto), claro)

    def arrugas(cv, Q, cara, vista):
        sombra = ns[{'rana': 'SKIN_SH', 'dinosaurio': 'PIEL_SH', 'tortuga': 'PIEL_FAR'}.get(especie, pelo)]
        if vista == 'lado':
            en_el_pelo(cv, Q, cara, union(cap(33, 32, 38, 34, 0.6), cap(32, 35, 37, 37, 0.6)), sombra)
        else:
            for s in (-1, 1):
                en_el_pelo(cv, Q, cara, union(cap(32 + s * 13, 33.0, 32 + s * 18, 31.4, 0.6), cap(32 + s * 12, 35.8, 32 + s * 17, 34.4, 0.6)), sombra)

    def penacho(cv, Q, vista, y=19.0):
        """Las cejas de pluma, que le salen de la cara."""
        for s in ((-1,) if vista == 'lado' else (-1, 1)):
            x = 32 + s * 10 if vista != 'lado' else 38
            pieza(cv, Q, union(gota(x, y, x + s * 11, y - 1.5, 2.0, 1.4), gota(x + s * 10, y - 1.5, x + s * 16, y + 5, 1.6, 0.8)))

    def verrugas(cv, Q, cara, vista):
        for x, y, r in (((24, 21, 1.5), (30, 34, 1.7), (24, 32, 1.4)) if vista == 'lado'
                        else ((14.5, 24, 1.6), (49, 26, 1.8), (18, 36, 1.5), (44.5, 37, 1.6), (36, 19.5, 1.3))):
            en_el_pelo(cv, Q, cara, ell(x, y, r, r), ns['SPOT'])

    def de_vieja(cv, Q, cara, vista, p):
        if vista == 'espalda':
            en_el_pelo(cv, Q, cara, union(ell(32, 33, 12, 5.5), ell(25, 27, 2.0, 6), ell(39, 27, 2.0, 6), ell(32, 25, 2.0, 7)), claro)
            return
        if especie == 'panda':
            sienes(cv, Q, cara, vista)
            barba(cv, Q, vista, 9, 6.5, 37.5)
        elif especie == 'conejo':
            sienes(cv, Q, cara, vista)
            bigotes(cv, Q, vista, 34, 17, 8)
            barba(cv, Q, vista, 5, 4.0, 38.5)
        elif especie == 'gatito':
            sienes(cv, Q, cara, vista, 28, 18.5, 3.4, 4.6)
            bigotes(cv, Q, vista, 34, 19, 9)
            barba(cv, Q, vista, 5, 4.5, 39)
        elif especie == 'hamster':
            patillas(cv, Q, cara, vista, 32, 4)
            bigotes(cv, Q, vista, 34, 14, 7)
        elif especie == 'rana':
            verrugas(cv, Q, cara, vista)
            arrugas(cv, Q, cara, vista)
            barba(cv, Q, vista, 6, 4.5, 39.5)
        elif especie == 'perro':
            if vista != 'lado':
                en_el_pelo(cv, Q, cara, union(ell(22, 15, 4.5, 3), ell(42, 13, 4.5, 3)), claro)
            barba(cv, Q, vista, 9, 7.0, 38)
        elif especie == 'pinguino':
            penacho(cv, Q, vista)
            barba(cv, Q, vista, 5, 5.0, 39.5)
        elif especie == 'unicornio':
            sienes(cv, Q, cara, vista, 28, 17)
            barba(cv, Q, vista, 11, 5.0, 38.5)
        elif especie == 'dinosaurio':
            arrugas(cv, Q, cara, vista)
            barba(cv, Q, vista, 10, 6.0, 38.5)
        elif especie == 'zorro':
            patillas(cv, Q, cara, vista, 32, 7)
            barba(cv, Q, vista, 7, 5.0, 38)
        elif especie == 'tortuga':
            arrugas(cv, Q, cara, vista)
            barba(cv, Q, vista, 12, 4.5, 38.5)
        elif especie == 'ninfa':
            penacho(cv, Q, vista, 19.5)
            barba(cv, Q, vista, 6, 5.5, 38.5)

    ojo_y = {'conejo': 26.0, 'gatito': 26.0, 'hamster': 26.2, 'panda': 26.3, 'rana': 12.5}
    ojo_x = {'conejo': 8, 'gatito': 8, 'hamster': 9, 'panda': 8, 'rana': 10.5}

    def cejas(cv, Mh, vista, p):
        """Encima de todo, que asomen por fuera del ojo."""
        if vista == 'espalda' or p['eyes'] == 'dead' and especie == 'rana':
            return
        k = round((p.get('rot', 0) + p.get('hrot', 0)) / 90) if vista != 'lado' else 0
        esq = getattr(mod, 'ESQ', None)
        x, y = (esq['ojo_x'], esq['ceja_y']) if esq else (ojo_x[especie], 4.4 if especie == 'rana' else ojo_y[especie] - 7.6)
        filas = CEJAS[p.get('brows')]
        if vista == 'lado':
            lado = esq['lado_ojo'][0] if esq else {'rana': 39.0, 'hamster': 40.2}.get(especie, 40.8)
            ax, ay = g.fwd(Mh, (lado + 0.6, y))
            g.glyph(cv, filas, ax, ay, 0, mirror=True, outline=ns['OUT'])
            return
        for s in (-1, 1):
            ax, ay = g.fwd(Mh, (32 + s * (x + 0.8), y))
            g.glyph(cv, filas, ax, ay, k, mirror=(s == 1), outline=ns['OUT'])

    def envolver(cara, vista):
        def f(cv, Mh, p, seguir):
            Q = g.coords(Mh)
            if edad == 'joven':
                mechon(cv, Q, vista)
            antes = cv.copy()
            A = seguir()
            if edad == 'vieja':
                de_vieja(cv, Q, (antes != cv).any(-1), vista, p)
                cejas(cv, Mh, vista, p)
            return A
        return f
    return envolver


def poner_edad(especie, mod, g, edad):
    """Deja el generador listo para dibujar esa edad."""
    import comun
    e = EDADES[edad]
    ns = vars(mod)
    baja = (1 - e['ky']) * (PIES - CUELLO)

    def ajuste(M, vista):
        dx, dy = {'frente': e['porte'], 'lado': e['perfil'], 'postura': e['tumbada']}[vista]
        sube = 0 if vista == 'postura' else baja
        eje = (32, CUELLO) if vista != 'postura' else (32, 36)
        return M @ g.T(dx, dy + sube) @ g.S(e['cabeza'], e['cabeza'], eje)
    g.AJUSTE_CABEZA = ajuste

    envolver = rasgos(especie, g, mod, edad)
    if hasattr(mod, 'ESQ'):  # las de comun.py: la cara es un cierre, y lee estas dos al vuelo
        import types
        frente, lado, nuca = envolver(None, 'frente'), envolver(None, 'lado'), envolver(None, 'espalda')
        cabeza, lado_cabeza, de_espaldas = ns['cabeza'], ns['lado_cabeza'], g.NUCA
        # La cabeza va antes que los ojos, y en_el_pelo no pisa lo que no es pelo.
        ns['cabeza'] = lambda L: frente(L.cv, L.Mh, L.p, lambda: cabeza(L))
        ns['lado_cabeza'] = lambda L: lado(L.cv, L.Mh, L.p, lambda: lado_cabeza(L))
        g.NUCA = lambda L: nuca(L.cv, L.Mh, L.p, lambda: de_espaldas(L))
        if edad == 'vieja':
            comun.CEJA = ['...']  # la fina de siempre: ya van las pobladas
            g.BROWS = {k: ['...'] for k in g.BROWS}
    else:
        frente, lado, nuca = envolver(None, 'frente'), envolver(None, 'lado'), envolver(None, 'espalda')
        cara, de_lado, de_espaldas = ns['cara'], ns['cara_de_lado'], g.NUCA
        ns['cara'] = lambda cv, Mh, p: frente(cv, Mh, p, lambda: cara(cv, Mh, p))
        ns['cara_de_lado'] = lambda cv, Mh, p: lado(cv, Mh, p, lambda: de_lado(cv, Mh, p))
        g.NUCA = lambda L: nuca(L.cv, L.Mh, L.p, lambda: de_espaldas(L))
        if edad == 'vieja':
            g.BROWS = {k: ['.....'] for k in g.BROWS}

    if edad == 'cachorra':
        g.DEF['blush'] = 'pink'
    if edad == 'vieja':
        ancho = len(g.EYES['open'][0][2])
        g.EYES = dict(g.EYES)
        g.EYES['open'] = (OJO_VIEJO_RANA if especie == 'rana' else OJO_VIEJO[ancho], True)
        # Los colores, apagados: en el propio array, que así cambian en todas
        # partes (los glifos, los valores por defecto…) a la vez.
        for zona in ('principal', 'secundario'):
            for n in mod.ZONAS_COLOR[zona]:
                ns[n][:3] = apagar(ns[n][:3])
        if especie == 'tortuga':
            for n in ('CAPARAZON', 'CAPARAZON_SH', 'CAPARAZON_HI'):
                ns[n][:3] = apagar(ns[n][:3])
        if especie == 'conejo':
            for poses in g.ANIMS.values():
                for p in poses:
                    p.setdefault('orejas', 62)

    paso = g.side_cycle(**ANDARES[edad])
    for nuevo, p in zip(paso, g.ANIMS['walk_right']):
        p.update({k: nuevo[k] for k in ('oy', 'rot', 'hrot', 'nf', 'ff', 'nh', 'fh')})
    if edad == 'cachorra':
        g.ANIMS['trip'] = tropiezo(g)
    for n in SIN_IZQUIERDA:
        del g.ANIMS[n]


def tropiezo(g):
    """Se le enredan las patas y da de morros. Mirando a la derecha."""
    base = dict(side=True, flip=False, hdy=0, hrot=0, mouth='w', eyes='open', fx=[], ox=0, oy=0, meneo=0.0)
    corre = dict(nf=(4, 2), ff=(-4, 0), nh=(38, 47), fh=(25, 47))
    cae = dict(nf=(-6, 3), ff=(-8, 1), nh=(44, 44), fh=(40, 42))
    return [
        dict(base, **corre, rot=4, mouth='pant'),
        dict(base, **cae, rot=14, ox=-3, oy=-2, eyes='wide', mouth='pant'),
        dict(base, **cae, rot=46, ox=-10, oy=-3, eyes='wide', mouth='pant'),
        dict(base, **cae, rot=64, ox=-15, oy=-5, eyes='squeeze', fx=[('puff', 54, 59, 0)]),
        dict(base, **cae, rot=64, ox=-15, oy=-5, eyes='squeeze'),
        dict(base, **corre, rot=12, ox=-2, eyes='blink'),
    ]


# ---------------------------------------------------------------- el fichero
def trozo(tipo, datos):
    return struct.pack('>I', len(datos)) + tipo + datos + struct.pack('>I', zlib.crc32(tipo + datos))


def comprimir(indices):
    """Los píxeles de una hoja, como van en un PNG. Cada fila impar es igual que
    la de encima (el dibujo va a x2), así que se dice que es la misma."""
    filas = b''.join(b'\0' + f.tobytes() if y % 2 == 0 else b'\2' + bytes(len(f)) for y, f in enumerate(indices))
    mejor = None
    for estrategia in range(4):
        z = zlib.compressobj(9, zlib.DEFLATED, 15, 9, estrategia)
        d = z.compress(filas) + z.flush()
        if mejor is None or len(d) < len(mejor):
            mejor = d
    return mejor


def guardar_paquete(g, hojas, ruta):
    claves = {n: np.where(h[..., 3] == 255, g._empaquetar(h[..., :3]), -1) for n, h in hojas.items()}
    colores = sorted(set(np.concatenate([np.unique(c) for c in claves.values()]).tolist()) - {-1})
    assert len(colores) <= 255, ruta
    tabla = np.array([-1] + colores)
    alto, ancho = claves['idle'].shape
    paleta = bytes(3) + b''.join(bytes(((c >> 16) & 255, (c >> 8) & 255, c & 255)) for c in colores)
    datos = {n: comprimir(np.searchsorted(tabla, c).astype(np.uint8)) for n, c in claves.items()}
    with open(ruta, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        f.write(trozo(b'IHDR', struct.pack('>IIBBBBB', ancho, alto, 8, 3, 0, 0, 0)))
        f.write(trozo(b'PLTE', paleta))
        f.write(trozo(b'tRNS', b'\0'))
        f.write(trozo(b'IDAT', datos.pop('idle')))
        for n in sorted(datos):
            f.write(trozo(b'poSe', n.encode() + b'\0' + datos[n]))
        f.write(trozo(b'IEND', b''))


# ---------------------------------------------------------------- dibujar
def variante(g, nombre):
    v = g.VARIANTS.get(nombre)
    g.BODY_KX, g.BODY_KY, g.RIBS, g.CHAR_SCALE = (v['kx'], v['ky'], v['ribs'], v.get('scale', 1.0)) if v else (1.0, 1.0, False, 1.0)
    return v


def pose_de(g, v, anim, pose):
    if not v:
        return pose
    q = g.variant_pose(pose, v)
    if anim == 'trip':  # se cae igual de fuerte pese lo que pese
        q = {**q, **{k: pose[k] for k in ('rot', 'ox', 'oy', 'eyes')}}
    return q


def pies_de(rgba):
    return int(np.nonzero(rgba[..., 3].any(1))[0].max()) + 1


def cabezas(especie):
    """La adulta, sin tocar sus hojas: dónde tiene la cabeza en cada fotograma
    (la matriz) y los pies de `idle`."""
    mod, g = cargar(especie)
    donde, pies = {}, {}
    for nombre in VARIANTES:
        v = variante(g, nombre)
        for anim, poses in g.ANIMS.items():
            for i, pose in enumerate(poses):
                cv = g.render_pose(pose_de(g, v, anim, pose))
                donde.setdefault((nombre, anim), []).append(g.CABEZA)
                if anim == 'idle' and i == 0:
                    pies[nombre] = pies_de(cv)
    return donde, pies


def dibujar(especie, edad):
    """Los cuatro pesos de una edad. Devuelve lo mismo que `cabezas`."""
    mod, g = cargar(especie)
    poner_edad(especie, mod, g, edad)
    e = EDADES[edad]
    efectos = {'panda': ['draw_bamboo'], 'gatito': ['draw_fish'], 'conejo': ['draw_carrot'], 'hamster': ['draw_seed'],
               'rana': ['draw_fly', 'cama']}.get(especie, ['comida', 'cama'])
    g.preparar_zonas(mod, mod.ZONAS_COLOR, [n for n in efectos if n in vars(mod)])
    g._ZONA['poner'](g._ZONA['centinelas'])
    os.makedirs(SALIDA, exist_ok=True)
    donde, pies = {}, {}
    for nombre in VARIANTES:
        v = variante(g, nombre)
        g.BODY_KX *= e['kx']
        g.BODY_KY *= e['ky']
        g.CHAR_SCALE *= e['escala']
        hojas = {}
        for anim, poses in g.ANIMS.items():
            tira = []
            for i, pose in enumerate(poses):
                cv = g.render_pose(pose_de(g, v, anim, pose))
                donde.setdefault((nombre, anim), []).append(g.CABEZA)
                if anim == 'idle' and i == 0:
                    pies[nombre] = pies_de(cv)
                tira.append(cv)
            hoja = np.concatenate(tira, axis=1).repeat(g.UP, axis=0).repeat(g.UP, axis=1)
            g.cerrar_zonas(hoja, f'{especie}/{edad}/{nombre}/{anim}')
            hojas[anim] = hoja
        guardar_paquete(g, hojas, os.path.join(SALIDA, f'{especie}_{edad}_{nombre}.png'))
    return donde, pies


def trabajo(par):
    especie, edad = par
    return par, (dibujar(especie, edad) if edad else cabezas(especie))


# ---------------------------------------------------------------- los anclajes
INCLINACION_MAX = 14  # como en accesorios/medir.py: más torcida, sin accesorios


def anclajes(hecho, especies):
    """Dónde cae el cuello en cada fotograma de cada edad.

    Con eso basta: el gorro y las gafas están respecto al cuello donde en la
    adulta, a la escala de esta cabeza.
    """
    texto = open(os.path.join(RAIZ, 'src', 'components', 'anclajesMascota.ts'), encoding='utf-8').read()
    medidas = json.loads(texto[texto.index('> = {') + 4:].strip().rstrip(';'))
    fuera = {}
    for especie in especies:
        adulta, pies_a = hecho[especie, None]
        fuera[especie] = {}
        for edad, e in EDADES.items():
            suya, pies = hecho[especie, edad]
            fuera[especie][edad] = {}
            for v in VARIANTES:
                m = medidas[especie][v]
                k = e['escala'] * e['cabeza']
                poses = {}
                chin = None
                for (nombre, anim), matrices in sorted(suya.items()):
                    if nombre != v:
                        continue
                    codigo = ''
                    for i, M in enumerate(matrices):
                        # El tropiezo no lo tiene la adulta: sale de su primer paso.
                        de, j = ('walk_right', 0) if anim == 'trip' else (anim, i)
                        f = m['poses'][de]['f'][j]
                        torcida = abs(math.degrees(math.atan2(M[1][0], M[0][0]))) > INCLINACION_MAX + 1
                        if f is None or anim == 'trip' and torcida:
                            codigo += '----'
                            continue
                        x, y = f[4] / 2, f[5] / 2
                        x, y, _ = M @ np.linalg.inv(adulta[v, de][j]) @ np.array([x, y, 1.0])
                        if anim == 'idle' and i == 0:
                            chin = y
                        a, b = (min(255, max(0, round(n * 4))) for n in (x, y))
                        codigo += f'{a:02x}{b:02x}'
                    poses[anim] = codigo
                adulta_chin = m['poses']['idle']['f'][0][5] / 2
                fuera[especie][edad][v] = {
                    'k': round(k, 3),
                    'espalda': [round(m['espalda'][0] * e['kx'] * e['escala'], 3),
                                round(m['espalda'][1] * (pies[v] - chin) / (pies_a[v] - adulta_chin), 3)],
                    'cuellos': poses,
                }
    return fuera


CABECERA = '''/**
 * Los sprites de cachorra, joven y vieja, y dónde les caen los accesorios.
 *
 * GENERADO por assets/mascotas/edades.py: no se toca a mano. Cómo es el
 * fichero de cada una está en `src/game/paquete.ts`.
 *
 * De los anclajes se guarda el cuello en cada fotograma, en medios píxeles de
 * la hoja y en hexadecimal (xxyy; `----` si va sin accesorios). Lo demás está
 * respecto a él donde en la adulta (`anclajesMascota.ts`), a escala `k`.
 */
import type { Especie } from '../game/mascotas';
import type { EstadoSprite, Variante } from './hojasMascota';

/** Las edades con dibujos propios. La adulta es la de `hojasMascota.ts`. */
export type EdadDibujada = 'cachorra' | 'joven' | 'vieja';

export type AnclajesEdad = {
  k: number;
  espalda: [number, number];
  cuellos: Partial<Record<EstadoSprite, string>>;
};

'''


def escribir(datos):
    with open(os.path.join(RAIZ, 'src', 'components', 'hojasEdades.ts'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(CABECERA)
        f.write('export const PAQUETES: Record<Especie, Record<EdadDibujada, Record<Variante, number>>> = {\n')
        for especie in ESPECIES:
            f.write(f'  {especie}: {{\n')
            for edad in EDADES:
                f.write(f'    {edad}: {{\n')
                for v in VARIANTES:
                    f.write(f"      {v}: require('../../assets/mascotas/edades/{especie}_{edad}_{v}.png'),\n")
                f.write('    },\n')
            f.write('  },\n')
        f.write('};\n')
    with open(os.path.join(RAIZ, 'src', 'components', 'anclajesEdades.ts'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(CABECERA.replace('Los sprites de cachorra, joven y vieja, y dónde les caen los accesorios.',
                                 'Dónde caen los accesorios en la cachorra, la joven y la vieja.')
                .replace(' Cómo es el\n * fichero de cada una está en `src/game/paquete.ts`.', '')
                .replace("/** Las edades con dibujos propios. La adulta es la de `hojasMascota.ts`. */\nexport type EdadDibujada = 'cachorra' | 'joven' | 'vieja';\n\n", '')
                .replace("import type { EstadoSprite", "import type { EdadDibujada } from './hojasEdades';\nimport type { EstadoSprite"))
        f.write('export const ANCLAJES_EDAD: Record<Especie, Record<EdadDibujada, Record<Variante, AnclajesEdad>>> = ')
        f.write(json.dumps(datos, separators=(',', ':')) + ';\n')
    # Los tipos de los anclajes, sólo donde se usan.
    ruta = os.path.join(RAIZ, 'src', 'components', 'hojasEdades.ts')
    t = open(ruta, encoding='utf-8').read()
    a, b = t.index('export type AnclajesEdad'), t.index('export const PAQUETES')
    t = (t[:a] + t[b:]).replace("import type { EstadoSprite, Variante }", "import type { Variante }")
    a, b = t.index(' *\n * De los anclajes'), t.index(' */')
    t = (t[:a] + t[b:]).replace(', y dónde les caen los accesorios.', '.')
    open(ruta, 'w', encoding='utf-8', newline='\n').write(t)


def main(args):
    from multiprocessing import Pool
    especies = args or ESPECIES
    with Pool(min(12, os.cpu_count() or 1)) as pool:
        hecho = dict(pool.imap_unordered(trabajo, [(e, d) for e in especies for d in [None, *EDADES]]))
    datos = anclajes(hecho, especies)
    if especies == ESPECIES:
        escribir(datos)
    peso = sum(os.path.getsize(os.path.join(SALIDA, f)) for f in os.listdir(SALIDA))
    print(f'{len(os.listdir(SALIDA))} ficheros, {peso / 1e6:.2f} MB')


if __name__ == '__main__':
    main(sys.argv[1:])
