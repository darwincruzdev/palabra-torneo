"""Los veinte objetos de la segunda tanda: cuatro por ranura, dos humildes y dos medios.

Con las mismas medidas y reglas que los de `fondos.py` y `muebles.py`. Los
adornos traen sólo dos fotogramas: un tictac, una llama, una nota, un aleteo.
"""
import numpy as np
from fondos import CX, H, SUELO, W, tablas, zocalo
from lienzo import Lienzo, corre, mezcla
from muebles import AH, AW, CH, CW, MAD, MAD_L, MAD_S, _cama, _oval, _pienso

ACERO, ACERO_L, ACERO_S = '#a9b2bd', '#e4eaf0', '#6f7986'


# ------------------------------------------------------------------- fondos

def _bote(l, x, y, c, an=8, al=10):
    """Un bote de pintura con su chorretón, apoyado en y."""
    l.volumen(l.rect(x, y - al, x + an, y), '#8a929b', '#666e78', '#aab2ba', (2, 0))
    l.rect(x, y - al + 3, x + an, y - 2, c)
    l.rect(x + an - 2, y - al + 3, x + an, y - 2, mezcla(c, '#1c1a22', 0.3))
    l.rect(x + 2, y - al, x + 3, y - 1, mezcla(c, '#ffffff', 0.25))


