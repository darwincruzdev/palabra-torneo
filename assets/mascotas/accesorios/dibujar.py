"""Dibuja los accesorios de las mascotas, en el mismo estilo que sus hojas.

Igual que los generadores de cada especie: formas en una rejilla lógica,
contorno de un píxel por dilatación, sombra abajo a la derecha y brillo
arriba a la izquierda, y todo escalado x2 con vecino más cercano. Están
dibujados a la medida del panda en su peso (ojos a 13 píxeles, cabeza de 36);
el resto de especies los escala según `medir.py`.

- gafas_sol.png: de frente.
- gafas_sol_lado.png: de perfil mirando a la derecha. Hace falta porque al
  andar y al correr se ponen de lado; mirando a la izquierda se espeja.
- gafas_meme.png / gafas_meme_lado.png: las negras pixeladas del meme, con
  los reflejos en escalera. Van en la misma ranura que las de sol.
- gorro_navidad.png: el mismo de frente y de lado, con la punta caída hacia
  atrás (de perfil se espeja para que caiga detrás de la cabeza).

Los de la segunda tanda están en `ampliacion.py`.

Uso:  python dibujar.py
"""
import json
import os

import numpy as np
from PIL import Image

import ampliacion

AQUI = os.path.dirname(os.path.abspath(__file__))
UP = 2


def C(r, g, b):
    return np.array([r, g, b, 255], dtype=np.uint8)


OUT = C(40, 26, 36)
LENTE = C(44, 46, 66)
LENTE_SH = C(28, 30, 46)
LENTE_HI = C(96, 104, 140)
BRILLO = C(236, 244, 255)
MONTURA = C(24, 18, 26)
ROJO = C(214, 52, 62)
ROJO_SH = C(158, 30, 48)
ROJO_HI = C(244, 104, 104)
BLANCO = C(250, 248, 244)
BLANCO_SH = C(214, 208, 214)


def lienzo(w, h):
    return np.zeros((h, w, 4), np.uint8)


def rejilla(cv):
    h, w = cv.shape[:2]
    return np.meshgrid(np.arange(w) + 0.5, np.arange(h) + 0.5)


def ell(cx, cy, rx, ry):
    return lambda x, y: ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1


def caja(x0, y0, x1, y1, r=1.5):
    """Rectángulo de esquinas redondeadas."""
    def f(x, y):
        dx = np.maximum(np.maximum(x0 + r - x, x - (x1 - r)), 0)
        dy = np.maximum(np.maximum(y0 + r - y, y - (y1 - r)), 0)
        return dx * dx + dy * dy <= r * r
    return f


def dil(m):
    d = m.copy()
    d[1:] |= m[:-1]
    d[:-1] |= m[1:]
    d[:, 1:] |= m[:, :-1]
    d[:, :-1] |= m[:, 1:]
    return d


def parte(cv, f, fill, shade=None, hi=None, contorno=OUT, sh=(1.2, 1.6), ho=(1.0, 1.3)):
    X, Y = rejilla(cv)
    m = f(X, Y)
    if contorno is not None:
        cv[dil(m) & ~m & (cv[..., 3] == 0)] = contorno
    cv[m] = fill
    if shade is not None:
        cv[m & ~f(X + sh[0], Y + sh[1])] = shade
    if hi is not None:
        cv[m & ~f(X - ho[0], Y - ho[1])] = hi
    return m


def guardar(cv, nombre):
    img = Image.fromarray(cv, 'RGBA')
    img = img.resize((cv.shape[1] * UP, cv.shape[0] * UP), Image.NEAREST)
    img.save(os.path.join(AQUI, nombre), optimize=True)
    print(nombre, img.size)


def lente(cv, x0, y0, x1, y1):
    parte(cv, caja(x0, y0, x1, y1, 2.0), LENTE, LENTE_SH, contorno=MONTURA)
    # El brillito: dos píxeles en diagonal arriba a la izquierda.
    cv[int(y0) + 1, int(x0) + 1] = BRILLO
    cv[int(y0) + 2, int(x0) + 2] = BRILLO
    cv[int(y0) + 1, int(x0) + 2] = LENTE_HI


def gafas_frente():
    # 26 x 8: los ojos del panda en x = 6.5 y 19.5 (13 de separación), y = 3.5.
    cv = lienzo(28, 9)
    # Patillas y puente, por detrás de los cristales.
    cv[3, 0:3] = MONTURA
    cv[3, 25:28] = MONTURA
    cv[2, 12:16] = MONTURA
    cv[3, 12:16] = MONTURA
    lente(cv, 3, 1, 12, 8)
    lente(cv, 16, 1, 25, 8)
    registrar('gafas_sol', 'frente', 'gafas_sol.png', cv, (14, 4.5))


