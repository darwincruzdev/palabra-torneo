"""Alfombras, camas, comederos y adornos, en la rejilla de las mascotas.

Cada función devuelve los fotogramas de la pieza (uno, si no se mueve). Las
camas devuelven además lo que va **por delante** del bicho cuando está dentro:
el borde de la caja, la mantita. Todas miden lo mismo y se apoyan abajo.
"""
import numpy as np
from lienzo import CONTORNO, Lienzo, corre, mezcla

CUADROS = 12

ORO, ORO_L, ORO_S = '#d9a93f', '#f8e08c', '#93641f'
MAD, MAD_L, MAD_S = '#a8734a', '#cc986a', '#74492f'
CAR, CAR_L, CAR_S = '#bd9262', '#d8b184', '#8f6843'

# ------------------------------------------------------------------ alfombras
AW, AH = 104, 32


def _oval(l, k=0):
    return l.elip(AW / 2, AH / 2, AW / 2 - 1 - k, AH / 2 - 1 - k * 0.42)


def alfombra_carton():
    l = Lienzo(AW, AH)
    m = l.volumen(l.poli([(17, 5), (86, 3), (99, 26), (6, 29)]), CAR, CAR_S, CAR_L, (0, 1), (0, 1))
    for y in range(7, 28, 3):
        l.pon(m & l.rect(0, y, AW, y + 1) & (l.a[..., 0] == 0xbd), '#b2875a')
    # Los dobleces de cuando era una caja, y las solapas.
    l.linea(38, 4, 31, 28, CAR_S)
    l.linea(68, 4, 74, 27, CAR_S)
    l.linea(39, 4, 32, 28, CAR_L)
    l.linea(12, 16, 93, 15, CAR_S)
    l.rect(46, 3, 57, 29, '#d3c49c')
    l.rect(46, 3, 47, 29, '#e8dcb8')
    l.pon(l.rect(0, 0, AW, AH) & ~m, '#000000')
    l.borra(~m)
    l.dibujo(80, 18, ['..x...x..', '.xxx.xxx.', '..x...x..', '..x...x..', 'xxxxxxxxx'], {'x': '#7a4a44'})
    l.contorno()
    return [l]


def alfombra_felpudo():
    l = Lienzo(AW, AH)
    r = np.random.RandomState(2)
    m = l.caja(13, 5, 91, 28, 2, '#8c7350')
    ys, xs = np.where(m)
    for y, x in zip(ys, xs):
        k = r.rand()
        if k < 0.3:
            l.punto(x, y, '#7a6344')
        elif k > 0.82:
            l.punto(x, y, '#a08760')
    borde = m & ~corre(m, 2, 2) | m & ~corre(m, -2, -2)
    l.pon(borde, '#5f4c37')
    letras = {'H': ['x.x', 'x.x', 'xxx', 'x.x', 'x.x'], 'O': ['xxx', 'x.x', 'x.x', 'x.x', 'xxx'],
              'L': ['x..', 'x..', 'x..', 'x..', 'xxx'], 'A': ['.x.', 'x.x', 'xxx', 'x.x', 'x.x']}
    for i, k in enumerate('HOLA'):
        for j, fila in enumerate(letras[k]):
            for q, v in enumerate(fila):
                if v == 'x':
                    l.rect(30 + i * 12 + q * 3, 9 + j * 3, 33 + i * 12 + q * 3, 12 + j * 3, '#463729')
    # Deshilachado por dos esquinas.
    l.borra(l.poli([(84, 28), (91, 28), (91, 21)]))
    l.borra(l.poli([(13, 5), (18, 5), (13, 9)]))
    for x in range(15, 90, 5):
        if r.rand() < 0.7:
            l.punto(x, 28, '#8c7350')
    l.contorno()
    return [l]


def alfombra_rayas():
    l = Lienzo(AW, AH)
    m = l.poli([(16, 4), (88, 4), (99, 28), (5, 28)])
    colores = ['#d9694c', '#f0b45a', '#f3e3c0', '#5f9c94', '#f3e3c0', '#f0b45a']
    for i in range(24):
        x0, x1 = 5 + i * 4, 9 + i * 4
        def arriba(x):
            return 16 + (x - 5) * 72 / 94
        l.poli([(arriba(x0), 4), (arriba(x1), 4), (x1, 28), (x0, 28)], colores[i % 6])
    l.borra(~m)
    l.pon(m & l.rect(0, 26, AW, 28), '#8d4338')
    l.pon(m & l.rect(0, 4, AW, 5), '#fff3d6')
    for x in range(6, 99, 3):
        l.rect(x, 28, x + 1, 31, '#f3e3c0')
    l.contorno()
    return [l]


def alfombra_nube():
    l = Lienzo(AW, AH)
    m = l.elip(52, 17, 42, 11)
    for i in range(16):
        a = i * np.pi / 8
        m = m | l.elip(52 + 39 * np.cos(a), 16.5 + 9.5 * np.sin(a), 9, 5)
    l.volumen(m, '#eef3fb', '#b9c7e2', '#ffffff', (0, 3), (0, 1))
    for x, y, an in [(28, 12, 9), (56, 9, 12), (76, 17, 9), (38, 21, 11), (62, 23, 8)]:
        l.rect(x, y, x + an, y + 1, '#d5dff0')
        l.rect(x + 2, y + 1, x + an - 3, y + 2, '#c6d3ea')
        l.rect(x - 1, y - 1, x + 3, y, '#ffffff')
    l.contorno('#7282a8')
    return [l]