def _cajon(l, x, y, an, al, c='#8f7354'):
    l.volumen(l.rect(x, y - al, x + an, y), c, mezcla(c, '#1c1a22', 0.28), mezcla(c, '#ffffff', 0.18), (1, 1))
    l.rect(x + an // 2 - 2, y - al, x + an // 2 + 2, y, mezcla(c, '#efe3c0', 0.4))


def trastero():
    l = Lienzo(W, H)
    r = np.random.RandomState(7)
    l.rect(0, 0, W, SUELO, '#474e52')
    for j, y in enumerate(range(0, SUELO, 16)):
        l.rect(0, y + 15, W, y + 16, '#3d4347')
        l.rect(0, y, W, y + 1, '#4d555a')
        for x in range(-16 + (j % 2) * 16, W, 32):
            l.rect(x + 31, y, x + 32, y + 16, '#3d4347')
    for _ in range(160):
        x, y = r.randint(0, W), r.randint(0, SUELO - 6)
        l.rect(x, y, x + r.randint(1, 4), y + 1, ['#4e565a', '#424950'][r.randint(2)])
    zocalo(l, '#3a4044', '#50585c', '#23272b', 4)

    def estante(x0, x1, cosas):
        for x in (x0, x1 - 4):
            l.rect(x, 12, x + 4, SUELO, '#7a838c')
            l.rect(x, 12, x + 1, SUELO, '#98a1aa')
            l.rect(x + 3, 12, x + 4, SUELO, '#565e67')
            for y in range(15, SUELO - 2, 5):
                l.rect(x + 1, y, x + 2, y + 2, '#4a525a')
        for y, fila in zip((36, 61, 86), cosas):
            l.rect(x0 + 4, y - 17, x1 - 4, y, '#3a4146')
            for f in fila:
                f(y)
            l.rect(x0, y, x1, y + 4, '#87909a')
            l.rect(x0, y, x1, y + 1, '#a8b1ba')
            l.rect(x0, y + 3, x1, y + 4, '#565e67')

    def libros(x, n):
        def f(y):
            k = x
            for i in range(n):
                al, an = 9 + (i * 5) % 5, 3 + i % 2
                c = ['#7c5560', '#5b7480', '#84765a', '#5f7a62'][i % 4]
                l.rect(k, y - al, k + an, y, c)
                l.rect(k, y - al, k + 1, y, mezcla(c, '#ffffff', 0.18))
                k += an
        return f

    def bote(x, c):
        return lambda y: _bote(l, x, y, c)

    def cajon(x, an, al, c='#8f7354'):
        return lambda y: _cajon(l, x, y, an, al, c)

    def balon(x):
        def f(y):
            l.volumen(l.elip(x, y - 6, 6, 6), '#b8764a', '#8c5636', '#d0946a')
            l.linea(x - 6, y - 6, x + 5, y - 6, '#5c3a2a')
            l.linea(x, y - 12, x, y - 1, '#5c3a2a')
        return f
    estante(CX - 50, CX + 50, [
        [cajon(CX - 42, 24, 14), bote(CX - 13, '#a85a50'), bote(CX - 3, '#5a86a0'), cajon(CX + 14, 28, 10, '#7f6b54')],
        [libros(CX - 43, 8), balon(CX + 4), cajon(CX + 18, 22, 13)],
        [cajon(CX - 44, 30, 12, '#7f6b54'), bote(CX - 8, '#a89a50'), cajon(CX + 6, 20, 14), bote(CX + 32, '#6a9068')],
    ])
    estante(6, 72, [[cajon(14, 20, 12), bote(40, '#5a86a0')], [balon(22), libros(36, 7)], [bote(14, '#a85a50'), cajon(28, 32, 13)]])
    estante(248, 314, [[libros(256, 6), cajon(284, 20, 13)], [cajon(256, 26, 12, '#7f6b54'), bote(288, '#a89a50')], [balon(268), bote(282, '#6a9068')]])
    # La escoba y la escalera, contra la pared.
    l.rect(CX + 62, 22, CX + 64, 80, '#8a6a4a')
    l.poli([(CX + 57, 92), (CX + 60, 78), (CX + 66, 78), (CX + 69, 92)], '#a88e58')
    for x in range(CX + 59, CX + 68, 3):
        l.rect(x, 82, x + 1, 92, '#85703f')
    for x in (CX - 74, CX - 60):
        l.rect(x, 20, x + 2, SUELO, '#8a6a4a')
    for y in range(28, 92, 11):
        l.rect(CX - 74, y, CX - 58, y + 2, '#7a5c40')
    # Cemento con manchas de pintura.
    l.rect(0, SUELO, W, H, '#565a5c')
    for _ in range(420):
        x, y = r.randint(0, W), r.randint(SUELO, H)
        l.rect(x, y, x + r.randint(1, 4), y + 1, ['#5e6264', '#4e5254'][r.randint(2)])
    for x in range(-40, W + 40, 64):
        l.linea(x + 20, SUELO, x + (x + 20 - CX) * 0.4 + 20, H - 1, '#494d4f')
    l.rect(0, 122, W, 123, '#494d4f')
    for x, y, c in [(CX - 40, 128, '#5f7884'), (CX + 46, 116, '#7c5a56'), (56, 134, '#7c7656'), (278, 128, '#5f7884')]:
        l.elip(x, y, 6, 2, c)
        l.elip(x + 8, y + 2, 2, 1, c)
    m = l.rect(0, SUELO, W, SUELO + 2)
    l.a[m, :3] = (l.a[m, :3] * 0.72).astype(np.uint8)
    return l


def _celo(l, x, y, g=1):
    """Un trozo de cinta, en diagonal."""
    pts = [(x - 4, y + 2 * g), (x + 3, y - 3 * g), (x + 5, y - 1 * g), (x - 2, y + 4 * g)]
    l.poli(pts, '#cfc49c')


def posteres():
    l = Lienzo(W, H)
    l.rect(0, 0, W, SUELO, '#4a5272')
    for x in range(0, W, 20):
        l.rect(x, 0, x + 10, SUELO, '#4e5678')
    # Una grieta, tapada con cinta.
    for p, q in [((CX - 30, 0), (CX - 26, 8)), ((CX - 26, 8), (CX - 31, 14)), ((206, 70), (212, 80)), ((212, 80), (208, 88))]:
        l.linea(*p, *q, '#383f5a')
    _celo(l, CX - 28, 8)
    _celo(l, 210, 79)

    def cartel(x, y, an, al, papel):
        l.rect(x + 1, y + 1, x + an + 1, y + al + 1, '#3b4260')
        l.rect(x, y, x + an, y + al, papel)

    def cinta(x, y, an, al):
        _celo(l, x, y)
        _celo(l, x + an, y, -1)
        _celo(l, x, y + al, -1)
        _celo(l, x + an, y + al)

    def espacio(x, y):
        cartel(x, y, 34, 44, '#262c4c')
        for i, (a, b) in enumerate([(4, 5), (28, 8), (9, 30), (25, 36), (16, 4), (30, 24), (5, 18)]):
            l.punto(x + a, y + b, '#e8dfb8' if i % 2 else '#9fb0dc')
        l.volumen(l.elip(x + 17, y + 20, 8, 8), '#c98a5a', '#96603f', '#e0ac7c', (2, 2))
        m = l.elip(x + 17, y + 21, 14, 3.6) & ~l.elip(x + 17, y + 20.4, 11, 2.2)
        l.pon(m & ~(l.rect(x + 9, y, x + 25, y + 20)), '#d8c68c')
        l.rect(x + 8, y + 38, x + 26, y + 40, '#8a96c4')
        cinta(x, y, 34, 44)

    def letras(x, y):
        # Una partida a medias.
        cartel(x, y, 38, 34, '#d8d2c0')
        colores = ['gyxxg', 'xggyx', 'ggggg']
        for j, fila in enumerate(colores):
            for i, c in enumerate(fila):
                t = {'g': '#6f9a6c', 'y': '#c8a858', 'x': '#8c8c90'}[c]
                l.rect(x + 3 + i * 7, y + 4 + j * 8, x + 9 + i * 7, y + 11 + j * 8, t)
                l.rect(x + 5 + i * 7, y + 6 + j * 8, x + 7 + i * 7, y + 9 + j * 8, mezcla(t, '#ffffff', 0.5))
        l.rect(x + 8, y + 29, x + 30, y + 31, '#8c8c90')
        cinta(x, y, 38, 34)

    def huella(x, y):
        cartel(x, y, 30, 38, '#b8626a')
        l.elip(x + 15, y + 22, 6.6, 5.4, '#ecd8c4')
        for a, b in [(7, 15), (12, 10), (18, 10), (23, 15)]:
            l.elip(x + a, y + b, 2.4, 3, '#ecd8c4')
        l.rect(x + 6, y + 32, x + 24, y + 34, '#ecd8c4')
        cinta(x, y, 30, 38)

    def monte(x, y):
        cartel(x, y, 40, 30, '#d08a68')
        l.rect(x, y, x + 40, y + 8, '#a86a78')
        l.elip(x + 26, y + 14, 5, 5, '#f0cc88')
        l.poli([(x, y + 30), (x, y + 22), (x + 11, y + 11), (x + 20, y + 21), (x + 28, y + 16), (x + 40, y + 26), (x + 40, y + 30)], '#5a5878')
        l.poli([(x + 11, y + 11), (x + 7, y + 15), (x + 11, y + 16), (x + 15, y + 15)], '#d8d4dc')
        cinta(x, y, 40, 30)
    letras(CX - 19, 14)
    espacio(CX - 66, 20)
    huella(CX + 32, 24)
    monte(CX - 22, 57)
    monte(20, 16)
    huella(32, 50)
    espacio(258, 14)
    letras(252, 56)
    tablas(l, ['#6a5348', '#70594d', '#644e44'], '#4c3b34', '#7d6557', semilla=6)
    zocalo(l, '#626a8c', '#7a83a6', '#333850')
    return l


def _maceta(l, x, y, c, an=7, al=9):
    m = l.poli([(x - an, y - al), (x + an, y - al), (x + an - 2, y), (x - an + 2, y)])
    l.volumen(m, c, mezcla(c, '#3a3a40', 0.25), mezcla(c, '#ffffff', 0.35), (2, 0))
    l.rect(x - an - 1, y - al, x + an + 1, y - al + 2, mezcla(c, '#ffffff', 0.2))


def nordico():
    l = Lienzo(W, H)
    l.rect(0, 0, W, SUELO, '#b6bfb8')
    # El friso de madera blanca.
    l.rect(0, 58, W, SUELO, '#d3d5cd')
    l.rect(0, 57, W, 60, '#e4e5dd')
    l.rect(0, 60, W, 61, '#a9ada6')
    for x in range(4, W, 12):
        l.rect(x, 61, x + 1, SUELO, '#c0c3bb')
    ver, ver_s, ver_l = '#6f9a78', '#4d7459', '#94bb98'

    def ventana(x, an, al):
        y = 6
        l.rect(x - 4, y - 3, x + an + 4, y + al + 4, '#ece9df')
        l.rect(x + an + 3, y - 3, x + an + 4, y + al + 4, '#b9b7ac')
        l.rect(x, y, x + an, y + al, '#bfdce6')
        l.rect(x, y + al * 0.55, x + an, y + al, '#d6e8e6')
        l.pon(l.rect(x, y, x + an, y + al) & (l.elip(x + an * 0.3, y + al + 2, 15, 9) | l.elip(x + an * 0.8, y + al + 3, 17, 12)), '#9dbca6')
        for k in range(2):
            d = l.X - l.Y * 0.6
            l.pon(l.rect(x, y, x + an, y + al) & (d > x + 8 + k * 24) & (d < x + 13 + k * 24), '#d4ebf0')
        l.rect(x + an / 2 - 1, y, x + an / 2 + 1, y + al, '#ece9df')
        l.rect(x, y + al * 0.4, x + an, y + al * 0.4 + 2, '#ece9df')
        l.rect(x - 7, y + al + 3, x + an + 7, y + al + 6, '#d8b98c')
        l.rect(x - 7, y + al + 5, x + an + 7, y + al + 6, '#a88a62')

    def colgante(x, y):
        l.rect(x, 0, x + 1, y - 8, '#8d8574')
        _maceta(l, x, y, '#e2ddd2', 6, 8)
        for k, (dx, largo) in enumerate([(-6, 14), (-2, 22), (3, 17), (6, 11)]):
            for j in range(0, largo, 3):
                l.elip(x + dx + (1 if j % 2 else -1), y - 6 + j, 2, 1.7, ver if (j + k) % 2 else ver_s)
        l.elip(x, y - 10, 6, 3.6, ver)
        l.elip(x - 1, y - 11, 4, 2, ver_l)

    def balda(x0, x1, y, cosas):
        for f in cosas:
            f(y)
        l.rect(x0, y, x1, y + 3, '#d8b98c')
        l.rect(x0, y, x1, y + 1, '#ecd2a8')
        l.rect(x0, y + 3, x1, y + 4, '#94a099')

    def planta(x, c, tipo):
        def f(y):
            if tipo == 0:
                for dx, al in [(-4, 9), (-2, 13), (0, 15), (2, 12), (4, 10)]:
                    l.linea(x + dx, y - 6 - al, x + dx * 0.4, y - 6, ver if dx % 4 else ver_l, 1)
                    l.linea(x + dx + 1, y - 6 - al + 2, x + dx * 0.4 + 1, y - 6, ver_s)
            else:
                for dx, dy in [(-4, 10), (4, 11), (0, 15), (-2, 13), (3, 14)]:
                    l.volumen(l.elip(x + dx, y - dy, 3.4, 2.6), ver, ver_s, ver_l)
            _maceta(l, x, y, c, 5, 7)
        return f

    def cuadro(x, y):
        l.rect(x, y, x + 22, y + 28, '#cfae80')
        l.rect(x + 2, y + 2, x + 20, y + 26, '#f0ede4')
        l.elip(x + 11, y + 11, 5, 5, '#d8a48c')
        l.poli([(x + 4, y + 23), (x + 9, y + 15), (x + 14, y + 20), (x + 18, y + 17), (x + 18, y + 23)], '#8aa394')
    ventana(CX - 27, 54, 40)
    planta(CX - 17, '#e8e2d6', 1)(48)
    planta(CX + 17, '#c98f70', 0)(48)
    colgante(CX - 48, 24)
    balda(CX + 40, CX + 74, 40, [planta(CX + 49, '#c98f70', 1), planta(CX + 64, '#e8e2d6', 0)])
    cuadro(CX - 76, 22)
    ventana(18, 46, 40)
    colgante(74, 20)
    cuadro(256, 16)
    balda(284, 316, 40, [planta(300, '#c98f70', 1)])
    # La monstera del rincón.
    for x in (CX + 66, 236 + 60):
        for dx, dy, rx in [(-10, 26, 7), (8, 30, 8), (-3, 38, 7), (12, 18, 6), (-12, 15, 6)]:
            l.linea(x + dx, SUELO - dy, x, SUELO - 8, ver_s)
            m = l.elip(x + dx, SUELO - dy, rx, rx * 0.7)
            l.volumen(m, ver, ver_s, ver_l)
            l.linea(x + dx - rx + 2, SUELO - dy, x + dx + rx - 2, SUELO - dy, ver_s)
        _maceta(l, x, SUELO + 2, '#e8e2d6', 8, 13)
    tablas(l, ['#c9b08c', '#cdb592', '#c4aa86'], '#ab9270', '#dcc6a6', semilla=9)
    zocalo(l, '#e6e5dc', '#f4f2ea', '#a9a797', 5)
    return l


def gamer():
    l = Lienzo(W, H)
    l.rect(0, 0, W, SUELO, '#34304a')
    for x in range(0, W, 16):
        l.rect(x, 0, x + 1, SUELO, '#302c45')

    def luz(cx, cy, rx, ry, c, k):
        """Un resplandor en tres escalones, sin difuminar."""
        for paso in (1.0, 0.72, 0.46):
            m = l.elip(cx, cy, rx * paso, ry * paso) & (l.Y < SUELO)
            col = np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)])
            l.a[m, :3] = (l.a[m, :3] * (1 - k) + col * k).astype(np.uint8)
    luz(CX, 56, 82, 40, '#f0a05a', 0.13)
    luz(34, 54, 54, 38, '#f0a05a', 0.13)
    luz(286, 54, 54, 38, '#f0a05a', 0.13)

    def pantalla(x, y, an, al):
        l.rect(x - 2, y - 2, x + an + 2, y + al + 2, '#1f1c2c')
        l.rect(x, y, x + an, y + al, '#3a5a8c')
        l.rect(x, y + al * 0.62, x + an, y + al, '#4f8a5c')
        l.rect(x, y + al * 0.62, x + an, y + al * 0.62 + 1, '#7ab27c')
        for a, b in [(0.2, 0.25), (0.68, 0.18)]:
            l.rect(x + an * a, y + al * b, x + an * a + 9, y + al * b + 2, '#b8cce0')
            l.rect(x + an * a + 2, y + al * b - 1, x + an * a + 7, y + al * b, '#b8cce0')
        for k in (0, 1, 3):
            l.rect(x + an * 0.42 + k * 5, y + al * 0.36, x + an * 0.42 + k * 5 + 4, y + al * 0.36 + 4, '#c89a4c')
        l.rect(x + an * 0.26, y + al * 0.62 - 6, x + an * 0.26 + 4, y + al * 0.62, '#d8685a')
        l.rect(x + an * 0.8, y + al * 0.62 - 8, x + an * 0.8 + 5, y + al * 0.62, '#5a9c64')

    def tira(x0, x1, y):
        l.rect(x0 + 2, y, x1 - 2, y + 1, '#ffd694')
        l.rect(x0 + 3, y + 1, x1 - 3, y + 2, '#d8965c')

    def estanteria(x0, x1, ys, semilla):
        r = np.random.RandomState(semilla)
        for y in ys:
            x = x0 + 4
            while x < x1 - 12:
                q = r.randint(5)
                if q < 2:
                    for i in range(r.randint(3, 6)):
                        al = 10 + r.randint(0, 4)
                        c = ['#8c5a6c', '#5a7a9c', '#9c8a5a', '#5c8c74', '#74629c'][r.randint(5)]
                        if x < x1 - 6:
                            l.rect(x, y - al, x + 3, y, c)
                            l.rect(x, y - al, x + 1, y, mezcla(c, '#ffffff', 0.2))
                            l.rect(x, y - al + 2, x + 3, y - al + 3, '#d8c8a0')
                        x += 3
                    x += 3
                elif q == 2:  # una copa
                    l.rect(x + 1, y - 11, x + 8, y - 6, '#c89a4c')
                    l.rect(x + 3, y - 6, x + 6, y - 2, '#a87a3a')
                    l.rect(x + 1, y - 2, x + 8, y, '#7a5a34')
                    l.rect(x + 2, y - 10, x + 3, y - 7, '#f0cc80')
                    x += 13
                elif q == 3:  # la consola y su mando
                    l.rect(x, y - 6, x + 14, y, '#8c8a9c')
                    l.rect(x, y - 6, x + 14, y - 5, '#aeacbc')
                    l.rect(x + 2, y - 3, x + 7, y - 2, '#4c4a5c')
                    l.punto(x + 11, y - 3, '#e07a6a')
                    x += 18
                else:  # un fantasmita
                    c = ['#d87a84', '#7ab0d0', '#d8a45c'][r.randint(3)]
                    l.pon(l.caja(x, y - 9, x + 9, y, 4) | l.rect(x, y - 5, x + 9, y - 1), c)
                    for k in (0, 3, 6):
                        l.rect(x + k + 1, y - 1, x + k + 2, y, '#34304a')
                    for k in (2, 6):
                        l.rect(x + k, y - 6, x + k + 2, y - 4, '#f4f0f0')
                    x += 13
            l.rect(x0, y, x1, y + 3, '#7a5a48')
            l.rect(x0, y, x1, y + 1, '#9c7860')
            tira(x0, x1, y + 3)
    pantalla(CX - 24, 10, 48, 28)
    estanteria(CX - 46, CX + 46, (58,), 3)
    estanteria(CX - 78, CX - 34, (30,), 8)
    estanteria(CX + 34, CX + 78, (30,), 11)
    estanteria(10, 68, (32, 58), 5)
    estanteria(252, 310, (32, 58), 14)
    # Paneles hexagonales encendidos, bajos y tibios.
    for x, y, c in [(CX - 58, 50, '#b8764c'), (CX + 58, 50, '#b8764c'), (CX - 66, 64, '#7a5a78'), (CX + 66, 64, '#7a5a78'), (CX - 50, 64, '#94645c'), (CX + 50, 64, '#94645c')]:
        m = l.poli([(x - 7, y), (x - 3.5, y - 6), (x + 3.5, y - 6), (x + 7, y), (x + 3.5, y + 6), (x - 3.5, y + 6)])
        l.volumen(m, c, mezcla(c, '#34304a', 0.35), mezcla(c, '#ffe0b0', 0.4))
    tablas(l, ['#4c3c42', '#514046', '#47383e'], '#362a30', '#60505a', semilla=12)
    m = l.elip(CX, 100, 96, 26) & (l.Y > SUELO)
    l.a[m, :3] = np.minimum(255, l.a[m, :3] * [1.14, 1.08, 1.0]).astype(np.uint8)
    zocalo(l, '#443e5e', '#5a5278', '#221e30')
    return l


