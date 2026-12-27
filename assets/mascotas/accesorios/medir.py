"""Mide dónde van los accesorios en cada fotograma de cada hoja de mascota.

Se mide sobre los PNG de verdad, no sobre los generadores: los ojos se
dibujan con dos colores que sólo usan ellos (`EYE` abiertos, `LID` cerrados),
así que se pueden seguir fotograma a fotograma por mucho que la cabeza bote,
salte o se incline.

- `ojos`: el centro de los dos ojos (de frente) o del ojo que se ve (de
  perfil).
- `cabeza`: lo alto del cráneo encima de los ojos, mirado en la columna del
  centro de la cabeza, que de frente cae entre las orejas.
- `cuello`: la barbilla, donde el contorno de la cabeza cruza el cuerpo. Como
  el cráneo, va a una distancia fija de los ojos en cada especie y peso, así
  que se mide con la mediana de las poses de frente y se lleva con los ojos.
  La espalda (capa, alas, aura) se apoya en el mismo punto, y se escala con
  el cuerpo: lo ancho del torso y lo que hay de la barbilla a los pies.
- Un fotograma sin ojos a la vista (se tapa la cara con las manos) esconde
  las gafas y deja el gorro, lo del cuello y lo de la espalda donde estaban
  en el fotograma más cercano.
- Dormida o muerta (`ECHADA`), o con la cabeza inclinada más de `INCLINACION_MAX`
  grados, se esconde todo: rotar pixel art queda sucio.
- De espaldas no hay ojos que seguir: se le pregunta al generador dónde ha
  puesto la cabeza (`CABEZA`) y se calcula dónde caerían.
- Las que salen de `comun.py` llevan crestas, cuernos, crines y pinchos
  pegados a la cabeza, y la barbilla sin contorno: ahí las medidas de la
  cabeza no se buscan en el PNG, se leen de su `ESQ`. Los ojos sí se siguen
  igual que en las demás.

Escribe `src/components/anclajesMascota.ts`. Uso:  python medir.py
"""
import importlib.util
import json
import math
import os
import re
from collections import deque

import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
MASCOTAS = os.path.dirname(AQUI)
RAIZ = os.path.dirname(os.path.dirname(MASCOTAS))
SALIDA = os.path.join(RAIZ, 'src', 'components', 'anclajesMascota.ts')

ESPECIES = ['conejo', 'gatito', 'hamster', 'panda', 'rana',
            'perro', 'pinguino', 'unicornio', 'dinosaurio', 'zorro', 'tortuga', 'ninfa']
VARIANTES = {'normal': '', 'flaco': 'flaco', 'enclenque': 'enclenque', 'obeso': 'obeso'}
POSES = ['angry', 'call', 'celebrate', 'dead', 'eat', 'groom', 'happy', 'hungry', 'idle', 'jump', 'pet', 'play', 'run',
         'run_left', 'run_right', 'run_up', 'sad', 'sick', 'sit', 'sleep', 'sleeping', 'sniff', 'stretch', 'surprised', 'wake',
         'walk_left', 'walk_right']
LADO = {'walk_left': 'izq', 'run_left': 'izq', 'walk_right': 'der', 'run_right': 'der', 'run_up': 'espalda',
        'sit': 'der', 'sniff': 'der', 'stretch': 'der'}
# Las que se estiran de frente, a dos patas.
ESTIRON_DE_FRENTE = {'pinguino', 'ninfa'}


# De qué poses sale la mediana de la cabeza: las de siempre, de pie. Estas no
# cuentan, que sentada o gacha la barbilla cae en otro sitio.
SIN_CONTAR = {'call', 'groom', 'sit', 'sniff', 'stretch'}


def vista_de(especie, pose):
    if pose == 'stretch' and especie in ESTIRON_DE_FRENTE:
        return 'frente'
    return LADO.get(pose, 'frente')


G = 64            # rejilla lógica: las hojas son 64x64 escaladas x2
FRAME = 128
INCLINACION_MAX = 14

# Dónde está lo alto del cráneo. Casi todas tienen las orejas a los lados y la
# columna del centro cae entre ellas; la rana tiene los ojos encima de la
# cabeza, y en el centro está el hueco entre los dos bultos: el gorro va por
# encima de los bultos.
TOPE_POR_ARRIBA = {'rana'}