def gafas_lado():
    # De perfil mirando a la derecha: un cristal delante del ojo y la patilla
    # hacia la oreja. El ojo va en x = 11.5, y = 3.5.
    cv = lienzo(16, 9)
    cv[3, 0:10] = MONTURA
    cv[2, 1] = MONTURA  # la patilla dobla al llegar a la oreja
    lente(cv, 9, 1, 15, 8)
    registrar('gafas_sol', 'perfil', 'gafas_sol_lado.png', cv, (12, 4.5))


def gorro():
    # 30 x 26. El borde de piel abajo, de x 3 a 27; la punta cae a la derecha
    # y acaba en el pompón. Se apoya en el cráneo por el centro del borde.
    cv = lienzo(32, 26)
    X, Y = rejilla(cv)

    def cono(x, y):
        # Base ancha abajo que se estrecha hacia arriba y se dobla a la
        # derecha: el centro de cada fila se desplaza al subir.
        t = np.clip((20.5 - y) / 16.0, 0, 1)      # 0 abajo, 1 arriba
        centro = 15.5 + 9.5 * t ** 2.2
        mitad = 11.5 * (1 - t) + 1.6 * t
        caida = (y < 9) & (x > 22)                # la punta, ya doblada
        return ((np.abs(x - centro) <= mitad) & (y >= 4.5) & (y <= 21)) | (
            caida & ell(25.5, 8.5, 2.6, 3.4)(x, y))

    parte(cv, cono, ROJO, ROJO_SH, ROJO_HI, sh=(1.6, 1.0), ho=(1.4, 0.6))
    parte(cv, caja(3, 18, 28, 24, 2.4), BLANCO, BLANCO_SH, sh=(0.8, 1.4))
    # Mechones de piel en el borde.
    for x in (7, 12, 18, 23):
        cv[21, x] = BLANCO_SH
    parte(cv, ell(27.0, 11.5, 3.3, 3.3), BLANCO, BLANCO_SH, sh=(0.9, 1.2))
    registrar('gorro_navidad', 'frente', 'gorro_navidad.png', cv, (15.5, 22), apunta_der=True)


NEGRO = C(14, 10, 18)
REFLEJO = C(255, 255, 255)


def pintar(filas, colores):
    h, w = len(filas), len(filas[0])
    cv = lienzo(w, h)
    for y, fila in enumerate(filas):
        assert len(fila) == w, (y, fila)
        for x, c in enumerate(fila):
            if c != '.':
                cv[y, x] = colores[c]
    return cv


def gafas_meme():
    # Las del meme: barra de lado a lado arriba y dos cristales macizos que
    # se cortan en escalera hacia abajo, con los reflejos a cuadros. A la
    # medida de las de sol: cristales centrados en x = 7.5 y 20.5, y = 3.5.
    filas = [
        '.KKKKKKKKKKKKKKKKKKKKKKKKKK.',
        'KKKKKKKKKKKKKKKKKKKKKKKKKKKK',
        '...KKKWKWKKKK..KKKKWKWKKK...',
        '...KKWKWKKKKK..KKKWKWKKKK...',
        '....KKKKKKKK....KKKKKKKK....',
        '.....KKKKKK......KKKKKK.....',
        '......KKKK........KKKK......',
    ]
    registrar('gafas_meme', 'frente', 'gafas_meme.png', pintar(filas, {'K': NEGRO, 'W': REFLEJO}), (14, 3.5))
    # De perfil: un cristal delante del ojo (x = 12, y = 3.5) y la barra
    # hacia la oreja.
    filas = [
        '......KKKKKKKKK.',
        'KKKKKKKKKKKKKKKK',
        '........KKWKWKKK',
        '........KWKWKKKK',
        '.........KKKKKK.',
        '..........KKKK..',
        '...........KK...',
    ]
    registrar('gafas_meme', 'perfil', 'gafas_meme_lado.png', pintar(filas, {'K': NEGRO, 'W': REFLEJO}), (12, 3.5))