def _persa(l, base, sombra, borde, luz, detalle):
    m = l.poli([(15, 3), (89, 3), (100, 28), (4, 28)])
    l.pon(m, base)
    d1 = l.poli([(17, 5), (87, 5), (96, 26), (8, 26)])
    d2 = l.poli([(23, 8), (81, 8), (87, 23), (17, 23)])
    l.pon(m & ~d1, borde)
    l.pon(d1 & ~d2, sombra)
    l.pon(d1 & ~l.poli([(18, 6), (86, 6), (94, 25), (10, 25)]), luz)
    return m, d1, d2


def alfombra_persa():
    l = Lienzo(AW, AH)
    _persa(l, '#b02f3a', '#6b1f30', '#d8a45a', '#e8c98a', None)
    # Medallón y esquinas.
    l.elip(52, 15.5, 17, 6.5, '#e8c98a')
    l.elip(52, 15.5, 15, 5.5, '#23385e')
    l.elip(52, 15.5, 9, 3.5, '#b02f3a')
    l.elip(52, 15.5, 4, 1.8, '#e8c98a')
    for s in (-1, 1):
        l.poli([(52 + s * 17, 15.5), (52 + s * 23, 13.5), (52 + s * 27, 15.5), (52 + s * 23, 17.5)], '#e8c98a')
        for y, dx in [(9, 26), (22, 31)]:
            l.dibujo(52 + s * dx - 2, y - 1, ['.x.x.', 'xxoxx', '.x.x.'], {'x': '#e8c98a', 'o': '#23385e'})
    for x in range(20, 86, 6):
        l.punto(x, 7, '#e8c98a')
        l.punto(x - 1, 24, '#e8c98a')
        l.punto(x + 1, 24, '#3f6a9c')
    for y in range(4, 28, 2):
        k = (y - 3) / 25
        x0, x1 = int(15 - 11 * k), int(89 + 11 * k)
        l.rect(x0 - 3, y, x0, y + 1, '#f3e3c0')
        l.rect(x1, y, x1 + 3, y + 1, '#f3e3c0')
    l.contorno()
    return [l]


def alfombra_real():
    l = Lienzo(AW, AH)
    m, d1, d2 = _persa(l, '#4a2a78', '#39205f', ORO, ORO_L, None)
    l.pon(m & ~corre(m, 0, -1), ORO_S)
    for j, y in enumerate((11, 16, 21)):
        for x in range(28 + (j % 2) * 6, 80, 12):
            if abs(x - 52) > 12:
                l.dibujo(x - 1, y - 1, ['.x.', 'xxx', '.x.'], {'x': '#7a55b0'})
    l.elip(52, 15.5, 11, 6, '#39205f')
    l.dibujo(46, 11, ['x....x....x', 'xx..xxx..xx', 'xxx.xxx.xxx', 'xxxxxxxxxxx', 'xrxxxbxxxrx', 'xxxxxxxxxxx', 'sssssssssss'],
             {'x': ORO, 'r': '#e0525a', 'b': '#7fd0f0', 's': ORO_S})
    l.puntos([(46, 11), (51, 11), (56, 11)], ORO_L)
    for x in range(20, 88, 8):
        l.punto(x, 6, '#e0525a')
        l.punto(x - 2, 25, '#e0525a')
        l.punto(x + 2, 25, '#7fd0f0')
    # Borlas.
    for y in range(4, 28, 3):
        k = (y - 3) / 25
        x0, x1 = int(15 - 11 * k), int(89 + 11 * k)
        l.rect(x0 - 3, y, x0, y + 2, ORO)
        l.rect(x1, y, x1 + 3, y + 2, ORO)
        l.punto(x0 - 3, y, ORO_L)
        l.punto(x1 + 2, y + 1, ORO_S)
    l.contorno()
    return [l]


# --------------------------------------------------------------------- camas
# 84 de ancho. El bicho duerme centrado y con los pies en `CAMA_PIES`,
# contando desde abajo: es la constante gemela de `disposicionCasa.ts`.
KW, KH, KX = 84, 88, 42


def _cama():
    return Lienzo(KW, KH)


def cama_caja():
    d, f = _cama(), _cama()
    # Por dentro, y las solapas abiertas de atrás.
    d.volumen(d.poli([(8, 61), (15, 53), (41, 53), (41, 61)]), CAR, None, CAR_L)
    d.volumen(d.poli([(43, 61), (43, 53), (69, 53), (76, 61)]), CAR, None, CAR_L)
    d.rect(8, 61, 76, 84, '#6f5034')
    d.rect(8, 61, 76, 63, '#543b27')
    # Una mantita vieja en el fondo.
    d.volumen(d.elip(42, 77, 31, 8), '#7d8fa6', '#5d6d84', '#a4b3c6')
    for x in range(18, 68, 9):
        d.linea(x, 71, x - 4, 82, '#93a4ba')
    d.contorno()
    # El frente, con su cinta y sus flechas.
    f.volumen(f.poli([(6, 73), (78, 73), (76, 87), (8, 87)]), CAR, CAR_S, CAR_L, (0, 2))
    for y in (77, 80):
        f.rect(9, y, 75, y + 1, '#b2875a')
    f.rect(37, 73, 47, 87, '#d3c49c')
    f.rect(37, 73, 39, 87, '#e8dcb8')
    f.dibujo(56, 77, ['..x....x..', '.xxx..xxx.', '..x....x..', '..x....x..', 'xxxxxxxxxx'], {'x': '#7a4a44'})
    f.dibujo(16, 78, ['.x.x.', 'xxxxx', '.xxx.', '..x..'], {'x': '#b8504e'})
    f.contorno()
    return [d], [f]