# Los colores de los ojos de cada especie, sacados de su generar.py.
OJOS = {
    'conejo': [(30, 18, 34), (84, 58, 112)],
    'gatito': [(32, 20, 18), (110, 46, 20)],
    'hamster': [(30, 18, 16), (116, 50, 20)],
    'panda': [(14, 10, 18), (206, 190, 198)],
    'rana': [(22, 24, 20), (40, 90, 32)],
}


# De frente, a qué altura de la cabeza están los ojos: los que no salen de comun.py.
OJO_Y = {'conejo': 26.0, 'gatito': 26.0, 'hamster': 26.2, 'panda': 26.3, 'rana': 12.5}


def cargar(especie):
    """El generador de una especie, sin generar nada: (módulo, el del panda que usa)."""
    ruta = os.path.join(MASCOTAS, especie, 'generar.py')
    spec = importlib.util.spec_from_file_location(f'gen_{especie}', ruta)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if especie == 'panda':
        mod.posturas.montar(mod, vars(mod))
        return mod, mod
    return mod, mod.g


def medir_en_el_dibujo(pose_pedida):
    """Dónde caen los ojos en cada fotograma de una pose, en la rejilla,
    preguntándoselo al generador: para cuando en el PNG no se ven."""
    donde = {}
    for especie in ESPECIES:
        mod, g = cargar(especie)
        alto = OJO_Y.get(especie) or mod.ESQ['ojo_y']
        for variante in VARIANTES:
            v = g.VARIANTS.get(variante)
            if v:
                g.BODY_KX, g.BODY_KY, g.RIBS, g.CHAR_SCALE = v['kx'], v['ky'], v['ribs'], v.get('scale', 1.0)
            puntos = []
            for pose in g.ANIMS[pose_pedida]:
                g.render_pose(g.variant_pose(pose, v) if v else pose)
                puntos.append(g.fwd(g.CABEZA, (32, alto)))
            donde[especie, variante] = puntos
            g.BODY_KX, g.BODY_KY, g.RIBS, g.CHAR_SCALE = 1.0, 1.0, False, 1.0
    return donde


def leer_esqueletos():
    """Las medidas de la cabeza de las que se montan con comun.py, en píxeles
    de la rejilla y ya con la escala de cada variante."""
    esqueletos = {}
    for especie in ESPECIES:
        if especie in OJOS:
            continue
        mod, _ = cargar(especie)
        OJOS[especie] = [tuple(int(v) for v in c[:3]) for c in (mod.EYE, mod.LID)]
        q = mod.ESQ
        for variante in VARIANTES:
            k = mod.g.BASE * mod.g.VARIANTS.get(variante, {}).get('scale', 1.0)
            esqueletos[especie, variante] = {
                'sep': 2 * q['ojo_x'] * k,
                'gap': (q['ojo_y'] - q['craneo']) * k + 0.5,
                'cuello': (q['barbilla'] - q['ojo_y']) * k + 0.5,
                'ancho': q['ancho'] * k + 2,
                'atras': (q['lado_ojo'][0] - 32.5) * k,  # del ojo al centro, de perfil
            }
    return esqueletos


ESQUELETOS = leer_esqueletos()
DE_ESPALDAS = medir_en_el_dibujo('run_up')
ACICALANDOSE = medir_en_el_dibujo('groom')  # se pasa las patas por la cara


def componentes(mascara):
    """Manchas de píxeles juntos (8 vecinos): [(ys, xs)]."""
    visto = np.zeros_like(mascara, bool)
    trozos = []
    for y, x in zip(*np.nonzero(mascara)):
        if visto[y, x]:
            continue
        cola = deque([(y, x)])
        visto[y, x] = True
        ys, xs = [], []
        while cola:
            cy, cx = cola.popleft()
            ys.append(cy)
            xs.append(cx)
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < G and 0 <= nx < G and mascara[ny, nx] and not visto[ny, nx]:
                        visto[ny, nx] = True
                        cola.append((ny, nx))
        trozos.append((np.array(ys), np.array(xs)))
    return trozos


def centro(trozo):
    ys, xs = trozo
    return (xs.min() + xs.max() + 1) / 2, (ys.min() + ys.max() + 1) / 2


# Las únicas poses en las que se tumba. En las demás una pareja de ojos
# torcida es siempre otra cosa: un ojo que asoma entre las manos y la boca.
SE_TUMBA = {'sleep', 'sleeping', 'wake'}
# Y los fotogramas en que ya está echada. Duerma como duerma (hecha un ovillo,
# en su caparazón o de pie), se quita los accesorios.
ECHADA = {'sleep': (3, 4, 5), 'sleeping': range(6), 'wake': (0, 1, 2), 'dead': range(6)}