# ---------------------------------------------------------------------------
# La tienda ampliada: cinco para la cabeza, tres para los ojos, cuatro para el
# cuello y tres para la espalda.
#
# Cada ranura se apoya en un punto medido en las hojas (`medir.py`):
# - cabeza: lo alto del cráneo. El ancla del dibujo es el punto que cae ahí.
# - ojos: el centro entre los dos ojos (de frente) o el ojo que se ve (de lado).
# - cuello: la barbilla, donde la cabeza se apoya en el cuerpo.
# - espalda: también la barbilla, pero se pinta DETRÁS del bicho y se escala
#   con el cuerpo: lo que tapa el cuerpo no se ve y asoma lo de los lados.
#
# Todo a la medida del panda en su peso: ojos a 13 de separación, cabeza de
# 36 de ancho, barbilla 12,5 por debajo de los ojos y 19 hasta los pies.

AZUL = C(56, 116, 214)
AZUL_SH = C(36, 78, 158)
AZUL_HI = C(112, 166, 242)
MARINO = C(50, 54, 96)
MARINO_SH = C(32, 34, 66)
MARINO_HI = C(88, 96, 146)
CUERO = C(166, 104, 56)
CUERO_SH = C(120, 72, 38)
CUERO_HI = C(206, 144, 86)
CINTA = C(74, 44, 32)
METAL = C(164, 172, 186)
METAL_SH = C(112, 118, 136)
METAL_HI = C(218, 224, 234)
BRONCE = C(188, 128, 56)
BRONCE_SH = C(138, 88, 36)
HUESO = C(246, 232, 204)
HUESO_SH = C(206, 186, 152)
ORO = C(250, 202, 58)
ORO_SH = C(208, 146, 34)
ORO_HI = C(255, 240, 156)
GEMA_AZUL = C(66, 128, 230)
CIAN = C(46, 198, 228)
CIAN_SH = C(26, 142, 178)
CARTON = C(246, 242, 232)
CARTON_SH = C(206, 200, 190)
PARCHE = C(26, 22, 30)
PARCHE_HI = C(78, 72, 90)
CRISTAL = np.array([214, 236, 250, 96], np.uint8)
CREMA = C(250, 242, 226)
CREMA_SH = C(218, 204, 184)
SEDA = C(36, 32, 46)
SEDA_SH = C(22, 20, 30)
SEDA_HI = C(92, 88, 118)
PLUMA = C(252, 252, 255)
PLUMA_SH = C(212, 220, 240)
PLUMA_OUT = C(116, 122, 162)


def poligono(pts, w, h):
    """Un polígono como forma para `parte`, muestreado en la rejilla."""
    from PIL import ImageDraw
    m = Image.new('L', (w * 4, h * 4), 0)
    ImageDraw.Draw(m).polygon([(x * 4, y * 4) for x, y in pts], fill=255)
    m = np.array(m) > 127

    def f(x, y):
        xi = np.floor(x * 4).astype(int)
        yi = np.floor(y * 4).astype(int)
        dentro = (xi >= 0) & (xi < w * 4) & (yi >= 0) & (yi < h * 4)
        out = np.zeros(x.shape, bool)
        out[dentro] = m[yi[dentro], xi[dentro]]
        return out
    return f


def ell_rot(cx, cy, rx, ry, grados):
    a = np.radians(grados)
    c, s = np.cos(a), np.sin(a)

    def f(x, y):
        u = (x - cx) * c + (y - cy) * s
        v = -(x - cx) * s + (y - cy) * c
        return (u / rx) ** 2 + (v / ry) ** 2 <= 1
    return f


def union(*fs):
    def f(x, y):
        m = fs[0](x, y)
        for g in fs[1:]:
            m = m | g(x, y)
        return m
    return f


def menos(f, g):
    return lambda x, y: f(x, y) & ~g(x, y)