def cama_colchon():
    d = _cama()
    m = d.caja(5, 72, 79, 87, 4)
    d.volumen(m, '#d9d2c2', '#a59d8e', '#f0ebdd', (0, 4))
    for x in range(12, 78, 8):
        d.pon(m & d.rect(x, 73, x + 2, 83), '#8fa6c4')
    for x in (24, 42, 60):
        d.puntos([(x, 77), (x + 1, 77)], '#7d7567')
    # Remiendo y un muelle que asoma.
    d.rect(58, 78, 67, 84, '#c08a5c')
    for x in range(57, 68, 2):
        d.punto(x, 77, '#5a4334')
        d.punto(x, 84, '#5a4334')
    d.dibujo(70, 67, ['.xx.', 'x...', '.xx.', '...x', '.xx.'], {'x': '#9aa3b0'})
    d.volumen(d.caja(8, 65, 30, 75, 4), '#ece6d8', '#b8b0a0', '#ffffff')
    d.contorno()
    return [d], None


def cama_cojin():
    d, f = _cama(), _cama()
    m = d.elip(42, 76, 38, 11.5)
    d.volumen(m, '#d9707e', '#a3485c', '#f09aa2', (0, 3))
    d.volumen(d.elip(42, 74, 29, 6.5), '#c45a6b', None, None)
    d.pon(d.elip(42, 74, 29, 6.5) & ~d.elip(42, 75.5, 29, 6.5), '#92405a')
    d.volumen(d.elip(42, 75, 27, 5.5), '#f4c6b8', '#dba397', None, (0, 2))
    for x, y in [(30, 74), (42, 76), (54, 74)]:
        d.punto(x, y, '#b57d75')
    d.contorno()
    f.pon(m & (f.Y > 80 - 3.2 * ((f.X - 42) / 38) ** 2 * 1.4) & ~d.elip(42, 75, 27, 5.5), '#d9707e')
    f.pon((f.a[..., 3] > 0) & (f.Y > 84.5), '#a3485c')
    b = f.a[..., 3] > 0
    f.pon(b & ~corre(b, 0, 1), '#f09aa2')
    for x in (16, 29, 55, 68):
        f.puntos([(x, 82), (x, 83)], '#a3485c')
    return [d], [f]