def ojos_de(rgba, especie, vista, puede_tumbarse=False, separacion=(6, 30)):
    """(x, y, separación, inclinación) en la rejilla, o None si no se ven."""
    rgb = rgba[..., :3]
    mascara = np.zeros(rgb.shape[:2], bool)
    for c in OJOS[especie]:
        mascara |= (rgb == c).all(-1) & (rgba[..., 3] == 255)
    # De un píxel también: la pupila de los ojos como platos es sólo eso.
    trozos = componentes(mascara)
    if not trozos:
        return None
    if vista != 'frente':
        # De perfil se ve un ojo, y es lo más alto: la boca va más abajo.
        ojo = min(trozos, key=lambda t: centro(t)[1])
        x, y = centro(ojo)
        return x, y, None, 0.0
    # De frente, la pareja más alta de manchas parecidas, una a cada lado.
    mejor = None
    for i, a in enumerate(trozos):
        for b in trozos[i + 1:]:
            (ax, ay), (bx, by) = centro(a), centro(b)
            if ax > bx:
                (ax, ay), (bx, by) = (bx, by), (ax, ay)
            sep = math.hypot(bx - ax, by - ay)
            if not separacion[0] <= sep <= separacion[1]:
                continue
            grados = math.degrees(math.atan2(by - ay, bx - ax))
            # Los dos ojos salen del mismo dibujo, así que tienen los mismos
            # píxeles salvo que uno esté medio tapado. Tumbada, sólo vale una
            # pareja así; de pie, gana la pareja derecha más alta.
            na, nb = len(a[0]), len(b[0])
            torcida = abs(grados) > INCLINACION_MAX
            if torcida and (not puede_tumbarse or na != nb or na < 3):
                continue
            if puede_tumbarse:
                clave = (na != nb, (ay + by) / 2, -sep)
            else:
                clave = (False, (ay + by) / 2, -sep)
            if mejor is None or clave < mejor[0]:
                mejor = (clave, ((ax + bx) / 2, (ay + by) / 2, sep, grados))
    return mejor[1] if mejor else None


def contorno_de(especie):
    """El color del contorno de la especie, de src/game/zonasColor.ts."""
    texto = open(os.path.join(RAIZ, 'src', 'game', 'zonasColor.ts'), encoding='utf-8').read()
    i = texto.index(f'"{especie}"')
    j = texto.index('"OUT"', i)
    return tuple(int(n) for n in re.findall(r'\d+', texto[j:j + 40])[:3])


def barbilla(rgba, especie, x, y):
    """La primera fila por debajo de los ojos con un tramo de contorno que
    cruza el centro: la línea de la barbilla. None si no se ve (la tapa la
    comida, o las manos)."""
    es = (rgba[..., :3] == contorno_de(especie)).all(-1) & (rgba[..., 3] > 0)
    col = int(x)
    # Más abajo ya son los pies. La rana lleva los ojos encima de la cabeza,
    # así que su barbilla queda el doble de lejos.
    desde, hasta = (14, 28) if especie in TOPE_POR_ARRIBA else (6, 18)
    for fila in range(int(y) + desde, min(int(y) + hasta, G)):
        mejor = actual = 0
        for v in es[fila, max(col - 8, 0):col + 8]:
            actual = actual + 1 if v else 0
            mejor = max(mejor, actual)
        if mejor >= 5:
            return fila
    return None


def tope_del_craneo(alfa, x, y):
    """Sube desde (x, y) por la columna hasta el primer hueco."""
    col = int(round(x - 0.5))
    fila = int(round(y - 0.5))
    while fila > 0 and alfa[fila - 1, col] > 0:
        fila -= 1
    return fila


def ancho_de_cabeza(alfa, x, y):
    """El tramo seguido de la fila de los ojos que los contiene."""
    fila = int(round(y - 0.5))
    a = b = int(round(x - 0.5))
    while a > 0 and alfa[fila, a - 1] > 0:
        a -= 1
    while b < G - 1 and alfa[fila, b + 1] > 0:
        b += 1
    return a, b + 1