def rayas(cv, f, colores, sombras, cada, eje='x', sh=(1.2, 1.6)):
    """Una forma a rayas: la raya se elige por columna (o fila) y la sombra
    oscurece cada raya con la suya."""
    X, Y = rejilla(cv)
    m = f(X, Y)
    cv[dil(m) & ~m & (cv[..., 3] == 0)] = OUT
    banda = ((X if eje == 'x' else Y) // cada).astype(int) % len(colores)
    sombra = m & ~f(X + sh[0], Y + sh[1])
    for i, (c, s) in enumerate(zip(colores, sombras)):
        cv[m & (banda == i)] = c
        cv[sombra & (banda == i)] = s
    return m


def linea(cv, p0, p1, color):
    (x0, y0), (x1, y1) = p0, p1
    n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
    for t in np.linspace(0, 1, n * 2):
        cv[int(round(y0 + (y1 - y0) * t)), int(round(x0 + (x1 - x0) * t))] = color


# --- Cabeza -----------------------------------------------------------------

def gorra():
    # Del revés: de frente se ve la cúpula y el cierre de atrás, con su
    # ventanita; la visera apunta hacia atrás y sólo se ve de perfil.
    cv = lienzo(26, 14)
    parte(cv, ell(13, 2.2, 1.6, 1.3), AZUL_SH)
    cupula = lambda x, y: ell(13, 12.5, 11, 10)(x, y) & (y <= 12.6)
    m = parte(cv, cupula, AZUL, AZUL_SH, AZUL_HI)
    cv[4:9, 13] = AZUL_SH                       # la costura del centro
    X, Y = rejilla(cv)
    hueco = ell(13, 13, 3, 3.2)(X, Y)
    borde = ell(13, 13, 4, 4.2)(X, Y) & ~hueco & m
    cv[borde] = OUT
    cv[hueco & m] = 0
    cv[10, 11:16] = BLANCO                      # la tira del cierre
    cv[11, 11:16] = 0
    registrar('gorra_atras', 'frente', 'gorra_atras.png', cv, (13, 8))
    cv = lienzo(28, 14)
    parte(cv, ell(16, 2.2, 1.6, 1.3), AZUL_SH)
    parte(cv, lambda x, y: ell(16, 12.5, 10, 10)(x, y) & (y <= 12.6), AZUL, AZUL_SH, AZUL_HI)
    parte(cv, caja(0.8, 10, 12, 13, 1), AZUL_SH, sh=(0.8, 1.2))
    registrar('gorra_atras', 'perfil', 'gorra_atras_lado.png', cv, (16, 8))


def boina():
    # Abombada hacia un lado, con el rabito arriba. De perfil se espeja para
    # que caiga hacia atrás, como el gorro.
    cv = lienzo(28, 12)
    parte(cv, caja(12.6, 0.8, 14.6, 3.4, 0.6), MARINO_SH)
    parte(cv, union(ell(14.5, 7, 12.5, 4.2), ell(19, 5.6, 7.5, 4.2)),
          MARINO, MARINO_SH, MARINO_HI)
    registrar('boina', 'frente', 'boina.png', cv, (14, 9), apunta_der=True)


def vaquero():
    cv = lienzo(36, 18)
    copa = menos(caja(9.5, 2, 26.5, 14, 3), ell(18, 1.4, 3.6, 2.0))
    parte(cv, copa, CUERO, CUERO_SH, CUERO_HI)
    cv[11:13, 10:26] = CINTA
    cv[11, 10:26:3] = CUERO_SH
    ala = union(ell(18, 14, 16, 2.4), ell(2.8, 12.4, 2.2, 2.6), ell(33.2, 12.4, 2.2, 2.6))
    parte(cv, ala, CUERO, CUERO_SH, CUERO_HI, sh=(0.6, 1.4))
    registrar('sombrero_vaquero', 'frente', 'sombrero_vaquero.png', cv, (18, 15))


def vikingo():
    cv = lienzo(38, 22)
    X, Y = rejilla(cv)
    puntos = []
    for t in np.linspace(0, 1, 60):
        x = 9.5 - 7.0 * t ** 0.6
        y = 13.0 - 11.0 * t ** 1.5
        puntos.append((x, y, 2.5 * (1 - t) + 0.55))

    def cuerno(espejo):
        def f(x, y):
            xx = 38 - x if espejo else x
            m = np.zeros(x.shape, bool)
            for cx, cy, r in puntos:
                m |= (xx - cx) ** 2 + (y - cy) ** 2 <= r * r
            return m
        return f
    parte(cv, cuerno(False), HUESO, HUESO_SH, sh=(1.0, 1.4))
    parte(cv, cuerno(True), HUESO, HUESO_SH, sh=(-1.0, 1.4), ho=(-1.0, 1.3))
    parte(cv, lambda x, y: ell(19, 15.5, 11, 11.5)(x, y) & (y <= 15.5), METAL, METAL_SH, METAL_HI)
    parte(cv, caja(7.5, 13, 30.5, 17.6, 1), BRONCE, BRONCE_SH, sh=(0.8, 1.2))
    for x in range(10, 29, 4):
        cv[15, x] = METAL_HI
    registrar('casco_vikingo', 'frente', 'casco_vikingo.png', cv, (19, 13))


def corona():
    cv = lienzo(24, 14)
    picos = []
    for xc, alto in ((3.5, 4.6), (8, 3.8), (12, 2.4), (16, 3.8), (20.5, 4.6)):
        picos.append(poligono([(xc - 2.6, 9), (xc, alto), (xc + 2.6, 9)], 24, 14))
        picos.append(ell(xc, alto - 0.4, 1.2, 1.2))
    parte(cv, union(caja(1.6, 8, 22.4, 13, 0.8), *picos), ORO, ORO_SH, ORO_HI, sh=(1.0, 1.2))
    cv[9:12, 11:13] = ROJO
    cv[9, 11] = ROJO_HI
    cv[10:12, 6] = GEMA_AZUL
    cv[10:12, 17] = GEMA_AZUL
    registrar('corona', 'frente', 'corona.png', cv, (12, 11))


# --- Ojos -------------------------------------------------------------------

def gafas_3d():
    cv = lienzo(28, 9)
    cv[3, 0:3] = CARTON_SH
    cv[3, 25:28] = CARTON_SH
    parte(cv, caja(2.5, 0.5, 25.5, 8.5, 1.2), CARTON, CARTON_SH)
    cv[2:7, 4:11] = ROJO
    cv[6, 4:11] = ROJO_SH
    cv[2:7, 17:24] = CIAN
    cv[6, 17:24] = CIAN_SH
    cv[2, 5] = BRILLO
    cv[2, 18] = BRILLO
    cv[7:9, 13:15] = 0                          # el hueco de la nariz
    cv[7, 12] = OUT
    cv[7, 15] = OUT
    registrar('gafas_3d', 'frente', 'gafas_3d.png', cv, (14, 4.5))
    cv = lienzo(16, 9)
    cv[3, 0:10] = CARTON_SH
    cv[2, 1] = CARTON_SH
    parte(cv, caja(8.5, 0.5, 15.5, 8.5, 1), CARTON, CARTON_SH)
    cv[2:7, 10:14] = CIAN
    cv[6, 10:14] = CIAN_SH
    cv[2, 11] = BRILLO
    registrar('gafas_3d', 'perfil', 'gafas_3d_lado.png', cv, (12, 4.5))


def parche():
    cv = lienzo(28, 12)
    linea(cv, (10, 4), (27, 0.5), PARCHE)        # la cinta, por la frente
    linea(cv, (3, 6), (0, 7), PARCHE)
    parte(cv, ell(7.5, 6.8, 4.4, 4.1), PARCHE, hi=PARCHE_HI, contorno=None)
    registrar('parche_pirata', 'frente', 'parche_pirata.png', cv, (14, 6.5))
    cv = lienzo(16, 12)
    linea(cv, (9, 4), (0, 2.5), PARCHE)
    parte(cv, ell(12, 6.8, 3.6, 4.1), PARCHE, hi=PARCHE_HI, contorno=None)
    registrar('parche_pirata', 'perfil', 'parche_pirata_lado.png', cv, (12, 6.5))


def monoculo(cv, cx, cy, cadena):
    X, Y = rejilla(cv)
    dentro = ell(cx, cy, 3.4, 3.4)
    parte(cv, menos(ell(cx, cy, 4.6, 4.6), dentro), ORO, ORO_SH, ORO_HI,
          contorno=None, sh=(0.8, 0.8), ho=(0.8, 0.8))
    cv[dentro(X, Y)] = CRISTAL
    cv[int(cy) - 2, int(cx) - 1] = BRILLO
    cv[int(cy) - 1, int(cx) - 2] = BRILLO
    for i, (x, y) in enumerate(cadena):
        cv[int(y), int(x)] = ORO if i % 2 == 0 else ORO_SH


def monoculos():
    cv = lienzo(28, 17)
    cadena = [(24 + 2.2 * np.sin(t * 2.6), 9.5 + 6.5 * t) for t in np.linspace(0, 1, 8)]
    monoculo(cv, 20.5, 5.5, cadena)
    registrar('monoculo', 'frente', 'monoculo.png', cv, (14, 5.5))
    cv = lienzo(16, 17)
    cadena = [(13.5 - 4.0 * t ** 1.5, 9.5 + 6.5 * t) for t in np.linspace(0, 1, 8)]
    monoculo(cv, 11.5, 5.5, cadena)
    registrar('monoculo', 'perfil', 'monoculo_lado.png', cv, (12, 5.5))


# --- Cuello -----------------------------------------------------------------

def panuelo():
    cv = lienzo(24, 12)
    pico = lambda x, y: (y >= 2) & (y <= 11) & (np.abs(x - 12) <= (11 - y) * 1.0)
    parte(cv, union(caja(0.8, 0.5, 23.2, 3.6, 1.2), pico), ROJO, ROJO_SH, ROJO_HI)
    for x, y in ((4, 2), (9, 4), (15, 4), (12, 6), (20, 2), (11, 9)):
        cv[y, x] = BLANCO
    registrar('panuelo_rojo', 'frente', 'panuelo_rojo.png', cv, (12, 1.5))
    cv = lienzo(16, 12)
    pico = poligono([(7, 2), (15.6, 2), (13, 10.8)], 16, 12)
    parte(cv, union(caja(0.6, 0.5, 15.4, 3.6, 1.2), pico), ROJO, ROJO_SH, ROJO_HI)
    for x, y in ((3, 2), (9, 2), (12, 4), (13, 7)):
        cv[y, x] = BLANCO
    registrar('panuelo_rojo', 'perfil', 'panuelo_rojo_lado.png', cv, (7, 1.5))


def pajarita():
    cv = lienzo(16, 8)
    alas = union(poligono([(0.6, 0.6), (8, 3.2), (8, 4.8), (0.6, 7.4)], 16, 8),
                 poligono([(15.4, 0.6), (8, 3.2), (8, 4.8), (15.4, 7.4)], 16, 8))
    parte(cv, alas, SEDA, SEDA_SH, SEDA_HI)
    parte(cv, caja(6.2, 2, 9.8, 6, 0.6), SEDA_HI, SEDA, contorno=None, sh=(0.8, 1.0))
    cv[1, 2] = SEDA_HI
    cv[1, 13] = SEDA_HI
    registrar('pajarita', 'frente', 'pajarita.png', cv, (8, 1.5))
    cv = lienzo(14, 8)
    parte(cv, poligono([(9.5, 4), (13.6, 0.8), (13.6, 7.2)], 14, 8), SEDA, SEDA_SH, SEDA_HI)
    parte(cv, caja(8, 2.4, 11, 5.6, 0.6), SEDA_HI, SEDA, sh=(0.8, 1.0))
    registrar('pajarita', 'perfil', 'pajarita_lado.png', cv, (6, 1.5))


def bufanda():
    colores, sombras = [ROJO, CREMA], [ROJO_SH, CREMA_SH]
    cv = lienzo(26, 15)
    rayas(cv, caja(16.6, 3, 21.4, 13.6, 0.8), colores, sombras, 2, eje='y')
    for x in (17, 19, 21):
        cv[14, x] = ROJO_SH
    rayas(cv, caja(0.8, 0.5, 25.2, 5.6, 2), colores, sombras, 3)
    registrar('bufanda_rayas', 'frente', 'bufanda_rayas.png', cv, (13, 2))
    cv = lienzo(18, 15)
    rayas(cv, poligono([(3, 3), (8.6, 3), (5.6, 13.6), (0.6, 12.4)], 18, 15),
          colores, sombras, 2, eje='y')
    for x in (1, 3, 5):
        cv[14, x] = ROJO_SH
    rayas(cv, caja(0.8, 0.5, 17.2, 5.6, 2), colores, sombras, 3)
    registrar('bufanda_rayas', 'perfil', 'bufanda_rayas_lado.png', cv, (10, 2))


def cadena(cv, camino, medalla):
    X, Y = rejilla(cv)

    def cuerda(x, y):
        m = np.zeros(x.shape, bool)
        for cx, cy in camino:
            m |= (x - cx) ** 2 + (y - cy) ** 2 <= 1.45 ** 2
        return m
    parte(cv, cuerda, ORO, ORO_SH, ORO_HI, sh=(0.9, 1.1), ho=(0.9, 1.0))
    for i, (cx, cy) in enumerate(camino[::3]):
        if i % 2:
            cv[int(cy), int(cx)] = ORO_SH          # los eslabones
    mx, my = medalla
    parte(cv, ell(mx, my, 3.1, 3.1), ORO, ORO_SH, ORO_HI)
    cv[int(my), int(mx)] = ROJO
    cv[int(my) - 1, int(mx) - 1] = ORO_HI


def cadenas():
    cv = lienzo(24, 15)
    camino = [(12 + 9.5 * np.cos(a), 1.6 + 7.6 * np.sin(a)) for a in np.linspace(0, np.pi, 40)]
    cadena(cv, camino, (12, 10.6))
    registrar('cadena_oro', 'frente', 'cadena_oro.png', cv, (12, 2))
    cv = lienzo(14, 15)
    camino = [(1.6 + 7.4 * np.sin(a), 1.6 + 7.6 * (1 - np.cos(a))) for a in np.linspace(0, np.pi / 2, 24)]
    cadena(cv, camino, (9.6, 11))
    registrar('cadena_oro', 'perfil', 'cadena_oro_lado.png', cv, (5, 2))


# --- Espalda ----------------------------------------------------------------

def capa():
    # De frente el cuerpo la tapa casi entera: asoma por los lados y abajo.
    cv = lienzo(52, 24)
    X, Y = rejilla(cv)
    trapecio = poligono([(14, 1), (38, 1), (51.4, 21.5), (0.6, 21.5)], 52, 24)
    bajo = lambda x, y: y <= 20.6 + 1.3 * np.sin(x * 0.85)
    parte(cv, lambda x, y: trapecio(x, y) & bajo(x, y), ROJO, ROJO_SH, ROJO_HI)
    for x0, x1 in ((15, 8), (21, 17), (31, 35), (37, 44)):
        for y in range(6, 21):
            t = (y - 6) / 15
            cv[y, int(round(x0 + (x1 - x0) * t))] = ROJO_SH    # los pliegues
    registrar('capa_roja', 'frente', 'capa_roja.png', cv, (26, 3))
    cv = lienzo(30, 26)
    vuelo = poligono([(16, 1), (24, 1), (23, 23.5), (0.6, 22), (4, 12)], 30, 26)
    bajo = lambda x, y: y <= 22.4 + 1.2 * np.sin(x * 0.9)
    parte(cv, lambda x, y: vuelo(x, y) & bajo(x, y), ROJO, ROJO_SH, ROJO_HI)
    for x0, x1 in ((15, 5), (19, 12)):
        for y in range(5, 22):
            t = (y - 5) / 17
            cv[y, int(round(x0 + (x1 - x0) * t))] = ROJO_SH
    registrar('capa_roja', 'perfil', 'capa_roja_lado.png', cv, (21, 3))


def ala(cv, raiz, espejo=False):
    """Un ala de plumas que sale de `raiz` hacia arriba a la izquierda (o a la
    derecha, espejada). Cada pluma tapa a la de detrás con su línea."""
    rx, ry = raiz
    plumas = []
    for grados, largo, ancho in ((-25, 9, 2.8), (-5, 11, 3.0), (15, 12, 3.2), (35, 12, 3.2)):
        a = np.radians(grados)
        d = (-np.cos(a), -np.sin(a))
        cx, cy = rx + d[0] * (largo - 2), ry + d[1] * (largo - 2)
        plumas.append(ell_rot(cx, cy, largo, ancho, grados))
    plumas.append(ell_rot(rx - 5, ry - 3, 6.5, 5, 20))       # las cobertoras
    if espejo:
        w = cv.shape[1]
        plumas = [(lambda f: (lambda x, y: f(w - x, y)))(f) for f in plumas]
    X, Y = rejilla(cv)
    todo = np.zeros(X.shape, bool)
    for f in plumas:
        todo |= f(X, Y)
    cv[dil(todo) & ~todo & (cv[..., 3] == 0)] = PLUMA_OUT
    s = -1 if espejo else 1
    for f in plumas:
        m = f(X, Y)
        cv[dil(m) & ~m & todo] = PLUMA_SH
        cv[m] = PLUMA
        cv[m & ~f(X + 0.9 * s, Y + 1.3)] = PLUMA_SH


def alas():
    cv = lienzo(60, 28)
    ala(cv, (24, 16))
    ala(cv, (24, 16), espejo=True)
    registrar('alas_angel', 'frente', 'alas_angel.png', cv, (30, 21))
    cv = lienzo(32, 28)
    ala(cv, (24, 16))
    registrar('alas_angel', 'perfil', 'alas_angel_lado.png', cv, (30, 21))


def aura():
    # Un halo dorado alrededor de todo el bicho, más fuerte en el borde, con
    # destellos. Va detrás: el bicho tapa el centro.
    cv = lienzo(60, 66)
    X, Y = rejilla(cv)
    r = np.sqrt(((X - 30) / 27) ** 2 + ((Y - 32.5) / 31) ** 2)
    for desde, alfa in ((0.84, 90), (0.91, 160)):
        cv[(r > desde) & (r <= 1)] = [255, 226, 110, alfa]
    borde = (r > 0.95) & (r <= 1)
    cv[borde] = ORO
    cv[borde & ((X.astype(int) + Y.astype(int)) % 4 == 0)] = ORO_HI
    for x, y, grande in ((7, 15, 1), (53, 21, 1), (11, 52, 0), (49, 55, 1), (30, 2, 0), (3, 34, 0), (57, 40, 0)):
        cv[y, x] = BLANCO
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            cv[y + dy, x + dx] = ORO_HI
            if grande:
                cv[y + 2 * dy, x + 2 * dx] = ORO
    registrar('aura_dorada', 'frente', 'aura_dorada.png', cv, (30, 38.5))


# ---------------------------------------------------------------------------

DIBUJOS = {}


def registrar(id_, vista, nombre, cv, ancla, apunta_der=False):
    guardar(cv, nombre)
    d = DIBUJOS.setdefault(id_, {})
    d[vista] = {'png': nombre, 'tam': [cv.shape[1], cv.shape[0]], 'ancla': list(ancla)}
    if apunta_der:
        d['apuntaDer'] = True


def escribir_ts():
    """Las medidas de cada dibujo y sus `require`, para la app."""
    raiz = os.path.dirname(os.path.dirname(os.path.dirname(AQUI)))
    num = lambda v: json.dumps(v).replace('.0,', ',').replace('.0]', ']')
    lineas = [
        '/**',
        ' * El tamaño de cada dibujo de accesorio y el punto que se apoya en su',
        ' * ranura, en la rejilla de 64 (la mitad que el PNG).',
        ' *',
        ' * GENERADO por assets/mascotas/accesorios/dibujar.py: no se toca a mano.',
        ' */',
        "import type { IdAccesorio } from '../game/accesorios';",
        '',
        'export type Dibujo = { tam: [number, number]; ancla: [number, number] };',
        '',
        'export type Dibujos = {',
        '  frente: Dibujo;',
        '  /** De perfil, mirando a la derecha. Sin él, de lado se usa el de frente. */',
        '  perfil?: Dibujo;',
        '  /** Si el de frente apunta a la derecha y de perfil debe caer hacia atrás. */',
        '  apuntaDer?: boolean;',
        '};',
        '',
        'export const DIBUJOS: Record<IdAccesorio, Dibujos> = {',
    ]
    imagenes = [
        '/**',
        ' * Los PNG de cada accesorio, con `require` literal como las hojas: el',
        ' * empaquetador resuelve las rutas al compilar.',
        ' *',
        ' * GENERADO por assets/mascotas/accesorios/dibujar.py: no se toca a mano.',
        ' */',
        "import type { IdAccesorio } from '../game/accesorios';",
        '',
        'export const IMAGENES_ACCESORIOS: Record<IdAccesorio, { frente: number; perfil?: number }> = {',
    ]
    for id_ in sorted(DIBUJOS):
        d = DIBUJOS[id_]
        partes = [f"{v}: {{ tam: {num(d[v]['tam'])}, ancla: {num(d[v]['ancla'])} }}"
                  for v in ('frente', 'perfil') if v in d]
        if d.get('apuntaDer'):
            partes.append('apuntaDer: true')
        lineas.append(f"  {id_}: {{ {', '.join(partes)} }},")
        imagenes.append(f'  {id_}: {{')
        for v in ('frente', 'perfil'):
            if v in d:
                imagenes.append(f"    {v}: require('../../assets/mascotas/accesorios/{d[v]['png']}'),")
        imagenes.append('  },')
    lineas.append('};')
    imagenes.append('};')
    for nombre, texto in (('dibujosAccesorios.ts', lineas), ('imagenesAccesorios.ts', imagenes)):
        with open(os.path.join(raiz, 'src', 'components', nombre), 'w', encoding='utf-8', newline='\n') as f:
            f.write('\n'.join(texto) + '\n')


if __name__ == '__main__':
    gafas_frente()
    gafas_lado()
    gafas_meme()
    gorro()
    gorra()
    boina()
    vaquero()
    vikingo()
    corona()
    gafas_3d()
    parche()
    monoculos()
    panuelo()
    pajarita()
    bufanda()
    cadenas()
    capa()
    alas()
    aura()
    ampliacion.dibujar(registrar)
    escribir_ts()
