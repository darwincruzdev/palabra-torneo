"""Hoja de envidia: el mismo cuerpo que idle, con cara de reojo y nubecilla.

No redibuja al bicho. Parte de la hoja `idle` de cada especie, peso y edad,
cambia ojos y boca y añade la nube morada. Así el contorno, la paleta, el
recoloreo y los anclajes de los accesorios siguen siendo los de siempre.

El estilo es el de la propuesta aprobada: ojos entrecerrados mirando de
reojo a la derecha, boquita gruñona y nube con puntito.

Uso:  python envidia.py
"""
from __future__ import annotations

import importlib.util
import os
import struct
import sys
import zlib

import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
ESPECIES = [
    'conejo', 'gatito', 'hamster', 'panda', 'rana', 'perro',
    'pinguino', 'unicornio', 'dinosaurio', 'zorro', 'tortuga', 'ninfa',
]
VARIANTES = ['normal', 'flaco', 'enclenque', 'obeso']
EDADES = ['cachorra', 'joven', 'vieja']

NUBE_OUT = np.array([58, 24, 92, 255], np.uint8)
NUBE = np.array([155, 77, 224, 255], np.uint8)
NUBE_HI = np.array([216, 166, 255, 255], np.uint8)
NUBE_SH = np.array([118, 48, 180, 255], np.uint8)
BLANCO = np.array([255, 255, 255, 255], np.uint8)

NUBE_PIX = [
    '....oooo....',
    '..ooHHHHoo..',
    '.oHHlHHHHHo.',
    '.oHlHHHHHHo.',
    'oHHHHHHHHHHo',
    'oHHHHHHHHSSo',
    '.ooHHHHHHHoo',
    '...oooooo...',
    '..oo........',
    '.oHHo.......',
    '..oo........',
]
NUBE_TINTA = {'o': NUBE_OUT, 'H': NUBE, 'l': NUBE_HI, 'S': NUBE_SH}
FLOTA = (0, -1, -1, 0, 1, 0)

SMALL = {
    0: ['FFFFFF', 'LLSSFF', 'WWLLLL', 'WWKWKK', 'WWKKKK', 'FWWKKF'],
    1: ['FFFFFF', 'FFSSLL', 'LLLLKK', 'WWKWKK', 'WWKKKK', 'FWWKKF'],
}
BIG = {
    0: [
        'FFFFFFFF', 'FSSSFFFF', 'LLLLSSSF', 'WWWKLLLL',
        'WWWKWKKK', 'WWKKKKKK', 'FWWKKKKF', 'FWWKKKKF',
    ],
    1: [
        'FFFFFFFF', 'FFFFSSSF', 'FSSSLLLL', 'LLLLKKKK',
        'WWWKWKKK', 'WWKKKKKK', 'FWWKKKKF', 'FWWKKKKF',
    ],
}
PANDA = {
    0: ['PPPPPP', 'WWWKKP', 'WWKWKK', 'WWKKKK', 'PWWKKP'],
    1: ['PPPPPP', 'PPWKKK', 'WWKWKK', 'WWKKKK', 'PWWKKP'],
}

OJOS_ADULTA = {
    'conejo': (23, 35, 32, 6, 6),
    'dinosaurio': (19, 37, 28, 8, 8),
    'gatito': (22, 36, 28, 6, 6),
    'hamster': (21, 37, 29, 6, 6),
    'ninfa': (20, 36, 28, 8, 8),
    'panda': (23, 36, 29, 5, 5),
    'perro': (19, 37, 28, 8, 8),
    'pinguino': (19, 37, 28, 8, 8),
    'rana': (19, 37, 16, 8, 8),
    'tortuga': (19, 37, 27, 8, 8),
    'unicornio': (20, 38, 28, 8, 8),
    'zorro': (19, 37, 28, 8, 8),
}
NUBE_SITIO = {
    'conejo': (45, 9),
    'dinosaurio': (50, 3),
    'gatito': (48, 3),
    'hamster': (51, 1),
    'ninfa': (48, 3),
    'panda': (51, 1),
    'perro': (51, 1),
    'pinguino': (48, 3),
    'rana': (47, 4),
    'tortuga': (49, 3),
    'unicornio': (51, 2),
    'zorro': (31, 3),
}
CEJAS_ADULTA = {
    'dinosaurio': [(23, 25), (24, 25), (22, 26), (39, 25), (40, 25), (41, 26)],
    'ninfa': [(24, 25), (25, 25), (23, 26), (38, 25), (39, 25), (40, 26)],
    'perro': [(23, 25), (24, 25), (22, 26), (39, 25), (40, 25), (41, 26)],
    'pinguino': [(23, 25), (24, 25), (22, 26), (39, 25), (40, 25), (41, 26)],
    'tortuga': [(23, 24), (24, 24), (22, 25), (39, 24), (40, 24), (41, 25)],
    'unicornio': [(23, 26), (24, 26), (22, 27), (41, 27)],
    'zorro': [(23, 24), (24, 24), (22, 25), (39, 24), (40, 24), (41, 25)],
}