def medir_hoja(especie, variante, pose):
    ruta = os.path.join(MASCOTAS, especie, VARIANTES[variante], f'{pose}.png')
    hoja = np.array(Image.open(ruta).convert('RGBA'))[::2, ::2]
    vista = vista_de(especie, pose)
    esq = ESQUELETOS.get((especie, variante))
    if vista == 'espalda':
        return vista, [{'ox': x, 'oy': y, 'cx': x, 'sin_ojos': True} for x, y in DE_ESPALDAS[especie, variante]]
    separacion = (esq['sep'] * 0.8, esq['sep'] * 1.3) if esq else (6, 30)
    fotos = []
    for i in range(6):
        rgba = hoja[:, i * G:(i + 1) * G]
        if i in ECHADA.get(pose, ()):
            fotos.append('tumbada')
            continue
        ojos = ojos_de(rgba, especie, vista, pose in SE_TUMBA, separacion)
        if ojos is None:
            if pose == 'groom':
                x, y = ACICALANDOSE[especie, variante][i]
                fotos.append({'ox': x, 'oy': y, 'cx': x, 'sin_ojos': True})
                continue
            # Al tumbarse o levantarse, sin ojos a la vista es que está a
            # medio camino: mejor sin nada que con el gorro flotando.
            fotos.append('tumbada' if pose in SE_TUMBA else None)
            continue
        x, y, sep, grados = ojos
        if abs(grados) > INCLINACION_MAX:
            fotos.append('tumbada')
            continue
        alfa = rgba[..., 3]
        a, b = ancho_de_cabeza(alfa, x, y)
        # De perfil, el centro de la cabeza va por detrás del ojo.
        cx = x if vista == 'frente' else (a + b) / 2
        if esq:
            if vista != 'frente':
                cx = x + (esq['atras'] if vista == 'izq' else -esq['atras'])
            fotos.append({'ox': x, 'oy': y, 'sep': sep, 'cx': cx, 'ancho': esq['ancho']})
            continue
        if especie in TOPE_POR_ARRIBA:
            tope = min(tope_del_craneo(alfa, c + 0.5, y) for c in range(a, b))
        else:
            tope = tope_del_craneo(alfa, cx, y)
        chin = barbilla(rgba, especie, x, y) if vista == 'frente' else None
        fotos.append({'ox': x, 'oy': y, 'sep': sep, 'cx': cx, 'tope': tope, 'ancho': b - a,
                      'barbilla': chin})
    return vista, fotos


def redondo(v):
    return round(v * 2) / 2


def main():
    datos = {}
    for especie in ESPECIES:
        datos[especie] = {}
        for variante in VARIANTES:
            medidas = {p: medir_hoja(especie, variante, p) for p in POSES}
            # La base: de frente, idle quieto; de perfil, el primero de andar.
            base = medidas['idle'][1][0]
            # Lo que hay de los ojos al tope del cráneo no cambia con la pose:
            # se toma la mediana de todas, que aguanta algún efecto pegado. Sólo
            # de frente: de perfil la columna del centro da con la oreja, y la
            # cabeza es la misma bola vista de lado.
            esq = ESQUELETOS.get((especie, variante))
            if esq:
                gap, cuello = esq['gap'], esq['cuello']
            else:
                gaps = [f['oy'] - f['tope'] for p, (vista, fotos) in medidas.items()
                        if vista == 'frente' and p not in SIN_CONTAR for f in fotos if isinstance(f, dict) and 'tope' in f]
                gap = float(np.median(gaps))
                # Igual con la barbilla, de las poses de frente en que se ve.
                cuello = float(np.median([f['barbilla'] - f['oy'] for p, (vista, fotos) in medidas.items()
                                          if vista == 'frente' and p not in SIN_CONTAR for f in fotos
                                          if isinstance(f, dict) and f.get('barbilla') is not None]))
            poses = {}
            for pose, (vista, fotos) in medidas.items():
                filas = []
                validos = [i for i, f in enumerate(fotos) if isinstance(f, dict)]
                for i, f in enumerate(fotos):
                    if f == 'tumbada' or not validos:
                        filas.append(None)
                        continue
                    if f is None:
                        # Ojos tapados: el gorro sigue donde el más cercano.
                        j = min(validos, key=lambda k: min(abs(k - i), 6 - abs(k - i)))
                        g = fotos[j]
                        filas.append([redondo(g['cx'] * 2), redondo((g['oy'] - gap) * 2), None, None,
                                      redondo(g['cx'] * 2), redondo((g['oy'] + cuello) * 2)])
                        continue
                    filas.append([
                        redondo(f['cx'] * 2),
                        redondo((f['oy'] - gap) * 2),
                        None if f.get('sin_ojos') else redondo(f['ox'] * 2),
                        None if f.get('sin_ojos') else redondo(f['oy'] * 2),
                        redondo(f['cx'] * 2),
                        redondo((f['oy'] + cuello) * 2),
                    ])
                poses[pose] = {'vista': vista, 'f': filas}
            # El cuerpo, para la espalda: lo ancho del torso un poco por debajo
            # de la barbilla y lo que hay de ella a los pies, quieta y de frente.
            quieta = np.array(Image.open(os.path.join(
                MASCOTAS, especie, VARIANTES[variante], 'idle.png')).convert('RGBA'))[::2, :G * 2:2]
            chin = base['oy'] + cuello
            a, b = ancho_de_cabeza(quieta[..., 3], base['cx'], chin + 6.5)
            if esq:
                # La cola asoma por un lado: se cuenta el otro, dos veces.
                medio = min(base['cx'] - a, b - base['cx'])
                a, b = base['cx'] - medio, base['cx'] + medio
            pies = int(np.nonzero(quieta[..., 3].any(1))[0].max()) + 1
            datos[especie][variante] = {
                # La escala de cada ranura, con el panda en su peso como medida.
                'sep': base['sep'],
                'ancho': base['ancho'],
                'torso': b - a,
                'piernas': pies - chin,
                'poses': poses,
            }
    ref = dict(datos['panda']['normal'])
    for especie in datos.values():
        for v in especie.values():
            v['ojos'] = round(v.pop('sep') / ref['sep'], 3)
            v['cabeza'] = round(v.pop('ancho') / ref['ancho'], 3)
            v['espalda'] = [round(v.pop('torso') / ref['torso'], 3),
                            round(v.pop('piernas') / ref['piernas'], 3)]
    escribir(datos)
    resumen(datos)