# ---------------------------------------------------------------- alfombras

def alfombra_periodico():
    l = Lienzo(AW, AH)
    r = np.random.RandomState(5)

    def hoja(pts, papel, foto):
        (x0, y0), (x1, y1), (x2, y2), (x3, y3) = pts
        t = Lienzo(AW, AH)
        t.volumen(t.poli(pts), papel, '#b3ab9b', '#fbf7ec', (0, 1), (0, 1))
        m = t.a[..., 3] > 0

        def p(u, v):
            a, b = (x0 + (x1 - x0) * u, y0 + (y1 - y0) * u), (x3 + (x2 - x3) * u, y3 + (y2 - y3) * u)
            return a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v
        for u0, u1 in ((0.07, 0.46), (0.54, 0.93)):
            t.linea(*p(u0, 0.14), *p(u1, 0.14), '#3c3a40', 2)
            for v in (0.36, 0.5, 0.64, 0.78):
                t.linea(*p(u0, v), *p(u1 - r.rand() * 0.1, v), '#9a948a')
        t.linea(*p(0.5, 0.03), *p(0.5, 0.97), '#c4bcac')
        a, b = p(foto, 0.34), p(foto + 0.17, 0.72)
        t.rect(a[0], a[1], b[0], b[1], '#77787c')
        t.elip((a[0] + b[0]) / 2, b[1] - 1, 4, 2.4, '#4c4c54')
        t.borra(~m)
        t.contorno()
        l.pega(t)
    hoja([(9, 8), (50, 3), (56, 19), (12, 25)], '#e2dccb', 0.1)
    hoja([(54, 3), (94, 6), (100, 22), (55, 18)], '#d9d3c2', 0.7)
    hoja([(30, 12), (76, 11), (84, 29), (25, 30)], '#ece7d8', 0.58)
    return [l]