def C(h):
    return np.array([int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255], np.uint8)


def guardar8(rgba, ruta):
    """PNG indexado de 8 bits, como el resto de hojas. Pillow bajaría a 4."""
    alfa = rgba[..., 3]
    clave = g._empaquetar(rgba[..., :3])
    colores = np.unique(clave[alfa == 255])
    indices = np.zeros(alfa.shape, np.uint8)
    indices[alfa == 255] = 1 + np.searchsorted(colores, clave[alfa == 255])
    paleta = bytes(3)
    for c in colores.tolist():
        paleta += bytes(((c >> 16) & 255, (c >> 8) & 255, c & 255))
    alto, ancho = indices.shape
    crudo = b''.join(b'\0' + indices[y].tobytes() for y in range(alto))
    with open(ruta, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        f.write(trozo(b'IHDR', struct.pack('>IIBBBBB', ancho, alto, 8, 3, 0, 0, 0)))
        f.write(trozo(b'PLTE', paleta))
        f.write(trozo(b'tRNS', b'\0'))
        f.write(trozo(b'IDAT', zlib.compress(crudo, 9)))
        f.write(trozo(b'IEND', b''))


_spec = importlib.util.spec_from_file_location(
    'panda_generar', os.path.join(AQUI, 'panda', 'generar.py')
)
g = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(g)


def a64(hoja):
    rgba = np.array(hoja.convert('RGBA'))
    return [rgba[::2, i * 128:(i + 1) * 128:2].copy() for i in range(6)]


def a128(frames):
    hoja = np.zeros((128, 768, 4), np.uint8)
    for i, fr in enumerate(frames):
        hoja[:, i * 128:(i + 1) * 128] = np.repeat(np.repeat(fr, 2, 0), 2, 1)
    return hoja


def dentro(x, y):
    return 0 <= x < 64 and 0 <= y < 64


def opaco(px):
    return int(px[3]) == 255


def suma(px):
    return int(px[0]) + int(px[1]) + int(px[2])


def oscuro(px):
    return opaco(px) and suma(px) < 100


def blanco_puro(px):
    return opaco(px) and int(px[0]) == 255 and int(px[1]) == 255 and int(px[2]) == 255


def cajas_ojos(fr):
    """Los dos ojos, sin bajar a las patas ni al pico."""
    visto = np.zeros((64, 64), bool)
    comps = []
    for y in range(10, 46):
        for x in range(8, 56):
            if visto[y, x] or not oscuro(fr[y, x]):
                continue
            pila = [(x, y)]
            visto[y, x] = True
            pts = []
            while pila:
                px, py = pila.pop()
                pts.append((px, py))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = px + dx, py + dy
                    if dentro(nx, ny) and not visto[ny, nx] and oscuro(fr[ny, nx]):
                        visto[ny, nx] = True
                        pila.append((nx, ny))
            extra = []
            for px, py in pts:
                for dx in range(-1, 2):
                    for dy in range(-1, 2):
                        nx, ny = px + dx, py + dy
                        if dentro(nx, ny) and blanco_puro(fr[ny, nx]):
                            extra.append((nx, ny))
            todos = list({*pts, *extra})
            xs = [p[0] for p in todos]
            ys = [p[1] for p in todos]
            bw, bh = max(xs) - min(xs) + 1, max(ys) - min(ys) + 1
            if 8 <= len(todos) <= 80 and 4 <= bw <= 10 and 3 <= bh <= 10 and max(ys) <= 45:
                comps.append((min(xs), min(ys), max(xs), max(ys), bw, bh, len(todos)))
    mejor = None
    for i, a in enumerate(comps):
        for b in comps[i + 1:]:
            izq, der = (a, b) if a[0] < b[0] else (b, a)
            if abs(((izq[1] + izq[3]) / 2) - ((der[1] + der[3]) / 2)) > 3:
                continue
            if der[0] - izq[2] < 2:
                continue
            medio = (izq[2] + der[0]) / 2
            puntos = izq[6] + der[6] - abs(medio - 32)
            if mejor is None or puntos > mejor[0]:
                mejor = (puntos, izq, der)
    if mejor is None:
        return None
    return mejor[1][:4], mejor[2][:4]


def vecinos_piel(fr, x, y, radio=3):
    cols = []
    for dy in range(-radio, radio + 1):
        for dx in range(-radio, radio + 1):
            xx, yy = x + dx, y + dy
            if not dentro(xx, yy) or not opaco(fr[yy, xx]):
                continue
            p = fr[yy, xx]
            if oscuro(p) or blanco_puro(p):
                continue
            cols.append(tuple(int(v) for v in p))
    if not cols:
        return np.array([180, 180, 180, 255], np.uint8)
    vals, cuentas = np.unique(np.array(cols), axis=0, return_counts=True)
    return vals[int(np.argmax(cuentas))]


def color_mas_comun(cols, defecto):
    if not cols:
        return defecto
    vals, cuentas = np.unique(np.array(cols), axis=0, return_counts=True)
    return vals[int(np.argmax(cuentas))]


def color_contorno(fr):
    """El color del borde de la cabeza: el del párpado y la ceja."""
    cols = []
    for y in range(64):
        for x in range(64):
            if not opaco(fr[y, x]) or suma(fr[y, x]) < 80 or suma(fr[y, x]) > 420:
                continue
            borde = False
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                xx, yy = x + dx, y + dy
                if not dentro(xx, yy) or fr[yy, xx, 3] == 0:
                    borde = True
                    break
            if borde:
                cols.append(tuple(int(v) for v in fr[y, x]))
    return color_mas_comun(cols, np.array([40, 30, 40, 255], np.uint8))


def paleta_ojo(fr, caja):
    x0, y0, x1, y1 = caja
    tintas, fills = [], []
    for y in range(max(0, y0 - 4), y0):
        for x in range(max(0, x0 - 1), min(64, x1 + 2)):
            p = fr[y, x]
            if opaco(p) and not oscuro(p) and not blanco_puro(p) and suma(p) >= 280:
                fills.append(tuple(int(v) for v in p))
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if oscuro(fr[y, x]):
                tintas.append(tuple(int(v) for v in fr[y, x]))
    fill = color_mas_comun(fills, vecinos_piel(fr, (x0 + x1) // 2, max(0, y0 - 1)))
    sombras = []
    for y in range(max(0, y0 - 10), min(64, y1 + 3)):
        for x in range(max(0, x0 - 8), min(64, x1 + 9)):
            p = fr[y, x]
            if not opaco(p) or oscuro(p) or blanco_puro(p):
                continue
            if suma(fill) - 80 < suma(p) < suma(fill) - 12:
                if abs(int(p[0]) - int(fill[0])) < 50 and abs(int(p[2]) - int(fill[2])) < 50:
                    sombras.append(tuple(int(v) for v in p))
    sombra = color_mas_comun(sombras, np.array([
        max(0, int(fill[0]) - 22), max(0, int(fill[1]) - 22), max(0, int(fill[2]) - 22), 255
    ], np.uint8))
    linea = color_contorno(fr)
    if tintas:
        vals = np.unique(np.array(tintas), axis=0)
        tinta = vals[int(np.argmin([suma(v) for v in vals]))]
    else:
        tinta = np.array([16, 12, 16, 255], np.uint8)
    return fill, sombra, linea, tinta


def cajas_de(fr, especie):
    halladas = cajas_ojos(fr)
    if halladas is not None:
        return halladas
    x0, x1, y, w, h = OJOS_ADULTA[especie]
    return (x0, y, x0 + w - 1, y + h - 1), (x1, y, x1 + w - 1, y + h - 1)


def quitar_cejas(fr, especie, cajas, orig):
    izq, der = cajas
    adult_x0, adult_x1, adult_y, _, _ = OJOS_ADULTA[especie]
    dx = izq[0] - adult_x0
    dy = izq[1] - adult_y
    for x, y in CEJAS_ADULTA.get(especie, []):
        xx, yy = x + dx, y + dy
        if not dentro(xx, yy) or not opaco(fr[yy, xx]):
            continue
        if suma(fr[yy, xx]) < 280:
            fr[yy, xx] = vecinos_piel(orig, xx, yy)
    for caja in (izq, der):
        x0, y0, x1, y1 = caja
        for y in range(max(0, y0 - 4), y0):
            for x in range(max(0, x0 - 1), min(64, x1 + 2)):
                p = fr[y, x]
                if opaco(p) and (oscuro(p) or suma(p) < 280) and not blanco_puro(p):
                    piel = vecinos_piel(orig, x, y, 2)
                    if suma(piel) > 220:
                        fr[y, x] = piel


def pintar_ojos(fr, especie, cajas, orig):
    izq, der = cajas
    fill, sombra, linea, tinta = paleta_ojo(orig, izq)
    fill_d, sombra_d, linea_d, tinta_d = paleta_ojo(orig, der)

    if especie == 'panda':
        parche = vecinos_piel(orig, 24, 31)
        if suma(parche) > 280:
            parche = C('42384a')
        for caja in (izq, der):
            x0, y0, x1, y1 = caja
            for y in range(y0, y1 + 1):
                for x in range(x0, x1 + 1):
                    if oscuro(orig[y, x]) or blanco_puro(orig[y, x]):
                        fr[y, x] = parche
        mapa = {'P': parche, 'L': linea, 'K': tinta, 'W': BLANCO}
        for side, caja in enumerate((izq, der)):
            x0 = caja[0] - 1 if side == 0 else caja[0]
            y0 = caja[1]
            for dy, fila in enumerate(PANDA[side]):
                for dx, ch in enumerate(fila):
                    x, y = x0 + dx, y0 + dy
                    if not dentro(x, y):
                        continue
                    original = orig[y, x]
                    if tuple(original) == tuple(parche) or oscuro(original) or blanco_puro(original):
                        fr[y, x] = mapa[ch]
        for x, y in (
            (izq[0] - 1, izq[1] - 6), (izq[0], izq[1] - 6), (izq[0] + 1, izq[1] - 6),
            (izq[0] + 1, izq[1] - 5), (izq[0] + 2, izq[1] - 5), (izq[0] + 3, izq[1] - 5),
        ):
            for xx in (x, 63 - x):
                if dentro(xx, y) and opaco(fr[y, xx]) and not oscuro(fr[y, xx]):
                    fr[y, xx] = linea
        return

    quitar_cejas(fr, especie, cajas, orig)

    for side, caja, fill_s, sombra_s, linea_s, tinta_s in (
        (0, izq, fill, sombra, linea, tinta),
        (1, der, fill_d, sombra_d, linea_d, tinta_d),
    ):
        ancho = caja[2] - caja[0] + 1
        alto = caja[3] - caja[1] + 1
        filas = (BIG if ancho >= 8 or alto >= 8 or especie == 'rana' else SMALL)[side]
        for y in range(caja[1], caja[3] + 1):
            for x in range(caja[0], caja[2] + 1):
                if oscuro(orig[y, x]) or blanco_puro(orig[y, x]) or suma(orig[y, x]) < 180:
                    fr[y, x] = vecinos_piel(orig, x, y)
        x0, y0 = caja[0], caja[1]
        if alto < len(filas):
            filas = filas[len(filas) - alto:]
        if ancho < len(filas[0]):
            recorte = len(filas[0]) - ancho
            filas = [fila[recorte // 2: recorte // 2 + ancho] for fila in filas]
        for dy, fila in enumerate(filas):
            for dx, ch in enumerate(fila):
                x, y = x0 + dx, y0 + dy
                if not dentro(x, y):
                    continue
                local = orig[y, x]
                relleno = fill_s
                sombra_local = sombra_s
                if opaco(local) and not oscuro(local) and not blanco_puro(local) and suma(local) >= 180:
                    relleno = local
                    if suma(local) < suma(fill_s) - 8:
                        sombra_local = local
                mapa = {'F': relleno, 'S': sombra_local, 'L': linea_s, 'K': tinta_s, 'W': BLANCO}
                if ch == 'F':
                    fr[y, x] = mapa['F']
                    continue
                if not (caja[0] <= x <= caja[2] and caja[1] <= y <= caja[3]):
                    if ch in ('W', 'K') and dy >= len(filas) - 2:
                        if not opaco(local) or oscuro(local) or suma(local) < 180:
                            continue
                    else:
                        continue
                fr[y, x] = mapa[ch]

    for caja, hacia in ((izq, 1), (der, -1)):
        x0, y0, x1, y1 = caja
        cy = max(1, y0 - 3)
        if hacia > 0:
            pts = [(x0 + 1, cy), (x0 + 2, cy), (x0 + 3, cy), (x0 + 3, cy + 1), (min(x1, x0 + 4), cy + 1)]
        else:
            pts = [(x1 - 1, cy), (x1 - 2, cy), (x1 - 3, cy), (x1 - 3, cy + 1), (max(x0, x1 - 4), cy + 1)]
        for x, y in pts:
            if dentro(x, y) and opaco(fr[y, x]) and suma(fr[y, x]) > 180:
                fr[y, x] = linea


def buscar_nariz(fr, cajas):
    ojos_y = max(cajas[0][3], cajas[1][3])
    for y in range(ojos_y + 1, min(64, ojos_y + 8)):
        xs = [x for x in range(26, 38) if oscuro(fr[y, x])]
        if len(xs) >= 2:
            return min(xs), max(xs), y
    return None


def pintar_boca(fr, especie, cajas, orig):
    fill, _, _, tinta = paleta_ojo(orig, cajas[0])
    ojos_y = max(cajas[0][3], cajas[1][3])

    if especie in ('pinguino', 'ninfa'):
        y_pico = None
        for y in range(ojos_y, min(64, ojos_y + 8)):
            xs = [
                x for x in range(26, 38)
                if opaco(orig[y, x]) and int(orig[y, x, 0]) > 180 and int(orig[y, x, 2]) < 140
            ]
            if len(xs) >= 3:
                y_pico = y + 1 if y + 1 < 64 else y
                break
        if y_pico is None:
            return
        xs = [
            x for x in range(26, 38)
            if opaco(orig[y_pico, x]) and int(orig[y_pico, x, 0]) > 160
        ]
        if len(xs) < 3:
            return
        oscuro_pico = C('542012') if especie == 'pinguino' else C('521e10')
        medio = C('e88026') if especie == 'pinguino' else C('da762a')
        for i, x in enumerate(xs):
            fr[y_pico, x] = oscuro_pico if i in (0, len(xs) - 1) else medio
        return

    if especie in ('dinosaurio', 'tortuga', 'rana'):
        for y in range(ojos_y + 1, min(64, ojos_y + 10)):
            for x in range(24, 40):
                if oscuro(fr[y, x]):
                    fr[y, x] = vecinos_piel(orig, x, y)
        y0 = ojos_y + 3 if especie != 'rana' else ojos_y + 8
        patron = ['...KK...', '.KK..KK.', 'K......K']
        for dy, fila in enumerate(patron):
            for dx, ch in enumerate(fila):
                if ch != 'K':
                    continue
                x, y = 28 + dx, y0 + dy
                if dentro(x, y) and opaco(fr[y, x]):
                    fr[y, x] = tinta
        return

    nariz = buscar_nariz(orig, cajas)
    if nariz is None:
        return
    nx0, nx1, ny = nariz
    relleno_boca = vecinos_piel(orig, 32, min(63, ny + 2))
    for y in range(ny + 1, min(64, ny + 5)):
        for x in range(27, 38):
            if oscuro(fr[y, x]):
                fr[y, x] = relleno_boca
    y = ny + 2
    for x in range(30, 34):
        if dentro(x, y) and opaco(fr[y, x]):
            fr[y, x] = tinta
    for x in (29, 34):
        if dentro(x, y + 1) and opaco(fr[y + 1, x]):
            fr[y + 1, x] = tinta


def nube_cabe(fr, ox, oy, gap=1):
    alto, ancho = len(NUBE_PIX), len(NUBE_PIX[0])
    if ox < 1 or oy < 1 or ox + ancho > 63 or oy + alto > 63:
        return False
    for j, fila in enumerate(NUBE_PIX):
        for i, ch in enumerate(fila):
            if ch == '.':
                continue
            x, y = ox + i, oy + j
            for yy in range(max(0, y - gap), min(64, y + gap + 1)):
                for xx in range(max(0, x - gap), min(64, x + gap + 1)):
                    if fr[yy, xx, 3]:
                        return False
    return True


def cabeza_de(fr):
    ys, xs = np.where(fr[..., 3] > 0)
    if len(xs) == 0:
        return (32, 20)
    return (int(np.median(xs)), int(ys.min()))


def sitio_nube(fr, especie, paso, cabeza0, cabeza):
    ox, oy = NUBE_SITIO[especie]
    if cabeza is not None and cabeza0 is not None:
        oy = max(1, oy + (cabeza[1] - cabeza0[1]))
        if especie != 'zorro':
            ox = min(51, max(40, ox + (cabeza[0] - cabeza0[0])))
        else:
            ox = min(40, max(22, ox + (cabeza[0] - cabeza0[0])))
    oy = max(1, oy + FLOTA[paso])
    if nube_cabe(fr, ox, oy):
        return ox, oy
    candidatos = []
    xs = range(22, 42) if especie == 'zorro' else range(36, 53)
    for y in range(1, 22):
        for x in xs:
            if nube_cabe(fr, x, y):
                candidatos.append(((x - ox) ** 2 + (y - oy) ** 2, x, y))
    if not candidatos:
        return min(51, ox), 1
    _, x, y = min(candidatos)
    return x, y


def pintar_nube(fr, especie, paso, cabeza0, cabeza):
    ox, oy = sitio_nube(fr, especie, paso, cabeza0, cabeza)
    for j, fila in enumerate(NUBE_PIX):
        for i, ch in enumerate(fila):
            if ch == '.':
                continue
            x, y = ox + i, oy + j
            if dentro(x, y):
                fr[y, x] = NUBE_TINTA[ch]


def raya_parpado(fr, y_ojo):
    mejor = None
    for y in range(max(0, y_ojo - 2), min(64, y_ojo + 10)):
        xs = [x for x in range(16, 48) if opaco(fr[y, x]) and suma(fr[y, x]) < 280]
        if len(xs) >= 8:
            mejor = y
            break
    return mejor


def desplazamiento(idle0, idle_i):
    c0 = cajas_ojos(idle0)
    ci = cajas_ojos(idle_i)
    if c0 and ci:
        return ci[0][0] - c0[0][0], ci[0][1] - c0[0][1]
    h0 = cabeza_de(idle0)
    hi = cabeza_de(idle_i)
    dx, dy = hi[0] - h0[0], hi[1] - h0[1]
    if c0:
        raya = raya_parpado(idle_i, c0[0][1] + dy)
        if raya is not None:
            dy = raya - (c0[0][1] + (c0[0][3] - c0[0][1]) // 2)
    return dx, dy


def hoja_desde_idle(idle, especie, variante):
    frames = a64(idle)
    cabeza0 = cabeza_de(frames[0])
    cara0 = frames[0].copy()
    cajas0 = cajas_de(cara0, especie)
    pintar_ojos(cara0, especie, cajas0, frames[0])
    pintar_boca(cara0, especie, cajas0, frames[0])
    out = []
    for i, fr in enumerate(frames):
        dest = fr.copy()
        if i == 0:
            dest = cara0.copy()
        elif cajas_ojos(fr) is None:
            dx, dy = desplazamiento(frames[0], fr)
            corte = max(c[3] for c in cajas0) + 8
            for y in range(corte):
                for x in range(64):
                    sx, sy = x - dx, y - dy
                    if dentro(sx, sy) and cara0[sy, sx, 3]:
                        dest[y, x] = cara0[sy, sx]
        else:
            cajas = cajas_ojos(dest)
            orig = dest.copy()
            pintar_ojos(dest, especie, cajas, orig)
            pintar_boca(dest, especie, cajas, orig)
        pintar_nube(dest, especie, i, cabeza0, cabeza_de(fr))
        out.append(dest)
    return a128(out)


def guardar_adulta(especie, variante):
    carpeta = os.path.join(AQUI, especie) if variante == 'normal' else os.path.join(AQUI, especie, variante)
    idle = Image.open(os.path.join(carpeta, 'idle.png'))
    rgba = hoja_desde_idle(idle, especie, variante)
    ruta = os.path.join(carpeta, 'envidia.png')
    guardar8(rgba, ruta)
    return ruta


def trozos_png(datos):
    i = 8
    lista = []
    while i + 12 <= len(datos):
        largo = struct.unpack('>I', datos[i:i + 4])[0]
        tipo = datos[i + 4:i + 8]
        lista.append((tipo, datos[i + 8:i + 8 + largo]))
        i += 12 + largo
        if tipo == b'IEND':
            break
    return lista


def trozo(tipo, datos):
    return struct.pack('>I', len(datos)) + tipo + datos + struct.pack('>I', zlib.crc32(tipo + datos))


def abrir_paquete(ruta):
    datos = open(ruta, 'rb').read()
    partes = trozos_png(datos)
    cab = {t: d for t, d in partes if t in (b'IHDR', b'PLTE', b'tRNS')}
    idat = next(d for t, d in partes if t == b'IDAT')
    poses = {'idle': idat}
    for t, d in partes:
        if t != b'poSe':
            continue
        corte = d.index(0)
        poses[d[:corte].decode()] = d[corte + 1:]
    return cab, poses


def indices_de(cab, comprimido):
    crudo = zlib.decompress(comprimido)
    ancho = struct.unpack('>I', cab[b'IHDR'][:4])[0]
    alto = struct.unpack('>I', cab[b'IHDR'][4:8])[0]
    filas = []
    prev = bytes(ancho)
    i = 0
    for _ in range(alto):
        filtro = crudo[i]
        fila = bytearray(crudo[i + 1:i + 1 + ancho])
        i += 1 + ancho
        if filtro == 2:
            fila = bytearray((a + b) & 255 for a, b in zip(fila, prev))
        elif filtro != 0:
            raise ValueError(f'filtro PNG {filtro}')
        filas.append(bytes(fila))
        prev = bytes(fila)
    return np.frombuffer(b''.join(filas), np.uint8).reshape(alto, ancho)


def rgba_de(cab, comprimido):
    idx = indices_de(cab, comprimido)
    pal = np.frombuffer(cab[b'PLTE'], np.uint8).reshape(-1, 3)
    rgba = np.zeros(idx.shape + (4,), np.uint8)
    rgba[..., :3] = pal[idx]
    trns = cab.get(b'tRNS', b'\0')
    rgba[..., 3] = np.where(idx < len(trns), np.frombuffer(trns + b'\xff' * 256, np.uint8)[idx], 255)
    rgba[idx == 0] = 0
    return rgba


def comprimir(indices):
    filas = b''.join(b'\0' + f.tobytes() if y % 2 == 0 else b'\2' + bytes(len(f)) for y, f in enumerate(indices))
    mejor = None
    for estrategia in range(4):
        z = zlib.compressobj(9, zlib.DEFLATED, 15, 9, estrategia)
        d = z.compress(filas) + z.flush()
        if mejor is None or len(d) < len(mejor):
            mejor = d
    return mejor


def guardar_edad(especie, edad, variante):
    ruta = os.path.join(AQUI, 'edades', f'{especie}_{edad}_{variante}.png')
    cab, poses = abrir_paquete(ruta)
    idle = rgba_de(cab, poses['idle'])
    hoja = hoja_desde_idle(Image.fromarray(idle, 'RGBA'), especie, variante)
    imagenes = {'idle': idle}
    for nombre, datos in poses.items():
        if nombre == 'idle':
            continue
        imagenes[nombre] = rgba_de(cab, datos)
    imagenes['envidia'] = hoja
    claves = {n: np.where(h[..., 3] == 255, g._empaquetar(h[..., :3]), -1) for n, h in imagenes.items()}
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
    return ruta


def main():
    solo_adultas = '--solo-adultas' in sys.argv
    n = 0
    for especie in ESPECIES:
        for variante in VARIANTES:
            print(guardar_adulta(especie, variante))
            n += 1
        if solo_adultas:
            continue
        for edad in EDADES:
            for variante in VARIANTES:
                print(guardar_edad(especie, edad, variante))
                n += 1
    print('hojas', n)


if __name__ == '__main__':
    main()
