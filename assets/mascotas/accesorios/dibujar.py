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

Uso:  python dibujar.py
"""
import os

import numpy as np
from PIL import Image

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
    img.save(os.path.join(AQUI, nombre))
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
    guardar(cv, 'gafas_sol.png')


def gafas_lado():
    # De perfil mirando a la derecha: un cristal delante del ojo y la patilla
    # hacia la oreja. El ojo va en x = 11.5, y = 3.5.
    cv = lienzo(16, 9)
    cv[3, 0:10] = MONTURA
    cv[2, 1] = MONTURA  # la patilla dobla al llegar a la oreja
    lente(cv, 9, 1, 15, 8)
    guardar(cv, 'gafas_sol_lado.png')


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
    guardar(cv, 'gorro_navidad.png')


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
    guardar(pintar(filas, {'K': NEGRO, 'W': REFLEJO}), 'gafas_meme.png')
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
    guardar(pintar(filas, {'K': NEGRO, 'W': REFLEJO}), 'gafas_meme_lado.png')


if __name__ == '__main__':
    gafas_frente()
    gafas_lado()
    gafas_meme()
    gorro()