def escribir(datos):
    lineas = [
        '/**',
        ' * Dónde caen la cabeza, los ojos y el cuello en cada fotograma de cada hoja.',
        ' *',
        ' * GENERADO por assets/mascotas/accesorios/medir.py midiendo los PNG: no',
        ' * se toca a mano. Si cambian las hojas, se vuelve a medir.',
        ' *',
        ' * Las posiciones van en píxeles de la hoja (128 por fotograma). Cada',
        ' * fotograma es [cabezaX, cabezaY, ojosX, ojosY, cuelloX, cuelloY]: ojos a',
        ' * null si no se ven (se tapa la cara o está de espaldas), y el fotograma entero a null si',
        ' * está tumbada. La espalda se apoya en el cuello. Las escalas van con el',
        ' * panda en su peso como uno; la de la espalda es [ancho, alto].',
        ' */',
        "import type { Especie } from '../game/mascotas';",
        "import type { EstadoSprite, Variante } from './hojasMascota';",
        '',
        'export type FotogramaAnclado =',
        '  | [number, number, number | null, number | null, number, number]',
        '  | null;',
        '',
        'export type MedidasHoja = {',
        "  vista: 'frente' | 'der' | 'izq' | 'espalda';",
        '  f: FotogramaAnclado[];',
        '};',
        '',
        'export type MedidasVariante = {',
        '  ojos: number;',
        '  cabeza: number;',
        '  espalda: [number, number];',
        "  poses: Record<Exclude<EstadoSprite, 'trip'>, MedidasHoja> & { trip?: MedidasHoja };",
        '};',
        '',
        'export const MEDIDAS: Record<Especie, Record<Variante, MedidasVariante>> = ',
    ]
    texto = json.dumps(datos, separators=(',', ':'))
    texto = texto.replace('.0,', ',').replace('.0]', ']')
    lineas.append(texto + ';')
    with open(SALIDA, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(lineas[:-1]) + texto + ';\n')


def resumen(datos):
    for especie, variantes in datos.items():
        for variante, v in variantes.items():
            ocultos = []
            for pose, h in v['poses'].items():
                n = sum(1 for f in h['f'] if f is None)
                g = sum(1 for f in h['f'] if f is not None and f[2] is None)
                if n or g:
                    ocultos.append(f'{pose}:{n}t/{g}g')
            print(f"{especie:8} {variante:9} ojos x{v['ojos']} cabeza x{v['cabeza']} "
                  f"idle0={v['poses']['idle']['f'][0]}  {' '.join(ocultos)}")


if __name__ == '__main__':
    main()