def alfombra_esterilla():
    l = Lienzo(AW, AH)
    m = l.poli([(15, 4), (89, 4), (99, 27), (5, 27)])
    X, Y = l.X.astype(int), l.Y.astype(int)
    l.pon(m, '#d8b968')
    l.pon(m & (Y % 2 == 1), '#c8a656')
    l.pon(m & ((X + (Y // 2) * 5) % 13 == 0), '#ecd394')
    l.pon(m & ((X * 3 + Y * 7) % 29 == 0), '#a98744')
    # Los cordeles que la cosen.
    for k in (0.16, 0.38, 0.62, 0.84):
        l.linea(15 + 74 * k, 4, 5 + 94 * k, 26, '#96753c')
    # El remate de tela.
    for a, b in (((15, 4, 19, 4), (5, 27, 10, 27)), ((85, 4, 89, 4), (94, 27, 99, 27))):
        l.volumen(l.poli([(a[0], 4), (a[2], 4), (b[2], 27), (b[0], 27)]), '#b8655a', '#8c4642', '#d8877a', (1, 0))
    l.contorno()
    # Una esquina levantada y pajitas sueltas.
    l.puntos([(3, 25), (2, 23), (101, 24), (102, 22), (30, 29), (71, 29)], '#c8a656')
    return [l]


def alfombra_redonda():
    l = Lienzo(AW, AH)
    # El borde, de ondas.
    borde = np.zeros((AH, AW), bool)
    for a in np.linspace(0, 2 * np.pi, 34, endpoint=False):
        borde |= l.elip(AW / 2 + 44 * np.cos(a), AH / 2 + 12.4 * np.sin(a), 4.6, 2.2)
    l.volumen(borde, '#f3e3c0', '#cbb68e', '#fff6de', (0, 1))
    anillos = ['#c9665a', '#f3e3c0', '#e0a660', '#f3e3c0', '#6f9c8c', '#f3e3c0', '#c9665a']
    for i, c in enumerate(anillos):
        k = 5 + i * 6
        m = _oval(l, k)
        l.pon(m, c)
        l.pon(m & ~corre(m, 0, 1), mezcla(c, '#5a3a34', 0.22))
        ang = np.arctan2((l.Y - AH / 2) * 3.4, l.X - AW / 2)
        n = max(8, 40 - i * 5)
        l.pon(m & ~_oval(l, k + 6) & (np.floor((ang + np.pi) / (2 * np.pi) * n) % 2 == 0), mezcla(c, '#5a3a34', 0.12))
    l.contorno()
    return [l]


def alfombra_cuadros():
    l = Lienzo(AW, AH)
    m = l.poli([(15, 4), (89, 4), (99, 27), (5, 27)])
    l.pon(m, '#a8433f')
    v = (l.Y - 4) / 23
    u = (l.X - (15 - 10 * v)) / (74 + 20 * v)
    cu, cv = (u * 5) % 1, (v * 2) % 1
    l.pon(m & (cu < 0.5), '#7c2f38')
    l.pon(m & (cv < 0.5), '#8f3a3a')
    l.pon(m & (cu < 0.5) & (cv < 0.5), '#5a2432')
    l.pon(m & (np.abs(cu - 0.75) < 0.035), '#efc27a')
    l.pon(m & (np.abs(cv - 0.75) < 0.05), '#efc27a')
    l.pon(m & (np.abs(cu - 0.25) < 0.035), '#6f9c8c')
    l.pon(m & l.rect(0, 4, AW, 5), '#d0786c')
    for x in range(6, 99, 3):
        l.rect(x, 27, x + 1, 30, '#efd9a8')
    l.contorno()
    return [l]


# -------------------------------------------------------------------- camas

def cama_manta():
    d = _cama()
    # Doblada en tres, con los dobleces a la vista.
    for i, (y, c) in enumerate([(81, '#5f7f9c'), (77, '#6f90ac'), (69, '#7a9cb8')]):
        m = d.caja(9 + i, y, 75 - i, y + (7 if i < 2 else 12), 3)
        d.volumen(m, c, mezcla(c, '#2a3448', 0.35), mezcla(c, '#ffffff', 0.3), (0, 2))
    m = d.caja(11, 69, 73, 81, 3)
    for x in range(17, 72, 12):
        d.pon(m & d.rect(x, 70, x + 3, 79), '#e8dcc0')
        d.pon(m & d.rect(x + 5, 70, x + 6, 79), '#c8706a')
    d.pon(m & d.rect(0, 74, 84, 75), '#e8dcc0')
    # El pico que no quedó bien doblado, y un zurcido.
    d.volumen(d.poli([(60, 72), (76, 74), (73, 86), (62, 81)]), '#7a9cb8', '#54708c', '#a4c0d6')
    d.linea(63, 75, 72, 77, '#e8dcc0')
    d.dibujo(24, 76, ['x.x', '.x.', 'x.x'], {'x': '#3c5068'})
    for x in range(12, 60, 3):
        d.punto(x, 87, '#e8dcc0')
    d.contorno()
    return [d], None


def cama_saco():
    d, f = _cama(), _cama()
    ext, ext_s, ext_l = '#4f8f5a', '#33663f', '#7fbf82'
    m = d.caja(6, 66, 80, 87, 9)
    d.volumen(m, ext, ext_s, ext_l, (0, 3))
    d.volumen(d.caja(10, 68, 76, 83, 7), '#e8a860', '#c07f42', None, (0, 1))
    for x in range(16, 76, 10):
        d.linea(x, 69, x - 3, 82, '#d49450')
    # La almohadilla de la capucha.
    d.volumen(d.caja(10, 65, 28, 80, 5), '#f3e3c0', '#c8b48c', '#fffaea')
    d.contorno()
    # La solapa abierta, por delante, con su cremallera.
    s = f.poli([(26, 82), (40, 80), (78, 80), (79, 84), (75, 87), (12, 87), (8, 84)]) & corre(m, 0, 0)
    f.volumen(s, ext, ext_s, ext_l, (0, 2))
    for x in range(20, 78, 11):
        f.pon(s & f.rect(x, 82, x + 1, 87), ext_s)
    for x in range(28, 78, 2):
        f.punto(x, 81, '#e4eaf0' if x % 4 else '#8d95a2')
    b = f.a[..., 3] > 0
    f.pon(b & ~corre(b, 0, 1) & (f.X < 40), ext_l)
    f.contorno()
    f.borra((f.Y > 88) | ~(corre(m, 1, 0) | corre(m, -1, 0) | corre(m, 0, 1) | corre(m, 0, -1) | m))
    return [d], [f]


def cama_puff():
    d, f = _cama(), _cama()
    c, s, h = '#7d6ac0', '#54458c', '#a898e0'
    m = d.elip(42, 75, 39, 12.4) | d.caja(8, 50, 76, 80, 12)
    d.volumen(m, c, s, h, (0, 4), (0, 2))
    # Los gajos, y el hueco donde se hunde.
    for x0, x1 in ((20, 12), (33, 29), (51, 55), (64, 72)):
        d.linea(x0, 51, x1, 70, s)
    hueco = d.elip(42, 75, 29, 7)
    d.pon(hueco, '#665499')
    d.pon(hueco & corre(hueco, 0, 2), '#8f7ed0')
    d.volumen(d.elip(42, 51, 4, 1.8), h, c)
    d.contorno()
    b = m & (f.Y > 81 - 0.0036 * (f.X - 42) ** 2) & ~d.elip(42, 75, 29, 7)
    f.volumen(b, c, s, None, (0, 3))
    f.pon(b & ~corre(b, 0, 1), h)
    for x0, x1 in ((22, 25), (42, 42), (62, 59)):
        f.linea(x0, 83, x1, 86, s)
    f.dibujo(67, 81, ['xxxx', 'xoox', 'xxxx'], {'x': '#f3e3c0', 'o': '#c9665a'})
    return [d], [f]


def cama_sofa():
    d, f = _cama(), _cama()
    c, s, h = '#4f8c94', '#336168', '#7fb8bc'
    d.volumen(d.caja(8, 47, 76, 80, 6), c, s, h, (0, 2), (0, 2))
    d.rect(41, 50, 42, 76, s)
    for x in (25, 58):
        d.puntos([(x, 58), (x + 1, 58)], s)
    asiento = d.rect(10, 74, 74, 84)
    d.volumen(asiento, mezcla(c, h, 0.45), c, h, (0, 2))
    d.rect(41, 75, 42, 84, c)
    # Los cojines.
    d.volumen(d.poli([(14, 60), (28, 57), (31, 73), (16, 75)]), '#efb45c', '#c08436', '#ffd894', (1, 1))
    d.volumen(d.poli([(56, 57), (70, 60), (68, 75), (54, 73)]), '#d9707e', '#a3485c', '#f09aa2', (1, 1))
    for x, y in ((22, 65), (62, 65)):
        d.dibujo(x - 1, y - 1, ['.x.', 'xxx', '.x.'], {'x': '#fff3dc'})
    d.contorno()
    f.volumen(f.rect(10, 82, 74, 86), c, s, h, (0, 2), (0, 1))
    for x0, x1 in ((1, 13), (71, 83)):
        f.volumen(f.caja(x0, 62, x1, 86, 5), c, s, h, (1, 1), (1, 2))
        f.volumen(f.elip((x0 + x1) / 2, 67, 4, 3.6), h, c)
        f.rect(x0 + 3, 86, x0 + 6, 88, MAD_S)
        f.rect(x1 - 6, 86, x1 - 3, 88, MAD_S)
    f.contorno()
    return [d], [f]


# ------------------------------------------------------------------ cuencos

def cuenco_taper():
    l = Lienzo(CW, CH)
    l.volumen(l.caja(2, 17, 38, 28, 4), '#8fc4d8', '#5b93ac', '#cdeaf4', (0, 3))
    l.caja(5, 18.5, 35, 25, 3, '#6fa9c0')
    l.caja(6, 20, 34, 25, 3, '#a9d8e6')
    _pienso(l, 20, 20.5, 10, 4)
    # La pestaña para abrirlo, y una raya de tanto usarlo.
    l.volumen(l.rect(16, 27, 24, 29), '#cdeaf4', '#8fc4d8')
    l.linea(29, 21, 32, 23, '#d8f2f8')
    l.contorno()
    return [l]


def cuenco_platito():
    l = Lienzo(CW, CH)
    m = l.elip(20, 22.5, 18, 6.4)
    l.volumen(m, '#ece6da', '#b3ab9e', '#ffffff', (0, 2))
    l.pon(m & ~l.elip(20, 22, 15.6, 5) & (l.X.astype(int) // 3 % 2 == 0), '#6f8fc0')
    l.elip(20, 22, 13, 3.9, '#d3ccbf')
    l.elip(20, 22.5, 12.4, 3.4, '#f4efe4')
    _pienso(l, 19, 20.5, 8.5, 3.6)
    # El desconchón y la grieta.
    l.borra(l.poli([(29, 14), (36, 14), (37, 20), (33, 20.6), (31.6, 18.4)]))
    l.contorno()
    l.puntos([(31, 19), (32, 20), (33, 21), (34, 21)], '#c49a7c')
    for a, b in (((31, 20), (28, 22)), ((28, 22), (29, 24)), ((29, 24), (26, 26))):
        l.linea(*a, *b, '#8d8478')
    return [l]


def cuenco_mantelito():
    l = Lienzo(CW, CH)
    m = l.poli([(5, 17), (35, 17), (39, 28), (1, 28)])
    l.pon(m, '#f3e8d2')
    X, Y = l.X.astype(int), l.Y.astype(int)
    l.pon(m & (X % 6 < 3), '#e8a09a')
    l.pon(m & (Y % 4 < 2), '#e8a09a')
    l.pon(m & (X % 6 < 3) & (Y % 4 < 2), '#cf6a68')
    l.pon(m & ~corre(m, 0, -1), '#b8504e')
    # El cuenco y su vasito de agua.
    l.volumen(l.poli([(6, 16), (25, 16), (22, 26), (9, 26)]), '#e0b45c', '#b0823a', '#f6d890', (2, 1))
    l.elip(15.5, 16, 9.5, 2.8, '#f6d890')
    l.elip(15.5, 16.2, 8, 2, '#7a4a2b')
    _pienso(l, 15.5, 14.6, 7, 3)
    l.dibujo(12, 20, ['x...x.', '.xxxxx', 'x...x.'], {'x': '#fff3dc'})
    l.volumen(l.poli([(27, 18), (37, 18), (35, 25), (29, 25)]), '#7fb8bc', '#528a90', '#b4dcdc', (2, 1))
    l.elip(32, 18, 5, 1.8, '#b4dcdc')
    l.elip(32, 18.2, 4, 1.2, '#4f8fc4')
    l.punto(30, 18, '#cdeaf4')
    l.contorno()
    return [l]


def cuenco_elevado():
    l = Lienzo(CW, CH)
    # Las patas de madera, en tijera.
    for x0, x1 in ((7, 3), (33, 37)):
        l.volumen(l.poli([(x0 - 2, 14), (x0 + 2, 14), (x1 + 2, 29), (x1 - 2, 29)]), MAD, MAD_S, MAD_L, (1, 0))
    l.volumen(l.rect(5, 22, 35, 25), MAD, MAD_S, MAD_L, (0, 1), (0, 1))
    l.volumen(l.poli([(6, 11), (34, 11), (29, 21), (11, 21)]), ACERO, ACERO_S, ACERO_L, (3, 1))
    l.pon(l.poli([(12, 12), (15, 12), (16, 20), (14, 20)]), ACERO_L)
    l.volumen(l.elip(20, 11, 16, 3.6), ACERO_L, ACERO, None, (0, 1))
    l.elip(20, 11.2, 13.4, 2.4, ACERO_S)
    _pienso(l, 20, 9, 11, 4)
    l.contorno()
    return [l]


# ------------------------------------------------------------------ adornos

def adorno_reloj():
    """De pared: el péndulo va y viene, y el pajarito mira."""
    todos = []
    for n in range(2):
        l = Lienzo(28, 54)
        # El péndulo, por detrás de la caja.
        x = 9 if n == 0 else 19
        l.linea(14, 28, x, 44, '#c49a3f')
        l.volumen(l.elip(x, 46, 4, 4), '#d9a93f', '#93641f', '#f8e08c')
        l.volumen(l.poli([(14, 1), (27, 12), (25, 15), (3, 15), (1, 12)]), '#8a5638', '#5e3826', '#b07a54')
        l.volumen(l.caja(4, 13, 24, 34, 2), MAD, MAD_S, MAD_L)
        l.elip(14, 23, 8.4, 8.4, '#5e3826')
        l.elip(14, 23, 7.2, 7.2, '#f6eed8')
        for dx, dy in ((0, -6), (5.6, 0), (0, 5.6), (-6, 0)):
            l.punto(14 + dx, 23 + dy, '#5e3826')
        l.linea(14, 23, 14, 18, '#281a24')
        l.linea(14, 23, 17, 25, '#281a24')
        l.punto(14, 23, '#c0493f')
        l.dibujo(12, 7, ['.xx.', 'xoxx', 'xxxx'], {'x': '#c0493f', 'o': '#fff3dc'} if n else {'x': '#a83c36', 'o': '#fff3dc'})
        l.contorno()
        todos.append(l)
    return todos


def adorno_vela():
    """En un platito, sobre un cajón de fruta puesto del revés."""
    todos = []
    for n in range(2):
        l = Lienzo(32, 50)
        l.volumen(l.rect(3, 31, 29, 49), MAD, MAD_S, MAD_L, (0, 1))
        for y in (36, 42):
            l.rect(3, y, 29, y + 1, MAD_S)
        for x in (3, 25):
            l.volumen(l.rect(x, 31, x + 4, 49), MAD_L, MAD, None)
        l.volumen(l.elip(16, 30, 10, 2.8), '#ece6da', '#a9a194', '#ffffff')
        l.volumen(l.rect(12, 17, 20, 30), '#f6eed8', '#cfc3a4', '#ffffff', (2, 0))
        l.puntos([(12, 21), (12, 22), (12, 23), (19, 20), (19, 21)], '#fffaf0')
        l.rect(11, 26, 12, 30, '#f6eed8')
        l.rect(16, 14, 17, 18, '#4a3c44')
        d = 0 if n == 0 else 1
        l.contorno()
        l.poli([(12, 13), (13.5, 8), (16 + d * 2, 2 + d), (19.5, 8), (20, 13), (18, 16), (14, 16)], '#f0913c')
        l.poli([(13.4, 13), (15, 9), (16.4 + d, 6 + d), (18.6, 10), (18.4, 13.4), (17, 15), (15, 15)], '#ffd65c')
        l.elip(16.2, 12.6, 1.6, 2.2, '#fffbe0')
        # El halo, a puntitos, que respira.
        for x, y in ([(7, 9), (26, 10), (16, 0)] if n == 0 else [(5, 7), (28, 8), (9, 2), (24, 3)]):
            l.punto(x, y, '#ffe39a')
        todos.append(l)
    return todos


def adorno_radio():
    todos = []
    for n in range(2):
        l = Lienzo(46, 60)
        # La mesita.
        for x in (8, 35):
            l.volumen(l.poli([(x, 44), (x + 4, 44), (x + (3 if x > 20 else 1), 59), (x + (1 if x > 20 else -1) + 1, 59)]), MAD_S, None)
        l.volumen(l.rect(4, 41, 42, 45), MAD, MAD_S, MAD_L, (0, 1))
        # La radio.
        l.linea(33, 19, 40, 8, ACERO)
        l.volumen(l.caja(6, 19, 40, 41, 5), '#d8705a', '#a3463c', '#f4a08a')
        l.volumen(l.caja(9, 23, 24, 38, 3), '#f3e3c0', '#c8b48c')
        for x in range(11, 23, 3):
            for y in range(25, 37, 3):
                l.rect(x, y, x + 2, y + 2, '#8a6a54')
        l.rect(26, 23, 38, 29, '#fff3c4')
        l.rect(26, 23, 38, 24, '#c8a858')
        for x in range(27, 38, 2):
            l.punto(x, 26, '#8a6a54')
        l.rect(30 + n * 2, 24, 31 + n * 2, 29, '#c0493f')
        for x in (29, 35):
            l.volumen(l.elip(x, 34, 2.6, 2.6), '#f3e3c0', '#a89468')
        l.contorno()
        l.volumen(l.elip(40.5, 7.5, 1.6, 1.6), ACERO_L, ACERO)
        # Las notitas suben y bajan.
        nota = ['..xx', '..x.', '..x.', 'xxx.', 'xxx.']
        doble = ['.xxxxx', '.x...x', '.x...x', 'xx..xx', 'xx..xx']
        l.dibujo(10, 9 if n == 0 else 6, nota, {'x': '#8fd0f0'})
        l.dibujo(20, 5 if n == 0 else 9, doble, {'x': '#ffd65c'})
        if n:
            l.dibujo(32, 1, nota, {'x': '#f4a6b8'})
        todos.append(l)
    return todos


def adorno_cactus():
    todos = []
    ver, ver_s, ver_l = '#5fa86a', '#3a7048', '#93d094'
    for n in range(2):
        l = Lienzo(40, 58)
        l.volumen(l.caja(5, 24, 12, 35, 3.4) | l.rect(7, 31, 17, 36), ver, ver_s, ver_l)
        l.volumen(l.caja(27, 19, 34, 31, 3.4) | l.rect(23, 27, 32, 32), ver, ver_s, ver_l)
        l.volumen(l.caja(13, 10, 26, 44, 6), ver, ver_s, ver_l, (2, 1))
        for x in (16, 19, 22):
            for y in range(15 + (x % 2) * 2, 41, 5):
                l.rect(x, y, x + 1, y + 2, '#eaf4d0')
        for x, y in ((8, 28), (30, 23), (30, 27)):
            l.punto(x, y, '#eaf4d0')
        l.dibujo(16, 6, ['..x.x..', '.xxxxx.', 'xxoooxx', '.xxxxx.'], {'x': '#f08aa8', 'o': '#ffd65c'})
        l.volumen(l.poli([(9, 42), (30, 42), (27, 57), (12, 57)]), '#c9764c', '#94502f', '#e8a078', (2, 0))
        l.volumen(l.rect(8, 40, 31, 45), '#d88a5e', '#a85c38', '#f0b490', (0, 1))
        l.dibujo(14, 48, ['x...x...x..', '.x.x.x.x.x.', '..x...x...x'], {'x': '#f3e3c0'})
        l.contorno()
        # La mariposita: abre y cierra las alas.
        if n == 0:
            t = ['oxo...oxo', 'xxxo.oxxx', '.xxxkxxx.', '..xxkxx..', '.oxxkxxo.', '..x.k.x..']
            l.dibujo(27, 5, t, {'x': '#7fc4f4', 'o': '#3f7fc8', 'k': '#281a24'})
        else:
            t = ['ox.xo', 'xxkxx', '.xkx.', '.xkx.', 'oxkxo', '..k..']
            l.dibujo(29, 3, t, {'x': '#7fc4f4', 'o': '#3f7fc8', 'k': '#281a24'})
        todos.append(l)
    return todos


FONDOS = {'fondo_trastero': trastero, 'fondo_posteres': posteres, 'fondo_nordico': nordico, 'fondo_gamer': gamer}
ALFOMBRAS = [alfombra_periodico, alfombra_esterilla, alfombra_redonda, alfombra_cuadros]
CAMAS = [cama_manta, cama_saco, cama_puff, cama_sofa]
CUENCOS = [cuenco_taper, cuenco_platito, cuenco_mantelito, cuenco_elevado]
ADORNOS = [adorno_reloj, adorno_vela, adorno_radio, adorno_cactus]
