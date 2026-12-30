"""Hoja de envidia: el mismo cuerpo que idle, con cara de reojo y nubecilla.

No redibuja al bicho. Parte de la hoja `idle` de cada especie, peso y edad,
cambia ojos y boca y añade la nube morada. Así el contorno, la paleta, el
recoloreo y los anclajes de los accesorios siguen siendo los de siempre.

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

# Nube de envidia: morados fijos, fuera de las zonas de color del bicho.
NUBE = np.array([168, 92, 214, 255], np.uint8)
NUBE_SH = np.array([122, 58, 168, 255], np.uint8)
NUBE_HI = np.array([214, 164, 240, 255], np.uint8)
NUBE_OUT = np.array([72, 32, 104, 255], np.uint8)

# Silueta 11x8 de la nube, en píxeles lógicos.
NUBE_PIX = [
    '....ooo....',
    '..ooHHHoo..',
    '.oHHHHHHHo.',
    'oHHHHHHHHHo',
    'oHHHSSHHHHo',
    '.oSSSSSSSo.',
    '..ooSSSoo..',
    '....ooo....',
]
NUBE_TINTA = {'o': NUBE_OUT, 'H': NUBE, 'S': NUBE_SH}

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


def cargar_medidas():
    """Anclas de la adulta: centro, cabeza, ojos y cuello, en píxeles de 128."""
    ruta = os.path.join(RAIZ, 'src', 'components', 'anclajesMascota.ts')
    texto = open(ruta, encoding='utf8').read()
    inicio = texto.index('= {"') + 2
    fin = texto.rindex('}')
    import json
    return json.loads(texto[inicio:fin + 1])


MEDIDAS = None


def medidas():
    global MEDIDAS
    if MEDIDAS is None:
        MEDIDAS = cargar_medidas()
    return MEDIDAS


def a64(hoja):
    """De 768x128 a 6 fotogramas de 64x64."""
    rgba = np.array(hoja.convert('RGBA'))
    return [rgba[::2, i * 128:(i + 1) * 128:2].copy() for i in range(6)]


def a128(frames):
    hoja = np.zeros((128, 768, 4), np.uint8)
    for i, fr in enumerate(frames):
        hoja[:, i * 128:(i + 1) * 128] = np.repeat(np.repeat(fr, 2, 0), 2, 1)
    return hoja


def opaco(px):
    return px[3] == 255


def oscuro(px):
    return opaco(px) and int(px[0]) + int(px[1]) + int(px[2]) < 220


def vecinos_piel(fr, x, y):
    cols = []
    for dy in range(-3, 4):
        for dx in range(-3, 4):
            xx, yy = x + dx, y + dy
            if 0 <= xx < 64 and 0 <= yy < 64 and opaco(fr[yy, xx]) and not oscuro(fr[yy, xx]):
                cols.append(tuple(int(v) for v in fr[yy, xx]))
    if not cols:
        return np.array([180, 180, 180, 255], np.uint8)
    # El color de piel más repetido alrededor.
    vals, cuentas = np.unique(np.array(cols), axis=0, return_counts=True)
    return vals[int(np.argmax(cuentas))]


def caja_ojos(fr, cx, ojo_y):
    """Los dos ojos: manchas oscuras cerca de la altura de los ojos."""
    x0, x1 = max(0, cx - 16), min(64, cx + 17)
    y0, y1 = max(0, ojo_y - 8), min(64, ojo_y + 8)
    visto = np.zeros((64, 64), bool)
    manchas = []
    for y in range(y0, y1):
        for x in range(x0, x1):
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
                    if x0 <= nx < x1 and y0 <= ny < y1 and not visto[ny, nx] and oscuro(fr[ny, nx]):
                        visto[ny, nx] = True
                        pila.append((nx, ny))
            xs = [p[0] for p in pts]
            ys = [p[1] for p in pts]
            if max(xs) - min(xs) >= 3 and max(ys) - min(ys) >= 3 and 8 <= len(pts) <= 120:
                manchas.append((min(xs), min(ys), max(xs), max(ys), pts))
    manchas.sort(key=lambda m: len(m[4]), reverse=True)
    ojos = sorted(manchas[:2], key=lambda m: m[0])
    if len(ojos) >= 2:
        return ojos[0], ojos[1]
    if len(ojos) == 1:
        return ojos[0], None
    return None, None


def pintar_ojo(fr, caja, hacia):
    """Ojo entrecerrado mirando de reojo hacia `hacia` (-1 izq, 1 der)."""
    if caja is None:
        return
    x0, y0, x1, y1, pts = caja
    piel = vecinos_piel(fr, (x0 + x1) // 2, min(63, y1 + 1))
    ojo = np.array([22, 20, 24, 255], np.uint8)
    blancos = []
    for x, y in pts:
        p = fr[y, x]
        if int(p[0]) + int(p[1]) + int(p[2]) < 90:
            ojo = p.copy()
        if int(p[0]) > 220 and int(p[1]) > 220 and int(p[2]) > 220:
            blancos.append((x, y))
    # Tapar el ojo y dibujar uno entrecerrado, con la pupila de reojo.
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if opaco(fr[y, x]) and (oscuro(fr[y, x]) or (int(fr[y, x, 0]) > 220 and int(fr[y, x, 1]) > 220)):
                fr[y, x] = piel
    alto = y1 - y0 + 1
    lid = y0 + max(1, alto // 3)
    for x in range(x0, x1 + 1):
        if 0 <= lid < 64:
            fr[lid, x] = ojo
        # Esquinas del párpado, un poco caídas.
        if x in (x0, x1) and 0 <= lid + 1 < 64:
            fr[lid + 1, x] = ojo
    # Pupila corrida hacia la nube, debajo del párpado.
    px = min(x1 - 1, max(x0 + 1, (x0 + x1) // 2 + hacia))
    for y in range(lid + 1, y1 + 1):
        for x in range(px - 1, px + 2):
            if x0 < x < x1 and 0 <= y < 64:
                fr[y, x] = ojo
    # Contorno inferior del ojo, para que no se coma la cara.
    for x in range(x0 + 1, x1):
        if 0 <= y1 < 64:
            fr[y1, x] = ojo
    # Brillo al lado contrario de la mirada.
    hx = max(x0 + 1, px - 2)
    hy = min(y1 - 1, lid + 1)
    if 0 <= hx < 64 and 0 <= hy < 64:
        fr[hy, hx] = np.array([255, 255, 255, 255], np.uint8)


def pintar_boca(fr, cx, ojo_y):
    """Boca torcida: busca la boca bajo los ojos y la tuerce."""
    y0 = min(63, ojo_y + 3)
    y1 = min(63, ojo_y + 12)
    x0, x1 = max(0, cx - 8), min(63, cx + 8)
    pts = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1) if oscuro(fr[y, x])]
    if len(pts) < 3:
        return
    piel = vecinos_piel(fr, cx, (y0 + y1) // 2)
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    # No tocar la nariz si está pegada a los ojos: la boca suele estar más abajo.
    boca_y = int(np.median(ys))
    if boca_y <= ojo_y + 2:
        return
    tinta = fr[pts[0][1], pts[0][0]].copy()
    for x, y in pts:
        if y >= boca_y - 1:
            fr[y, x] = piel
    # Trazo torcido: baja a la izquierda y sube a la derecha.
    mx0, mx1 = min(xs), max(xs)
    if mx1 - mx0 < 3:
        mx0, mx1 = cx - 3, cx + 3
    largo = mx1 - mx0
    for i, x in enumerate(range(mx0, mx1 + 1)):
        t = i / max(1, largo)
        y = boca_y + (1 if t < 0.4 else 0) - (1 if t > 0.75 else 0)
        if 0 <= x < 64 and 0 <= y < 64 and (opaco(fr[y, x]) or True):
            if 0 <= y < 64:
                fr[y, x] = tinta


def pintar_nube(fr, cx, cabeza_y, paso):
    """Nubecilla morada junto a la cabeza, que sube y baja un píxel."""
    ox = min(51, cx + 14)
    oy = max(1, cabeza_y - 8 + (0, -1, -1, 0, 1, 0)[paso])
    alto, ancho = len(NUBE_PIX), len(NUBE_PIX[0])
    if ox + ancho > 63:
        ox = 63 - ancho
    for j, fila in enumerate(NUBE_PIX):
        for i, ch in enumerate(fila):
            if ch == '.':
                continue
            x, y = ox + i, oy + j
            if 0 <= x < 64 and 0 <= y < 64:
                fr[y, x] = NUBE_TINTA[ch]
    # Brillo
    if 0 <= ox + 4 < 64 and 0 <= oy + 2 < 64:
        fr[oy + 2, ox + 4] = NUBE_HI


def cara_envidia(fr, ancla, paso):
    cx = int(round(ancla[0] / 2))
    cabeza = int(round(ancla[1] / 2))
    ojo_y = int(round(ancla[3] / 2))
    izq, der = caja_ojos(fr, cx, ojo_y)
    pintar_ojo(fr, izq, 1)
    pintar_ojo(fr, der, 1)
    pintar_boca(fr, cx, ojo_y)
    pintar_nube(fr, cx, cabeza, paso)
    return fr


def hoja_desde_idle(idle, especie, variante):
    poses = medidas()[especie][variante]['poses']['idle']['f']
    frames = a64(idle)
    # Si un fotograma parpadea, se usan las cajas del primero, movidas con la cabeza.
    base = poses[0]
    ref = None
    out = []
    for i, fr in enumerate(frames):
        ancla = poses[i] or poses[0]
        cx = int(round(ancla[0] / 2))
        ojo_y = int(round(ancla[3] / 2))
        izq, der = caja_ojos(fr, cx, ojo_y)
        def alto(caja):
            return 0 if caja is None else caja[3] - caja[1] + 1
        if ref is None and izq and der and alto(izq) >= 3 and alto(der) >= 3:
            ref = (izq, der, int(round(base[0] / 2)), int(round(base[3] / 2)))
        if (izq is None or der is None or alto(izq) < 3 or alto(der) < 3) and ref is not None:
            dx = cx - ref[2]
            dy = ojo_y - ref[3]
            def mover(caja):
                x0, y0, x1, y1, pts = caja
                return (x0 + dx, y0 + dy, x1 + dx, y1 + dy, [(x + dx, y + dy) for x, y in pts])
            izq, der = mover(ref[0]), mover(ref[1])
        cabeza = int(round(ancla[1] / 2))
        pintar_ojo(fr, izq, 1)
        pintar_ojo(fr, der, 1)
        pintar_boca(fr, cx, ojo_y)
        pintar_nube(fr, cx, cabeza, i)
        out.append(fr)
    return a128(out)


def guardar_adulta(especie, variante):
    carpeta = os.path.join(AQUI, especie) if variante == 'normal' else os.path.join(AQUI, especie, variante)
    idle = Image.open(os.path.join(carpeta, 'idle.png'))
    rgba = hoja_desde_idle(idle, especie, variante)
    ruta = os.path.join(carpeta, 'envidia.png')
    guardar8(rgba, ruta)
    return ruta


# ---------------------------------------------------------------- paquetes de edad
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
        if filtro == 2:  # up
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
    # índice 0 transparente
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
    # Las anclas de la edad salen de las de la adulta; para pintar basta idle.
    hoja = hoja_desde_idle(Image.fromarray(idle, 'RGBA'), especie, variante)
    # Rehacer el paquete con la pose nueva y la paleta ampliada.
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
