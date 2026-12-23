"""Lo justo para dibujar pixel art con código: lo usan los generadores de la casa."""
import numpy as np
from PIL import Image

UP = 2
CONTORNO = '#281a24'


def rgb(c):
    c = c.lstrip('#')
    return [int(c[i:i + 2], 16) for i in (0, 2, 4)] + [255]


def mezcla(a, b, k):
    a, b = rgb(a), rgb(b)
    return '#%02x%02x%02x' % tuple(int(round(a[i] + (b[i] - a[i]) * k)) for i in range(3))


class Lienzo:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.a = np.zeros((h, w, 4), np.uint8)
        self.X, self.Y = np.meshgrid(np.arange(w) + 0.5, np.arange(h) + 0.5)

    def pon(self, m, c):
        self.a[m] = rgb(c)
        return m

    def borra(self, m):
        self.a[m] = 0

    # formas: devuelven la máscara; con color, además la pintan
    def rect(self, x0, y0, x1, y1, c=None):
        """De x0,y0 a x1,y1 sin incluir el final."""
        m = (self.X > x0) & (self.X < x1) & (self.Y > y0) & (self.Y < y1)
        return self.pon(m, c) if c else m

    def caja(self, x0, y0, x1, y1, r, c=None):
        dx = np.maximum(np.maximum(x0 + r - self.X, self.X - (x1 - r)), 0)
        dy = np.maximum(np.maximum(y0 + r - self.Y, self.Y - (y1 - r)), 0)
        m = (dx ** 2 + dy ** 2 <= r * r) & self.rect(x0, y0, x1, y1)
        return self.pon(m, c) if c else m

    def elip(self, cx, cy, rx, ry, c=None):
        m = ((self.X - cx) / rx) ** 2 + ((self.Y - cy) / ry) ** 2 <= 1
        return self.pon(m, c) if c else m

    def poli(self, pts, c=None):
        m = np.zeros((self.h, self.w), bool)
        n = len(pts)
        for i in range(n):
            (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % n]
            if y0 == y1:
                continue
            cruza = (y0 > self.Y) != (y1 > self.Y)
            m ^= cruza & (self.X < (x1 - x0) * (self.Y - y0) / (y1 - y0) + x0)
        return self.pon(m, c) if c else m

    def linea(self, x0, y0, x1, y1, c, g=1):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n):
            k = i / max(1, n - 1)
            x, y = int(round(x0 + (x1 - x0) * k)), int(round(y0 + (y1 - y0) * k))
            self.a[max(0, y):max(0, y + g), max(0, x):max(0, x + g)] = rgb(c)

    def punto(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.a[int(y), int(x)] = rgb(c)

    def puntos(self, xys, c):
        for x, y in xys:
            self.punto(x, y, c)

    def dibujo(self, x, y, filas, tintas):
        """Pixel a pixel, con letras. El punto es transparente."""
        for j, fila in enumerate(filas):
            for i, letra in enumerate(fila):
                if letra in tintas:
                    self.punto(x + i, y + j, tintas[letra])

    def volumen(self, m, c, sombra=None, brillo=None, ds=(1, 2), db=(1, 1)):
        """Una forma con sombra abajo a la derecha y brillo arriba a la izquierda."""
        self.pon(m, c)
        if sombra:
            self.pon(m & ~corre(m, -ds[0], -ds[1]), sombra)
        if brillo:
            self.pon(m & ~corre(m, db[0], db[1]), brillo)
        return m

    def contorno(self, c=CONTORNO):
        m = self.a[..., 3] > 0
        d = m | corre(m, 1, 0) | corre(m, -1, 0) | corre(m, 0, 1) | corre(m, 0, -1)
        self.pon(d & ~m, c)

    def pega(self, otro, x=0, y=0):
        for j in range(otro.h):
            for i in range(otro.w):
                if otro.a[j, i, 3] and 0 <= j + y < self.h and 0 <= i + x < self.w:
                    self.a[j + y, i + x] = otro.a[j, i]

    def copia(self):
        o = Lienzo(self.w, self.h)
        o.a = self.a.copy()
        return o


def corre(m, dx, dy):
    """La máscara desplazada, sin dar la vuelta por el otro lado."""
    o = np.zeros_like(m)
    h, w = m.shape
    o[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = \
        m[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]
    return o


def guardar(cuadros, ruta):
    """Los fotogramas en fila, al doble y con paleta: sin perder un color."""
    a = np.concatenate([c.a for c in cuadros], axis=1)
    a[a[..., 3] == 0] = 0
    h, w = a.shape[:2]
    colores, donde = np.unique(a.reshape(-1, 4), axis=0, return_inverse=True)
    assert len(colores) <= 256, f'{ruta}: {len(colores)} colores'
    donde = donde.reshape(h, w).astype(np.uint8).repeat(UP, 0).repeat(UP, 1)
    im = Image.fromarray(donde, 'P')
    im.putpalette(colores[:, :3].reshape(-1).tolist())
    opciones = {'transparency': bytes(colores[:, 3].tolist())} if colores[:, 3].min() == 0 else {}
    im.save(ruta, optimize=True, bits=8 if len(colores) > 16 else 4, **opciones)