def _mimbre(l, m, fase=0):
    l.pon(m, '#b9824a')
    X, Y = l.X.astype(int), l.Y.astype(int)
    l.pon(m & ((X // 4 + Y // 3 + fase) % 2 == 0), '#d3a062')
    l.pon(m & (Y % 3 == 2), '#8a5a32')
    l.pon(m & (X % 4 == 3) & ((X // 4 + Y // 3) % 2 == 0), '#9c6a3b')


def cama_cesta():
    d, f = _cama(), _cama()
    atras = d.elip(42, 69, 38, 11)
    _mimbre(d, atras)
    d.volumen(d.elip(42, 71, 34, 9), '#6b452a')
    d.volumen(d.elip(42, 76, 32, 8), '#f3ecdc', '#cfc4ae', '#ffffff')
    aro = atras & ~d.elip(42, 71, 35, 9.5)
    d.pon(aro & ~corre(atras, 0, 2), '#e8bd80')
    d.contorno()
    m = f.elip(42, 71, 39, 16) & (f.Y > 73 + 4 * np.sqrt(np.maximum(0, 1 - ((f.X - 42) / 39) ** 2)))
    _mimbre(f, m, 1)
    f.pon(m & (f.Y > 84), '#8a5a32')
    f.pon(m & ~corre(m, 0, 2), '#e8bd80')
    f.pon(m & corre(~m, 0, 3) & corre(m, 0, 2), '#8a5a32')
    # La mantita, colgando por un lado.
    manta = f.poli([(50, 73), (73, 70), (72, 80), (67, 84), (62, 81), (57, 85), (52, 82)])
    f.volumen(manta, '#5f9c94', '#3f7270', '#86c0b6')
    for k in range(3):
        f.pon(manta & (np.abs(f.Y - (75 + k * 4 - (f.X - 50) * 0.12)) < 0.6), '#f3e3c0')
    for x in (55, 61, 67):
        f.pon(manta & f.rect(x, 0, x + 1, KH), '#f3e3c0')
    f.contorno()
    return [d], [f]


def cama_dosel():
    d, f = _cama(), _cama()
    # Cabecero y postes de atrás.
    for x in (8, 72):
        d.volumen(d.rect(x, 9, x + 4, 84), MAD, MAD_S, MAD_L, (1, 0))
    d.volumen(d.caja(12, 44, 72, 76, 8), MAD, MAD_S, MAD_L)
    d.volumen(d.caja(16, 48, 68, 76, 6), '#8f5f3e', None, None)
    d.dibujo(38, 51, ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'], {'x': MAD_L})
    # Cortinas recogidas a los lados, detrás del bicho.
    tela, tela_s, tela_l = '#8fa9dc', '#6680b8', '#c0d1f2'
    for s in (0, 1):
        for k in range(13):
            x = 11 + k if s == 0 else 72 - k
            y1 = 60 - k * 2.6 if k > 2 else 72
            d.rect(x, 12, x + 1, y1, [tela, tela_s, tela, tela_l][k % 4])
        x = 11 if s == 0 else 66
        d.rect(x, 52, x + 7, 55, ORO)
        d.rect(x, 52, x + 7, 53, ORO_L)
    # Colchón y almohada.
    d.volumen(d.caja(7, 71, 77, 86, 3), '#f3ecdc', '#cfc4ae', '#ffffff')
    d.volumen(d.caja(12, 64, 37, 76, 5), '#ffffff', '#cdd6e8', None)
    d.rect(12, 74, 37, 75, '#cdd6e8')
    # El dosel, con su volante.
    d.volumen(d.rect(4, 5, 80, 12), tela, tela_s, tela_l)
    for x in range(4, 80, 8):
        d.pon(d.elip(x + 4, 12, 4, 5) & (d.Y > 11), tela if (x // 8) % 2 else tela_l)
        d.pon(d.elip(x + 4, 12, 4, 5) & (d.Y > 15), ORO)
    d.rect(4, 11, 80, 12, ORO)
    for x in (10, 74):
        d.volumen(d.elip(x, 3.5, 2.6, 2.6), ORO, ORO_S, ORO_L)
    d.contorno()
    # Colcha y piecero.
    m = f.caja(6, 77, 78, 87, 3)
    f.volumen(m, tela, tela_s, tela_l, (0, 3))
    for x in range(12, 76, 8):
        f.dibujo(x, 79, ['.x.', 'xxx', '.x.'], {'x': '#f3f6ff'})
    f.volumen(f.rect(5, 74, 9, 88), MAD, MAD_S, MAD_L, (1, 0))
    f.volumen(f.rect(75, 74, 79, 88), MAD, MAD_S, MAD_L, (1, 0))
    f.contorno()
    return [d], [f]


def cama_real():
    d, f = _cama(), _cama()
    ter, ter_s, ter_l = '#8e2440', '#641831', '#b8405c'
    # Cabecero de concha, capitoné, con corona.
    cab = d.elip(42, 46, 33, 27) | d.rect(9, 46, 75, 76)
    d.volumen(cab, ORO, ORO_S, ORO_L, (2, 2), (2, 2))
    den = d.elip(42, 47, 28, 22) | d.rect(14, 47, 70, 76)
    d.volumen(den, ter, ter_s, None, (0, 0))
    for j, y in enumerate(range(32, 74, 8)):
        for x in range(12 + (j % 2) * 6, 74, 12):
            if den[min(y, KH - 1), x] and den[y - 3, max(0, x - 3)] and den[y - 3, min(KW - 1, x + 3)]:
                d.linea(x, y, x + 6, y + 8, ter_s)
                d.linea(x, y, x - 6, y + 8, ter_s)
                d.puntos([(x - 1, y - 2), (x, y - 2)], ter_l)
    d.pon(cab & ~den & (d.a[..., 0] == 0x64), ORO)
    for j, y in enumerate(range(32, 74, 8)):
        for x in range(12 + (j % 2) * 6, 74, 12):
            if den[y, x]:
                d.punto(x, y, ORO_L)
    d.dibujo(33, 8, ['x.......x.......x', 'xx.....xxx.....xx', 'xxx...xxxxx...xxx', 'xxxx.xxxxxxx.xxxx', 'xxxxxxxxxxxxxxxxx',
                     'xxxxxxxxxxxxxxxxx', 'xxrrxxxbbbxxxrrxx', 'xxrrxxxbbbxxxrrxx', 'xxxxxxxxxxxxxxxxx', 'sssssssssssssssss'],
             {'x': ORO, 'r': '#e0525a', 'b': '#7fd0f0', 's': ORO_S})
    d.puntos([(33, 8), (41, 8), (49, 8), (34, 9), (40, 9), (41, 9)], ORO_L)
    for x in (9, 75):
        d.volumen(d.rect(x - 3, 48, x + 3, 86), ORO, ORO_S, ORO_L, (2, 0))
        d.volumen(d.elip(x, 45, 4, 4), ORO, ORO_S, ORO_L)
    # Colchón y cojines con borlas.
    d.volumen(d.caja(7, 71, 77, 86, 3), '#f7f1e6', '#d6c9b8', '#ffffff')
    for x0, c, c_s, c_l in [(13, '#5b3a8c', '#412869', '#7f5cb4'), (45, ter_l, ter, '#d86a82')]:
        d.volumen(d.caja(x0, 62, x0 + 25, 76, 5), c, c_s, c_l)
        d.puntos([(x0, 63), (x0 + 24, 63), (x0, 74), (x0 + 24, 74)], ORO_L)
    d.contorno()
    m = f.caja(5, 76, 79, 87, 3)
    f.volumen(m, ter, ter_s, ter_l, (0, 3))
    f.rect(6, 76, 78, 79, '#fbf6ea')
    for x in range(9, 78, 6):
        f.punto(x, 77, '#3a2a33')
    for x in range(13, 76, 10):
        f.dibujo(x, 81, ['x.x.x', 'xxxxx'], {'x': ORO})
    f.rect(5, 86, 79, 87, ORO)
    for x in (6, 78):
        f.volumen(f.elip(x, 83, 4, 5), ORO, ORO_S, ORO_L)
    f.contorno()
    return [d], [f]


# ----------------------------------------------------------------- comederos
CW, CH = 40, 30


def _pienso(l, cx, cy, rx, ry, c='#a4683c', s='#7a4a2b', b='#c88a58'):
    m = l.elip(cx, cy, rx, ry)
    l.volumen(m, c, s, None)
    r = np.random.RandomState(int(cx * 7 + rx))
    for _ in range(int(rx * 1.6)):
        x, y = cx + r.uniform(-rx + 2, rx - 2), cy + r.uniform(-ry + 1, ry - 1.4)
        l.rect(int(x), int(y), int(x) + 2, int(y) + 1, b)
    return m


def cuenco_lata():
    l = Lienzo(CW, CH)
    l.volumen(l.rect(10, 13, 30, 28) | l.elip(20, 27, 10, 2), '#a9b2bd', '#747e8b', '#dfe5ec', (3, 0), (2, 0))
    l.rect(10, 16, 30, 25, '#c0493f')
    l.rect(10, 16, 12, 25, '#e0786c')
    l.rect(27, 16, 30, 25, '#8c322f')
    l.dibujo(15, 18, ['..xxx.x', '.xxxxxx', 'xoxxxxx', '.xxxxxx', '..xxx.x'], {'x': '#f3e3c0', 'o': '#281a24'})
    l.elip(20, 13, 10, 3, '#dfe5ec')
    l.elip(20, 13, 8.5, 2.2, '#4d3324')
    _pienso(l, 20, 12, 7.5, 2.4)
    # La tapa, abierta con abrelatas y a medio quitar.
    l.volumen(l.elip(31, 6.5, 4, 6), '#c4ccd6', '#8d97a4', '#eef2f6')
    l.punto(33, 23, '#8d97a4')
    l.contorno()
    return [l]


def cuenco_plastico():
    l = Lienzo(CW, CH)
    l.volumen(l.poli([(8, 15), (32, 15), (36, 28), (4, 28)]), '#4f9fd0', '#2f6f9e', '#8accee')
    l.rect(4, 26, 36, 28, '#2f6f9e')
    l.elip(20, 15, 13, 4, '#8accee')
    l.elip(20, 15.4, 11, 2.8, '#23557c')
    _pienso(l, 20, 14, 9.5, 3)
    l.dibujo(16, 20, ['.xx.xx.', 'xx...xx', '..xxx..', '.xxxxx.', '..x.x..'], {'x': '#e8f6ff'})
    l.puntos([(9, 22), (10, 24), (30, 21)], '#2f6f9e')
    l.contorno()
    return [l]


def cuenco_ceramica():
    l = Lienzo(CW, CH)
    m = l.elip(20, 15, 16, 13) & (l.Y > 14)
    l.volumen(m, '#f3ecdc', '#c4b8a2', '#ffffff')
    l.rect(13, 26, 27, 28, '#c4b8a2')
    l.pon(m & (l.Y > 17) & (l.Y < 19), '#3f6fa8')
    l.pon(m & (l.Y > 23) & (l.Y < 24), '#3f6fa8')
    for x in range(7, 34, 6):
        l.dibujo(x, 19, ['.x.', 'xox', '.x.'], {'x': '#5f8fc8', 'o': '#e0a63c'})
    l.borra(l.rect(0, 0, 4, CH) | l.rect(36, 0, CW, CH))
    l.elip(20, 14.5, 16, 4.2, '#ffffff')
    l.elip(20, 15, 14, 3, '#7d8fae')
    _pienso(l, 20, 13.5, 12, 3.4)
    l.contorno()
    return [l]


def cuenco_doble():
    l = Lienzo(CW, CH)
    l.volumen(l.poli([(5, 13), (35, 13), (39, 19), (1, 19)]), MAD, None, MAD_L)
    l.volumen(l.rect(1, 19, 39, 28), '#96643f', MAD_S, None, (0, 2))
    l.rect(1, 19, 39, 20, MAD_L)
    l.borra(l.rect(9, 25, 31, 29))
    l.rect(4, 22, 14, 23, MAD_S)
    l.rect(24, 23, 35, 24, MAD_S)
    for cx in (11, 29):
        l.elip(cx, 15.5, 8, 3, '#dfe5ec')
        l.elip(cx, 15.8, 6.6, 2.1, '#6b7683')
    _pienso(l, 11, 14.6, 6, 2.2)
    l.elip(29, 15.6, 6.2, 1.9, '#5fb0dc')
    l.rect(25, 15, 29, 16, '#c4ecff')
    l.contorno()
    return [l]


def cuenco_marmol():
    """La fuente echa agua: también va por fotogramas."""
    todos = []
    for n in range(CUADROS):
        l = Lienzo(CW, CH)
        bl, bl_s, bl_l = '#e6e2e8', '#aca6b8', '#ffffff'
        l.volumen(l.rect(3, 24, 37, 28), bl, bl_s, bl_l)
        l.volumen(l.elip(20, 18, 18, 9) & (l.Y > 17), bl, bl_s, bl_l)
        for x, y in [(8, 21), (15, 25), (27, 22), (33, 19)]:
            l.linea(x, y, x + 3, y + 1, '#c6c0d0')
        l.elip(20, 17, 18, 4.4, bl_l)
        l.elip(20, 17.4, 16, 3.3, '#5a7fa8')
        # Agua a un lado, comida al otro.
        agua = l.elip(20, 17.4, 15.5, 3)
        l.pon(agua, '#6cbbe4')
        for k in range(3):
            x = 21 + (n + k * 4) % 12
            l.pon(agua & l.rect(x, 16 + k, x + 3, 17 + k), '#c4ecff')
        _pienso(l, 11, 16.4, 7.5, 2.8)
        # El pilar con el caño.
        l.volumen(l.rect(24, 5, 29, 16), bl, bl_s, bl_l, (2, 0))
        l.volumen(l.caja(22, 2, 31, 6, 1.5), ORO, ORO_S, ORO_L)
        for s in (-1, 1):
            for k in range(8):
                x, y = 26 + s * (3 + k * 0.55), 5 + k * k * 0.18 + k * 0.5
                l.punto(int(x), int(y), '#c4ecff' if (k + n) % 3 == 0 else '#6cbbe4')
        l.contorno()
        todos.append(l)
    return todos


def cuenco_oro():
    l = Lienzo(CW, CH)
    # La bandeja, con su asa y su festín.
    l.volumen(l.elip(16, 23, 15.5, 5), ORO, ORO_S, ORO_L)
    l.elip(16, 22, 12.5, 3.2, '#b98a2e')
    l.volumen(l.elip(14, 18, 9, 5.5), '#b4693a', '#7f4526', '#dc9a62')
    l.rect(4, 15, 8, 17, '#f3ecdc')
    l.elip(4, 15.5, 1.6, 2, '#f3ecdc')
    l.puntos([(12, 15), (13, 15), (11, 16)], '#f4c79a')
    for x, c in [(22, '#e0525a'), (25, '#7fbf5a'), (8, '#8e5ac0')]:
        l.volumen(l.elip(x, 21, 2.2, 2.2), c, None, None)
        l.punto(x - 1, 20, '#ffffff')
    # El cáliz.
    l.volumen(l.elip(32, 9, 6, 8) & (l.Y > 7), ORO, ORO_S, ORO_L)
    l.elip(32, 7.5, 6, 1.8, ORO_L)
    l.elip(32, 7.7, 4.6, 1.1, '#5fb0dc')
    l.volumen(l.rect(31, 16, 34, 24), ORO, ORO_S, None, (1, 0))
    l.volumen(l.elip(32.5, 26, 6, 2.4), ORO, ORO_S, ORO_L)
    for x, c in [(28, '#e0525a'), (32, '#7fd0f0'), (35, '#e0525a')]:
        l.rect(x, 11, x + 2, 13, c)
    l.contorno()
    return [l]


# ------------------------------------------------------------------- adornos


def adorno_bombilla():
    """Cuelga del techo; parpadea dos veces por vuelta y se queda encendida."""
    luz = [1, 1, 1, 0.8, 0.62, 0.85, 1, 1, 1, 1, 0.8, 1]
    todos = []
    for n in range(CUADROS):
        k = luz[n]
        l = Lienzo(30, 52)
        l.rect(14, 0, 15, 27, '#1d151b')
        l.rect(15, 0, 16, 27, '#4a3c44')
        l.volumen(l.rect(11, 26, 19, 32), '#5f6672', '#3c424c', '#8d95a2')
        l.rect(11, 29, 19, 30, '#3c424c')
        c = mezcla('#5a4a38', '#ffd873', k)
        l.volumen(l.elip(15, 38, 7, 7), c, mezcla('#43362a', '#f0ae4a', k), mezcla('#7d6b55', '#fff6cf', k))
        for x, y in [(12, 36), (13, 38), (14, 36), (15, 38), (16, 36), (17, 38)]:
            l.punto(x, y, mezcla('#a8785a', '#ffffff', k))
        l.contorno()
        if k > 0.5:
            rayos = [(15, 48), (15, 50), (5, 45), (3, 47), (25, 45), (27, 47), (2, 38), (0, 38), (28, 38), (29, 38)]
            for i, (x, y) in enumerate(rayos):
                if k == 1 or i % 2 == 0:
                    l.punto(x, y, '#ffe39a')
        todos.append(l)
    return todos


def adorno_planta():
    """Las hojas se mecen: medio píxel de brisa, ida y vuelta."""
    vaiven = [0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0]
    todos = []
    for n in range(CUADROS):
        s = vaiven[n]
        l = Lienzo(36, 46)
        ver, ver_s, ver_l = '#5d9c50', '#3a6b3c', '#8cc872'
        l.rect(17, 14, 19, 30, ver_s)
        for x, y, rx, ry, dx in [(9, 20, 7, 4, 0), (27, 17, 7, 4, 1), (11, 11, 6, 4, 1), (25, 8, 6, 3.6, 1), (18, 5, 4, 4.6, 1)]:
            m = l.elip(x + s * dx, y, rx, ry)
            l.volumen(m, ver, ver_s, ver_l)
            l.linea(x + s * dx - rx + 2, y, x + s * dx + rx - 2, y, ver_s)
            l.linea(x + s * dx, y, 18, y + 7, ver_s)
        # Una flor, que para eso la cuida.
        l.dibujo(19 + s, 1, ['.xx.', 'xoox', '.xx.'], {'x': '#f4a6b8', 'o': '#f6d365'})
        # La lata, con la etiqueta medio despegada.
        l.volumen(l.rect(9, 28, 27, 44), '#a9b2bd', '#747e8b', '#dfe5ec', (3, 0), (2, 0))
        l.rect(9, 31, 27, 40, '#e0a63c')
        l.rect(24, 31, 27, 40, '#a8752a')
        l.dibujo(14, 33, ['.xx.xx.', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'], {'x': '#c0493f'})
        l.elip(18, 28, 9, 2.2, '#dfe5ec')
        l.elip(18, 28.3, 7.6, 1.5, '#4d3324')
        l.contorno()
        todos.append(l)
    return todos


def adorno_lava():
    todos = []
    for n in range(CUADROS):
        t = n / CUADROS * 2 * np.pi
        l = Lienzo(28, 52)
        vidrio = l.poli([(9, 10), (19, 10), (23, 36), (5, 36)])
        l.pon(vidrio, '#4a2a78')
        l.pon(vidrio & (l.Y > 24), '#6a3590')
        cera, claro = '#ff7a4d', '#ffc06a'
        gotas = l.elip(14, 36, 8, 4)
        for f, r, ax in [(0, 3.6, 1.5), (2.1, 2.8, -2.5), (4.2, 2.2, 2.6)]:
            y = 23 + 10 * np.cos(t + f)
            gotas = gotas | l.elip(14 + ax, y, r, r + 0.9)
        gotas = gotas | l.elip(14, 10, 4.5, 2.4)
        gotas &= vidrio
        l.volumen(gotas, cera, '#e0503f', claro)
        l.pon(vidrio & l.poli([(9, 12), (11, 12), (9, 33), (7, 33)]), '#8f62c0')
        l.pon(gotas & l.poli([(9, 12), (11, 12), (9, 33), (7, 33)]), '#ffd9a0')
        l.volumen(l.poli([(10, 3), (18, 3), (20, 10), (8, 10)]), '#c4ccd6', '#8d97a4', '#eef2f6')
        l.volumen(l.poli([(5, 36), (23, 36), (19, 42), (24, 50), (4, 50), (9, 42)]), '#c4ccd6', '#7f8a98', '#eef2f6')
        l.rect(12, 46, 14, 47, '#ff7a4d')
        l.contorno()
        todos.append(l)
    return todos


def adorno_acuario():
    todos = []
    for n in range(CUADROS):
        l = Lienzo(48, 50)
        # Mueblecito.
        l.volumen(l.rect(4, 37, 44, 48), MAD, MAD_S, MAD_L)
        l.rect(23, 39, 24, 47, MAD_S)
        l.puntos([(20, 43), (27, 43)], ORO_L)
        l.rect(6, 48, 10, 50, MAD_S)
        l.rect(38, 48, 42, 50, MAD_S)
        agua = l.rect(4, 9, 44, 36)
        l.pon(agua, '#3f8fc4')
        l.rect(4, 9, 44, 16, '#5fb0dc')
        l.rect(4, 12, 44, 13, '#a8e0f6')
        for x in range(4, 44):
            if (x + n) % 6 < 3:
                l.punto(x, 11, '#a8e0f6')
        l.pon(agua & (l.Y > 32 + np.sin(l.X * 0.5)), '#e3c98c')
        l.pon(agua & (l.Y > 34), '#c4a468')
        # Algas que se mecen y un castillo.
        for bx, al in [(9, 14), (13, 9), (40, 12)]:
            for k in range(al):
                x = bx + int(round(np.sin(k * 0.7 + n / CUADROS * 2 * np.pi) * 0.9))
                l.rect(x, 33 - k, x + 2, 34 - k, '#4f9c66' if k % 3 else '#7fc48a')
        l.rect(28, 25, 36, 33, '#b58aa8')
        l.puntos([(28, 24), (30, 24), (32, 24), (34, 24), (35, 24)], '#b58aa8')
        l.rect(31, 29, 33, 33, '#5a3a55')
        l.rect(34, 25, 36, 33, '#8d6485')
        # El pececito: va a la derecha y vuelve.
        ida = n < 6
        p = n if ida else 11 - n
        x, y = 9 + p * 4, 20 + int(round(np.sin(n * 1.05) * 1.6))
        filas = ['x....xxx..', 'xx.xxwxxx.', 'xxxxxwxxox', 'xx.xxwxxx.', 'x....xxx..'] if n % 2 else \
                ['.x...xxx..', '.xxxxwxxx.', '..xxxwxxox', '.xxxxwxxx.', '.x...xxx..']
        if not ida:
            filas = [f[::-1] for f in filas]
        l.dibujo(x, y, filas, {'x': '#ff9440', 'w': '#fff3e0', 'o': '#281a24'})
        # Burbujas.
        for k, bx in enumerate((24, 26, 38)):
            by = 31 - (n * 2 + k * 8) % 20
            l.punto(bx, by, '#d8f4ff')
            if k == 1:
                l.punto(bx + 1, by, '#d8f4ff')
        l.pon(agua & l.poli([(6, 36), (6, 20), (14, 9), (17, 9), (8, 22), (8, 36)]) & (l.a[..., 2] > 0xb0), '#74bfe2')
        l.volumen(l.rect(3, 5, 45, 9), '#4a5160', '#2f3542', '#7c8698')
        l.contorno()
        todos.append(l)
    return todos


def adorno_chimenea():
    todos = []
    r0 = np.random.RandomState(3)
    base = Lienzo(56, 62)
    pi, pi_s, pi_l = '#8d8794', '#5f5a68', '#b5afbc'
    base.rect(6, 14, 50, 60, pi_s)
    y = 14
    j = 0
    while y < 60:
        x = 6 - (j % 2) * 5
        while x < 50:
            an = int(r0.randint(8, 13))
            c = [pi, '#7f7987', '#98929f', '#857b80'][r0.randint(4)]
            m = base.caja(max(6, x), y, min(50, x + an - 1), y + 6, 1.2)
            base.volumen(m, c, mezcla(c, pi_s, 0.6), pi_l, (0, 1))
            x += an
        y += 7
        j += 1
    base.volumen(base.rect(2, 9, 54, 15), MAD, MAD_S, MAD_L)
    base.volumen(base.rect(3, 57, 53, 61), pi, pi_s, pi_l)
    boca = base.rect(15, 32, 41, 57) | base.elip(28, 33, 13, 9)
    aro = boca | corre(boca, 2, 0) | corre(boca, -2, 0) | corre(boca, 0, -2)
    base.pon(aro, '#4d4855')
    base.pon(boca, '#1c1216')
    # En la repisa: un retrato, un reloj y una vela.
    base.rect(8, 1, 17, 9, ORO)
    base.rect(9, 2, 16, 8, '#f3e3c0')
    base.dibujo(10, 3, ['x..x.', 'xxxx.', 'xxxx.', '.xx..'], {'x': '#8a5a3c'})
    base.volumen(base.caja(24, 0, 33, 9, 3), '#7a4a2e', None, MAD_L)
    base.elip(28.5, 4.5, 2.8, 2.8, '#fff3d6')
    base.puntos([(28, 3), (28, 4), (29, 4)], '#281a24')
    base.rect(44, 4, 47, 9, '#fff3e0')
    for n in range(CUADROS):
        l = base.copia()
        t = n / CUADROS * 2 * np.pi
        # El resplandor del fondo de la boca.
        l.pon(boca & (l.elip(28, 56, 14 + (n % 3), 17 + (n % 2) * 2)), '#4d1f1a')
        for color, alto, an, f in [('#e0503f', 20, 10.5, 0), ('#ff8c3a', 15, 8, 1.3), ('#ffc84a', 10, 5.5, 2.4), ('#fff3b8', 5, 3, 3.1)]:
            lla = np.zeros_like(boca)
            for k, (dx, fa) in enumerate([(-5, 0), (0, 2.1), (5, 4.2)]):
                h = alto * (0.74 + 0.26 * np.sin(t * (2 + k % 2) + fa + f)) * (1 if k == 1 else 0.78)
                v = (54 - l.Y) / h
                ancho = an * 0.55 * np.sqrt(np.clip(1 - v, 0, 1)) * (0.75 + 0.5 * np.clip(v, 0, 0.5))
                cx = 28 + dx * an / 10.5 + np.sin(t + v * 4 + fa) * 1.2 * np.clip(v, 0, 1)
                lla |= (v >= 0) & (v < 1) & (np.abs(l.X - cx) < ancho)
            l.pon(lla & boca, color)
        # Troncos y chispas.
        l.volumen(l.caja(17, 52, 39, 56, 1.5), '#6d4530', '#43291f', '#96643f')
        l.puntos([(18, 53), (18, 54), (37, 53)], '#c08d60')
        for k in range(3):
            y = 44 - (n * 3 + k * 7) % 18
            l.pon(boca & l.rect(21 + k * 6 + n % 2, y, 22 + k * 6 + n % 2, y + 1), '#ffc84a')
        for x in range(16, 41, 5):
            l.rect(x, 50, x + 1, 57, '#2f2a35')
        l.rect(14, 50, 42, 51, '#4a4452')
        l.rect(45, [2, 1, 2, 1][n % 4], 46, 4, '#ffc84a')
        l.punto(45, 3, '#ff8c3a')
        l.contorno()
        todos.append(l)
    return todos


def adorno_vitrina():
    todos = []
    base = Lienzo(48, 66)
    base.volumen(base.rect(4, 7, 44, 62), ORO, ORO_S, ORO_L)
    base.volumen(base.poli([(8, 7), (14, 2), (34, 2), (40, 7)]), ORO, ORO_S, ORO_L)
    base.rect(8, 11, 40, 51, '#241a34')
    base.rect(8, 11, 40, 13, '#1a1228')
    base.rect(9, 12, 39, 13, '#ffe9a8')
    for y in (30, 49):
        base.rect(8, y, 40, y + 2, ORO)
        base.rect(8, y, 40, y + 1, ORO_L)
    base.volumen(base.rect(7, 54, 41, 60), '#8e2440', '#641831', None)
    base.dibujo(20, 55, ['x..x..x', 'xx.x.xx', 'xxxxxxx', 'xxxxxxx'], {'x': ORO_L})
    base.rect(6, 62, 12, 65, ORO_S)
    base.rect(36, 62, 42, 65, ORO_S)
    copa = ['x.xxxxxx.x', 'xxLxxxxsxx', 'x.Lxxxxs.x', '.xLxxxxsx.', '...xxxs...', '....xs....', '....xs....', '...xxxs...', '..bbbbbb..']
    oros = {'x': ORO, 'L': '#fff3b8', 's': ORO_S, 'b': '#5a3a2a'}
    plata = {'x': '#c4ccd6', 'L': '#ffffff', 's': '#8d97a4', 'b': '#5a3a2a'}
    base.dibujo(19, 20, copa, oros)
    base.dibujo(9, 21, ['.xLs.', '.xLs.', '..x..', '..x..', '.xxs.', '..x..', '..x..', '.xxs.', '.bbb.'], plata)
    base.dibujo(32, 19, ['..r.r..', '..r.r..', '.rr.rr.', '..xxx..', '.xLxxs.', '.xxoxs.', '.xxxxs.', '..xxs..'],
                {'x': ORO, 'L': '#fff3b8', 's': ORO_S, 'o': '#c0493f', 'r': '#c0493f'})
    base.dibujo(10, 39, ['....x....', '...xxx...', 'xxxxLxxxx', '.xxLxxxx.', '..xxxxs..', '.xxs.xxs.', '.x.....s.', '..bbbbb..', '..bbbbb..'], oros)
    base.dibujo(22, 40, copa[:8], plata)
    base.dibujo(33, 40, ['.www.', 'wxxxw', 'wxLxw', 'wxxxw', '.www.', '.r.r.', '.r.r.'], {'w': '#5fb0dc', 'x': '#c4ecff', 'L': '#ffffff', 'r': '#5fb0dc'})
    vidrio = base.rect(8, 13, 40, 30) | base.rect(8, 32, 40, 49)
    base.contorno()
    for n in range(CUADROS):
        l = base.copia()
        # Un destello que cruza el cristal y otro que salta de copa en copa.
        d = l.X + l.Y * 0.6
        x0 = 6 + n * 9
        for a, b, k in [(0, 4, 70), (6, 8, 45)]:
            m = vidrio & (d > x0 + a) & (d < x0 + b) & (n < 9)
            l.a[m, :3] = np.minimum(255, l.a[m, :3].astype(int) + k)
        sx, sy = [(21, 21), (35, 23), (14, 41), (25, 42)][n // 3]
        t = n % 3
        l.punto(sx, sy, '#ffffff')
        if t == 1:
            for k in (1, 2, 3):
                l.puntos([(sx + k, sy), (sx - k, sy), (sx, sy + k), (sx, sy - k)], '#fff6cf')
        else:
            l.puntos([(sx + 1, sy), (sx - 1, sy), (sx, sy + 1), (sx, sy - 1)], '#fff6cf')
        todos.append(l)
    return todos


ALFOMBRAS = [alfombra_carton, alfombra_felpudo, alfombra_rayas, alfombra_nube, alfombra_persa, alfombra_real]
CAMAS = [cama_caja, cama_colchon, cama_cojin, cama_cesta, cama_dosel, cama_real]
CUENCOS = [cuenco_lata, cuenco_plastico, cuenco_ceramica, cuenco_doble, cuenco_marmol, cuenco_oro]
ADORNOS = [adorno_bombilla, adorno_planta, adorno_lava, adorno_acuario, adorno_chimenea, adorno_vitrina]
