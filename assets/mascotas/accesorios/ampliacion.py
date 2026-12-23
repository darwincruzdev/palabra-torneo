"""Los treinta y dos accesorios de la segunda tanda: ocho por ranura.

Mismas reglas que los de `dibujar.py`, que es quien los guarda: a la medida
del panda (ojos a 13 de separación, cabeza de 36, barbilla 12,5 por debajo de
los ojos), con el ancla en el punto que se apoya en la ranura y, si de lado se
ve distinto, un dibujo de perfil mirando a la derecha.

Se dibujan con el `Lienzo` de la casa, que ya trae formas, volumen y contorno.
"""
import os
import sys

import numpy as np

sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'casa'))
from lienzo import CONTORNO, Lienzo, corre, mezcla  # noqa: E402

ORO, ORO_S, ORO_L = '#faca3a', '#d09222', '#fff09c'
PLATA, PLATA_S, PLATA_L = '#b9c4d2', '#7d8898', '#eef4fb'
NEGRO = '#18121c'
BLANCO = '#faf8f4'


def cristal(l, m, c, alfa):
    """Un cristal de color: se transparentan los ojos."""
    l.a[m] = [int(c[i:i + 2], 16) for i in (1, 3, 5)] + [alfa]


def giro(cx, cy, grados):
    a = np.radians(grados)
    c, s = np.cos(a), np.sin(a)
    return lambda x, y: (cx + x * c - y * s, cy + x * s + y * c)


# ------------------------------------------------------------------- cabeza

def cinta_deportiva(pon):
    def banda(l, cx, rx):
        m = l.elip(cx, 14, rx, 13) & ~l.elip(cx, 19.5, rx + 1, 13)
        l.volumen(m, '#f4f1ec', '#cbc4c4', None, (0, 1))
        medio = l.elip(cx, 15.7, rx, 13) & ~l.elip(cx, 17.7, rx, 13) & m
        l.pon(medio, '#e0484e')
        return m
    l = Lienzo(34, 13)
    banda(l, 17, 15.5)
    l.contorno()
    pon('cinta_deportiva', 'frente', l, (17, -1))
    # De lado, el nudo cuelga por detrás.
    l = Lienzo(38, 17)
    l.volumen(l.poli([(6, 8), (0.5, 13), (3, 15), (8, 10)]), '#f4f1ec', '#cbc4c4')
    l.volumen(l.poli([(6, 8), (5, 15.5), (8, 15.5), (9, 9)]), '#e0484e', '#a72f3d')
    banda(l, 21, 15)
    l.contorno()
    pon('cinta_deportiva', 'perfil', l, (21, -1))


def gorro_lana(pon):
    l = Lienzo(32, 26)
    m = l.elip(16, 18, 13, 13.5) & (l.Y < 18)
    l.volumen(m, '#3f9a94', '#2a6d70', '#6cc4b8', (2, 1), (1, 1))
    for x in range(5, 28, 4):
        for y in range(7, 17, 3):
            l.pon(m & l.rect(x, y, x + 1, y + 2), '#2f7d7c')
    l.pon(m & l.rect(0, 11, 32, 13), '#f3e3c0')
    for x in range(4, 30, 4):
        l.pon(m & l.rect(x, 11, x + 2, 12), '#e0a63c')
    borde = l.caja(2, 17, 30, 24, 2.5)
    l.volumen(borde, '#f3e3c0', '#cbb68e', '#fff8e6', (0, 2))
    for x in range(5, 29, 3):
        l.pon(borde & l.rect(x, 18, x + 1, 23), '#d9c69e')
    l.volumen(l.elip(16, 4.5, 4, 3.8), '#f3e3c0', '#cbb68e', '#fff8e6')
    l.contorno()
    pon('gorro_lana', 'frente', l, (16, 19))


def flor_cabeza(pon):
    l = Lienzo(17, 16)
    l.volumen(l.elip(3.8, 12, 3, 2), '#5d9c50', '#3a6b3c', '#8cc872')
    l.volumen(l.elip(13.4, 12.6, 2.8, 2), '#5d9c50', '#3a6b3c', '#8cc872')
    for k in range(5):
        a = np.radians(-90 + k * 72)
        m = l.elip(8.5 + 4.1 * np.cos(a), 7.6 + 4.1 * np.sin(a), 3, 3)
        l.volumen(m, '#f48bab', '#cf5b86', '#ffc2d2')
    l.volumen(l.elip(8.5, 7.6, 2.4, 2.4), ORO, ORO_S, ORO_L)
    l.contorno()
    # A un lado de la coronilla; de perfil, hacia atrás.
    pon('flor_cabeza', 'frente', l, (-1.5, 7), True)


def visera_playa(pon):
    def banda(l, cx, rx):
        m = l.elip(cx, 13, rx, 11.5) & ~l.elip(cx, 18.5, rx + 1, 12)
        l.volumen(m, '#ffd9e4', '#e295ac', '#fff3f6', (0, 1))
        l.pon(m & (l.X.astype(int) % 5 == 2), '#f2708f')
    l = Lienzo(36, 14)
    banda(l, 18, 14)
    ala = l.elip(18, 10.5, 16.5, 3.8) & ~l.elip(18, 14.2, 13, 3.6)
    l.volumen(ala, '#f2708f', '#c44a70', '#ffa9bd', (0, 1))
    l.contorno()
    pon('visera_playa', 'frente', l, (18, 2.5))
    l = Lienzo(38, 14)
    banda(l, 15, 14)
    l.volumen(l.poli([(24, 7), (30, 7.4), (37, 10.5), (36.5, 12.6), (24, 11.4)]), '#f2708f', '#c44a70', '#ffa9bd', (0, 1))
    l.contorno()
    pon('visera_playa', 'perfil', l, (15, 2.5))


def sombrero_paja(pon):
    l = Lienzo(42, 18)
    copa = l.caja(10, 1, 32, 16, 6)
    paja, paja_s, paja_l = '#e8c872', '#b8923e', '#fbe8a8'
    l.volumen(copa, paja, paja_s, paja_l, (2, 0))
    ala = l.elip(21, 13.4, 20, 3.6)
    for m in (copa,):
        l.pon(m & ((l.X.astype(int) + l.Y.astype(int) * 2) % 5 == 0), '#d3ae58')
    l.pon(copa & l.rect(0, 8, 42, 11), '#c0493f')
    l.pon(copa & l.rect(0, 8, 42, 9), '#e0786c')
    l.volumen(ala, paja, paja_s, paja_l, (0, 1))
    l.pon(ala & (l.Y > 11.5) & (l.Y < 15.5) & ((l.X.astype(int) * 2 + l.Y.astype(int)) % 7 == 0), '#cba550')
    # Unas pajitas sueltas en el borde.
    l.puntos([(2, 16), (39, 16), (0, 12), (41, 11)], paja_s)
    l.contorno()
    pon('sombrero_paja', 'frente', l, (21, 13.4))


def auriculares_gamer(pon):
    cas, cas_s, cas_l = '#343a52', '#20243a', '#5f688c'
    l = Lienzo(48, 34)
    arco = l.elip(24, 20, 20, 18.5) & ~l.elip(24, 20.5, 17, 15.5) & (l.Y < 20)
    l.volumen(arco, cas, cas_s, cas_l, (0, 1))
    l.pon(arco & ~corre(arco, 0, 1) & l.rect(14, 0, 34, 9), '#3fe0e8')
    for s in (0, 1):
        x = 1 if s == 0 else 38
        l.volumen(l.caja(x, 15, x + 9, 30, 3), cas, cas_s, cas_l)
        l.caja(x + 2, 18, x + 7, 27, 2, '#3fe0e8' if s == 0 else '#f25ac0')
        l.rect(x + 3, 20, x + 6, 25, cas_s)
    # El micro.
    l.linea(5, 30, 9, 32, cas_l)
    l.linea(9, 32, 14, 32, cas_l)
    l.rect(13, 31, 16, 33, '#f25ac0')
    l.contorno()
    pon('auriculares_gamer', 'frente', l, (24, 4.4))
    l = Lienzo(24, 35)
    l.volumen(l.rect(8, 1, 13, 18), cas, cas_s, cas_l, (1, 0))
    l.rect(9, 1, 12, 2, '#3fe0e8')
    l.volumen(l.elip(10.5, 22.5, 7.5, 8), cas, cas_s, cas_l)
    l.elip(10.5, 22.5, 4.8, 5.2, '#f25ac0')
    l.elip(10.5, 22.5, 3, 3.4, cas_s)
    l.linea(14, 29, 19, 32, cas_l)
    l.rect(19, 31, 22, 34, '#f25ac0')
    l.contorno()
    pon('auriculares_gamer', 'perfil', l, (13, 4.4))


def sombrero_mago(pon):
    l = Lienzo(40, 32)
    mor, mor_s, mor_l = '#5a46a8', '#3b2d78', '#8a78d8'
    cono = l.poli([(8.5, 27), (15, 11), (20, 3), (28, 1), (31, 4), (26, 6), (27, 14), (31.5, 27)])
    l.volumen(cono, mor, mor_s, mor_l, (2, 0), (1, 1))
    l.pon(cono & l.poli([(20, 9), (26, 6), (26, 8), (21, 11)]), mor_s)
    l.pon(cono & l.rect(0, 21, 40, 25), ORO)
    l.pon(cono & l.rect(0, 24, 40, 25), ORO_S)
    l.rect(17, 20, 23, 26, ORO_L)
    l.rect(18, 21, 22, 25, ORO_S)
    for x, y in ((15, 16), (23, 12)):
        l.dibujo(x - 1, y - 1, ['.x.', 'xxx', '.x.'], {'x': ORO_L})
    l.puntos([(20, 17), (26, 18), (21, 7), (13, 19)], ORO)
    l.volumen(l.elip(20, 27.5, 18.5, 3.4), mor, mor_s, mor_l, (0, 1))
    l.contorno()
    pon('sombrero_mago', 'frente', l, (20, 27.5), True)


def corona_cristal(pon):
    l = Lienzo(30, 19)
    az, az_s, az_l = '#8fdcf4', '#4f9ed0', '#eafcff'
    for x, alto, an in ((4.5, 7, 2.6), (9.5, 4.5, 2.8), (15, 1, 3.4), (20.5, 4.5, 2.8), (25.5, 7, 2.6)):
        m = l.poli([(x - an, 13), (x - an * 0.8, alto + 3), (x, alto), (x + an * 0.8, alto + 3), (x + an, 13)])
        l.pon(m, az)
        l.pon(m & (l.X > x), az_s)
        l.pon(m & (l.X < x - an * 0.35), az_l)
        l.linea(int(x), alto + 1, int(x), 12, '#c4f0fc')
    aro = l.caja(1.5, 12, 28.5, 17.5, 1)
    l.volumen(aro, '#cfd8f0', '#8c96c0', '#ffffff')
    for x, c in ((5, '#c9a0f4'), (14, '#5ab8f0'), (24, '#c9a0f4')):
        l.rect(x, 13, x + 2, 16, c)
        l.punto(x, 13, '#ffffff')
    l.puntos([(9, 14), (20, 14)], '#8c96c0')
    l.contorno('#2c3a68')
    pon('corona_cristal', 'frente', l, (15, 15))


# --------------------------------------------------------------------- ojos
# Cristales de frente en x = 7.5 y 20.5; de lado, en 12. El ancla, su centro.

def _par(id_, pon, cristalito, puente, alto=11, cy=5.5):
    l = Lienzo(28, alto)
    puente(l, False)
    for cx in (7.5, 20.5):
        cristalito(l, cx, cy)
    pon(id_, 'frente', l, (14, cy))
    l = Lienzo(18, alto)
    puente(l, True)
    cristalito(l, 12, cy)
    pon(id_, 'perfil', l, (12, cy))


def gafas_redondas(pon):
    c, c_l = '#7a4a2e', '#c08a5c'

    def redonda(l, cx, cy):
        cristal(l, l.elip(cx, cy, 4.2, 4.2), '#d6ecfa', 88)
        aro = l.elip(cx, cy, 5.2, 5.2) & ~l.elip(cx, cy, 4, 4)
        l.pon(aro, c)
        l.pon(aro & (l.X + l.Y < cx + cy - 4), c_l)
        l.puntos([(cx - 2, cy - 2), (cx - 1, cy - 3)], '#ffffff')

    def puente(l, lado):
        l.rect(0, 4, 8 if lado else 28, 5, c)
        if not lado:
            l.rect(4, 4, 24, 5, c)
            l.rect(12, 3, 16, 4, c)
    _par('gafas_redondas', pon, redonda, puente)


def gafas_corazon(pon):
    filas = ['.kkk...kkk.', 'kpppk.kpppk', 'kpwppkppppk', 'kwpppppppdk', 'kppppppppdk',
             '.kpppppppk.', '..kpppddk..', '...kpddk...', '....kdk....', '.....k.....']
    tintas = {'k': '#8f1f48', 'p': '#f0527e', 'd': '#c43063', 'w': '#ffd6e2'}

    def corazon(l, cx, cy):
        l.dibujo(int(cx - 5.5), 0, filas, tintas)

    def puente(l, lado):
        l.rect(0, 3, 8 if lado else 28, 4, '#8f1f48')
    _par('gafas_corazon', pon, corazon, puente, 10, 4.5)


def antifaz_heroe(pon):
    az, az_s, az_l = '#2f62c4', '#1f3f8c', '#6a9af0'
    l = Lienzo(34, 15)
    m = l.poli([(1, 3), (9, 1.4), (17, 4), (25, 1.4), (33, 3), (31, 10), (25, 13.6), (19, 12), (17, 9.6), (15, 12), (9, 13.6), (3, 10)])
    l.volumen(m, az, az_s, az_l, (0, 1))
    l.contorno()
    for cx in (10.5, 23.5):
        l.pon(l.elip(cx, 7, 4.6, 4.3), CONTORNO)
        l.borra(l.elip(cx, 7, 3.8, 3.6))
    pon('antifaz_heroe', 'frente', l, (17, 7))
    l = Lienzo(24, 15)
    m = l.poli([(5, 3), (14, 1.4), (22.6, 3.4), (22.6, 9), (17, 13.6), (9, 11)])
    l.volumen(m, az, az_s, az_l, (0, 1))
    # Las puntas del lazo.
    l.volumen(l.poli([(6, 5), (0.5, 3), (1.5, 7), (6, 8)]), az, az_s)
    l.contorno()
    l.pon(l.elip(16, 7, 4.4, 4.3), CONTORNO)
    l.borra(l.elip(16, 7, 3.6, 3.6))
    pon('antifaz_heroe', 'perfil', l, (16, 7))


def gafas_buceo(pon):
    am, am_s, am_l = '#f4c23c', '#c88a22', '#ffe89a'

    def mascara(l, x0, x1, y0, nariz):
        m = l.caja(x0, y0, x1, y0 + 12, 4)
        l.volumen(m, am, am_s, am_l)
        l.contorno()
        den = l.caja(x0 + 2, y0 + 2, x1 - 2, y0 + 10, 3)
        l.pon(den, CONTORNO)
        den = l.caja(x0 + 3, y0 + 3, x1 - 3, y0 + 9, 2)
        l.borra(den)
        cristal(l, den, '#5fc0ea', 96)
        for k in (0, 1, 3):
            l.linea(x0 + 7 + k, y0 + 3, x0 + 4 + k, y0 + 6, '#e4f8ff')
        if nariz:
            l.rect(nariz - 2, y0 + 8, nariz + 2, y0 + 11, am_s)
    l = Lienzo(38, 24)
    # El tubo, a un lado.
    l.volumen(l.caja(33, 1, 37, 20, 1.5), '#e0563f', '#a8382f', '#ff8f70', (1, 0))
    l.rect(33, 1, 37, 4, '#faf8f4')
    l.linea(33, 20, 29, 22, '#a8382f', 2)
    l.rect(0, 14, 4, 16, '#2f3a4c')
    mascara(l, 2, 32, 9, 17)
    pon('gafas_buceo', 'frente', l, (17, 15))
    l = Lienzo(24, 24)
    l.volumen(l.caja(4, 1, 8, 20, 1.5), '#e0563f', '#a8382f', '#ff8f70', (1, 0))
    l.rect(4, 1, 8, 4, '#faf8f4')
    l.linea(7, 20, 14, 22, '#a8382f', 2)
    l.rect(0, 14, 10, 16, '#2f3a4c')
    mascara(l, 9, 23, 9, None)
    pon('gafas_buceo', 'perfil', l, (16, 15))


def gafas_aviador(pon):
    def gota(l, cx, cy):
        m = l.caja(cx - 5, 1, cx + 5, 7, 2) | l.elip(cx, 6, 5, 4.4)
        l.pon(m, ORO)
        l.pon(m & ~corre(m, -1, -1), ORO_S)
        d = m & corre(m, 1, 0) & corre(m, -1, 0) & corre(m, 0, 1) & corre(m, 0, -1)
        for y0, c in ((0, '#4a3a2c'), (4, '#7a5a34'), (7, '#a8844a')):
            l.pon(d & (l.Y > y0), c)
        l.puntos([(cx - 3, 3), (cx - 2, 3), (cx - 3, 4)], '#fff3cc')

    def puente(l, lado):
        l.rect(0, 2, 8 if lado else 4, 3, ORO_S)
        if not lado:
            l.rect(24, 2, 28, 3, ORO_S)
            l.rect(10, 1, 18, 2, ORO)
            l.rect(11, 3, 17, 4, ORO_S)
    _par('gafas_aviador', pon, gota, puente, 12, 5)


def gafas_neon(pon):
    # Pixeladas, en escalera, con el canto encendido.
    t = {'k': '#1a1030', 'c': '#3ff0f0', 'm': '#ff4fd0', 'w': '#ffffff', 'v': '#6a3ae0'}
    l = Lienzo(28, 9)
    l.dibujo(0, 0, [
        'cccccccccccccccccccccccccccc',
        'ckkkkkkkkkkkkkkkkkkkkkkkkkkc',
        '..ckkwkvkvkkc..ckkwkvkvkkc..',
        '..ckwkvkvkkkm..ckwkvkvkkkm..',
        '..mkkvkvkkkkm..mkkvkvkkkkm..',
        '..mmkkkkkkmmm..mmkkkkkkmmm..',
        '....mkkkkm.......mkkkkm.....',
        '....mmmmmm.......mmmmmm.....',
    ], t)
    pon('gafas_neon', 'frente', l, (14, 4))
    l = Lienzo(18, 9)
    l.dibujo(0, 0, [
        'cccccccccccccccccc',
        'ckkkkkkkkkkkkkkkkc',
        '......ckkwkvkvkkkc',
        '......ckwkvkvkkkkm',
        '......mkkvkvkkkkkm',
        '......mmkkkkkkkmmm',
        '........mkkkkkm...',
        '........mmmmmmm...',
    ], t)
    pon('gafas_neon', 'perfil', l, (12, 4))


def visor_futurista(pon):
    def franja(l, m):
        l.volumen(m, '#c8d2e4', '#8894ae', '#ffffff', (0, 1))
        l.contorno()

    def luz(l, m):
        l.pon(m, '#0f2a4a')
        l.pon(m & (l.Y > 4) & (l.Y < 7), '#1fb8e8')
        l.pon(m & (l.Y > 5) & (l.Y < 6), '#a8f8ff')
        l.pon(m & (l.Y < 4), '#1a4470')
    l = Lienzo(36, 12)
    franja(l, l.caja(1, 1, 35, 11, 4))
    m = l.caja(4, 3, 32, 9, 2.5)
    luz(l, m)
    l.linea(9, 3, 7, 5, '#5a8cc0')
    l.puntos([(2, 5), (33, 5)], '#f25a5a')
    pon('visor_futurista', 'frente', l, (18, 6))
    l = Lienzo(28, 12)
    franja(l, l.caja(12, 1, 27, 11, 3) | l.rect(1, 4, 14, 8))
    luz(l, l.caja(15, 3, 27, 9, 2))
    l.puntos([(8, 5), (8, 6)], '#f25a5a')
    pon('visor_futurista', 'perfil', l, (20, 6))


def gafas_estrella(pon):
    def estrella(l, cx, cy):
        pts = []
        for k in range(10):
            a = np.radians(-90 + k * 36)
            r = 7.6 if k % 2 == 0 else 4.1
            pts.append((cx + r * np.cos(a), cy + r * np.sin(a)))
        m = l.poli(pts)
        l.volumen(m, ORO, ORO_S, ORO_L)
        den = m & corre(m, 1, 0) & corre(m, -1, 0) & corre(m, 0, 1) & corre(m, 0, -1)
        den &= corre(den, 1, 0) | corre(den, -1, 0)
        l.pon(den & l.elip(cx, cy, 4.2, 4), '#e2487a')
        l.pon(den & l.elip(cx, cy, 4.2, 4) & (l.Y > cy + 1), '#b02c60')
        l.puntos([(cx - 2, cy - 2), (cx - 1, cy - 2), (cx - 2, cy - 1)], '#ffffff')

    def fin(l):
        l.contorno('#6b4310')
    l = Lienzo(32, 17)
    l.rect(0, 6, 32, 7, ORO_S)
    for cx in (9.5, 22.5):
        estrella(l, cx, 8.5)
    fin(l)
    # Los destellos, fuera del contorno.
    for x, y in ((2, 2), (16, 13), (30, 14)):
        l.puntos([(x, y - 1), (x, y + 1), (x - 1, y), (x + 1, y)], ORO_L)
        l.punto(x, y, '#ffffff')
    pon('gafas_estrella', 'frente', l, (16, 8))
    l = Lienzo(22, 17)
    l.rect(0, 6, 10, 7, ORO_S)
    estrella(l, 13, 8.5)
    fin(l)
    for x, y in ((4, 2), (20, 14)):
        l.puntos([(x, y - 1), (x, y + 1), (x - 1, y), (x + 1, y)], ORO_L)
        l.punto(x, y, '#ffffff')
    pon('gafas_estrella', 'perfil', l, (13, 8))


# ------------------------------------------------------------------- cuello

def _arco(l, cx, rx, ry, g=3, y=0):
    """Una tira que rodea el cuello por delante."""
    return l.elip(cx, y, rx, ry) & ~l.elip(cx, y - g * 0.6, rx - g * 0.4, ry - g) & (l.Y > y)


def collar_cascabel(pon):
    def tira(l, m):
        l.volumen(m, '#d8434e', '#9c2a3c', '#f58088', (0, 1))

    def bola(l, cx, cy):
        l.volumen(l.elip(cx, cy, 3.8, 3.8), ORO, ORO_S, ORO_L)
        l.rect(cx - 3, cy, cx + 3, cy + 1, ORO_S)
        l.puntos([(cx, cy + 1), (cx, cy + 2)], '#6b4310')
    l = Lienzo(28, 14)
    tira(l, _arco(l, 14, 13, 7.4, 4))
    bola(l, 14, 9)
    l.contorno()
    pon('collar_cascabel', 'frente', l, (14, 1))
    l = Lienzo(20, 14)
    tira(l, _arco(l, 8, 8, 6, 4) | l.poli([(12, 0), (16, 0), (15, 4), (11, 6)]))
    bola(l, 14, 8.5)
    l.contorno()
    pon('collar_cascabel', 'perfil', l, (8, 1))


def _florecita(l, x, y, c, r=2.6):
    s, b = mezcla(c, '#3a1830', 0.3), mezcla(c, '#ffffff', 0.4)
    for k in range(5):
        a = np.radians(-90 + k * 72)
        l.volumen(l.elip(x + 1.9 * np.cos(a), y + 1.9 * np.sin(a), r * 0.62, r * 0.62), c, None, b)
    l.pon(l.elip(x + 1, y + 1.9, 1, 0.9), s)
    l.rect(int(x) - 0, int(y), int(x) + 1, int(y) + 1, '#fff3a8')


def collar_flores(pon):
    COLORES = ['#f2609a', '#ffb23e', '#f4f1ec', '#b06ae0', '#ff6f5a', '#4fc0d8']
    l = Lienzo(32, 17)
    for i, a in enumerate(np.linspace(172, 8, 9)):
        a = np.radians(a)
        l.pon(l.elip(16 + 12.4 * np.cos(a), 1.8 + 11 * np.sin(a), 3.2, 2.6), '#4f8f4a')
    for i, a in enumerate(np.linspace(176, 4, 8)):
        a = np.radians(a)
        _florecita(l, 16 + 12.6 * np.cos(a), 2.6 + 10.6 * np.sin(a), COLORES[i % 6])
    l.contorno()
    pon('collar_flores', 'frente', l, (16, 2))
    l = Lienzo(24, 17)
    pts = [(3, 3), (6.5, 6.5), (10.5, 9.5), (14.5, 11.5), (18.6, 10), (20, 5)]
    for x, y in pts:
        l.pon(l.elip(x, y, 3.2, 2.6), '#4f8f4a')
    for i, (x, y) in enumerate(pts):
        _florecita(l, x, y, COLORES[i % 6])
    l.contorno()
    pon('collar_flores', 'perfil', l, (9, 2))


def babero(pon):
    tela, som = '#fbf7ee', '#cfc7bb'
    LETRAS = ['.xx...........', '..............', 'x..x..x..x...x', 'xx.x.x.x.xx.xx', 'x.xx.xxx.x.x.x', 'x..x.x.x.x...x']
    l = Lienzo(24, 19)
    l.volumen(l.rect(2, 1, 22, 4), '#5fb0dc', '#3a7fae', None, (0, 1))
    m = l.caja(3, 2, 21, 18, 6) | l.rect(3, 2, 21, 9)
    l.volumen(m, tela, som, None, (1, 1))
    borde = m & ~(corre(m, 1, 0) & corre(m, -1, 0) & corre(m, 0, -1))
    l.pon(borde, '#5fb0dc')
    # ÑAM, y un tropezón de tomate.
    l.dibujo(5, 5, LETRAS, {'x': '#e0563f'})
    l.puntos([(9, 14), (10, 14), (10, 15), (14, 14)], '#e8902f')
    l.contorno()
    pon('babero', 'frente', l, (12, 2))
    l = Lienzo(19, 19)
    l.volumen(l.poli([(1, 1), (10, 1), (10, 4), (1, 3)]), '#5fb0dc', '#3a7fae')
    m = l.poli([(8, 1), (17, 1), (18, 7), (16.6, 14), (13, 17), (9.6, 13)])
    l.volumen(m, tela, som, None, (1, 1))
    l.pon(m & ~(corre(m, 1, 0) & corre(m, 0, -1)), '#5fb0dc')
    l.puntos([(13, 7), (14, 7), (13, 8), (14, 9), (15, 8), (13, 10)], '#e0563f')
    l.contorno()
    pon('babero', 'perfil', l, (7, 2))


def corbata(pon):
    az, az_s, az_l = '#2f7a6a', '#1d5048', '#5fb09a'

    def pala(l, pts, m0):
        m = l.poli(pts)
        l.volumen(m, az, az_s, None, (1, 0))
        for k in range(-20, 30, 4):
            l.pon(m & (np.abs(l.Y - l.X * 0.7 - k) < 0.7), ORO)
        l.volumen(m0, az_l, az, None, (1, 1))
    l = Lienzo(18, 19)
    l.volumen(l.poli([(1, 0.5), (9, 3), (6, 6)]) | l.poli([(17, 0.5), (9, 3), (12, 6)]), BLANCO, '#c9c4cc')
    pala(l, [(7.5, 5), (10.5, 5), (13, 14), (9, 18.4), (5, 14)], l.poli([(6, 1.6), (12, 1.6), (10.8, 6), (7.2, 6)]))
    l.contorno()
    pon('corbata', 'frente', l, (9, 1.5))
    l = Lienzo(18, 19)
    l.volumen(l.poli([(3, 0.5), (13, 1), (11, 6)]), BLANCO, '#c9c4cc')
    pala(l, [(11, 5), (14, 5), (16.6, 13), (14, 17.6), (11.4, 14)], l.poli([(10.4, 1.6), (15, 1.6), (14.4, 6), (11, 6)]))
    l.contorno()
    pon('corbata', 'perfil', l, (6, 1.5))


def panuelo_pirata(pon):
    neg, neg_s, neg_l = '#2e2a3a', '#1c1824', '#5c5670'
    CALAVERA = ['.wwwww.', 'wwwwwww', 'wkkwkkw', 'wkkwkkw', '.wwkww.', '..www..', '..w.w..']
    l = Lienzo(28, 17)
    m = l.caja(1, 1, 27, 5, 1.8) | l.poli([(3, 3), (25, 3), (14, 16.4)])
    l.volumen(m, neg, neg_s, neg_l)
    l.dibujo(10, 4, CALAVERA, {'w': '#f4efe2', 'k': neg_s})
    for x, y in ((4, 2), (7, 5), (20, 5), (23, 2)):
        l.punto(x, y, '#e0484e')
    l.contorno()
    pon('panuelo_pirata', 'frente', l, (14, 2))
    l = Lienzo(21, 16)
    m = l.caja(3, 1, 20, 5, 1.8) | l.poli([(9, 3), (20, 3), (16.4, 15)])
    # El nudo, en la nuca.
    l.volumen(l.poli([(4, 2), (0.6, 6), (3, 8.6), (6, 5)]), neg, neg_s)
    l.volumen(m, neg, neg_s, neg_l)
    l.dibujo(13, 5, ['.www', 'wwww', 'wkkw', '.www', '.w.w'], {'w': '#f4efe2', 'k': neg_s})
    l.puntos([(6, 2), (10, 3)], '#e0484e')
    l.contorno()
    pon('panuelo_pirata', 'perfil', l, (9, 2))


def bufanda_invierno(pon):
    c, s, h = '#39407c', '#262a58', '#6670b8'

    def tela(l, m):
        l.volumen(m, c, s, h, (0, 1))
        l.pon(m & (l.X.astype(int) % 6 == 1), '#8f98d8')
        l.pon(m & (l.Y.astype(int) % 6 == 3), '#8f98d8')
        l.pon(m & (l.X.astype(int) % 6 == 1) & (l.Y.astype(int) % 6 == 3), '#ffffff')
        l.pon(m & (l.X.astype(int) % 6 == 4) & (l.Y.astype(int) % 6 == 0), '#e0b04c')

    def flecos(l, x0, x1, y):
        for x in range(x0, x1, 2):
            l.rect(x, y, x + 1, y + 2, '#d8dcf4')
    l = Lienzo(32, 20)
    tela(l, l.poli([(8, 5), (14, 5), (13, 16), (7, 16)]))
    flecos(l, 7, 13, 16)
    tela(l, l.poli([(13, 5), (19, 5), (20, 13), (14, 13)]))
    flecos(l, 14, 20, 13)
    tela(l, l.caja(1, 1, 31, 7.6, 3))
    l.pon(l.rect(9, 7, 19, 8), s)
    l.contorno()
    pon('bufanda_invierno', 'frente', l, (16, 2.4))
    l = Lienzo(26, 20)
    tela(l, l.poli([(6, 5), (11, 6), (6, 16), (1, 13)]))
    l.puntos([(1, 14), (2, 15), (3, 16), (5, 17), (1, 15), (3, 17)], '#d8dcf4')
    tela(l, l.caja(3, 1, 25, 7.6, 3))
    l.contorno()
    pon('bufanda_invierno', 'perfil', l, (14, 2.4))


def medalla_campeon(pon):
    def cinta(l, pts, claro=True):
        m = l.poli(pts)
        l.volumen(m, '#d8434e', '#9c2a3c')
        return m

    def disco(l, cx, cy):
        l.volumen(l.elip(cx, cy, 5.2, 5.2), ORO, ORO_S, ORO_L)
        l.pon(l.elip(cx, cy, 3.6, 3.6), '#e8ae2e')
        l.dibujo(int(cx) - 1, int(cy) - 2, ['.x', 'xx', '.x', '.x', 'xxx'], {'x': '#fff6cf'})
    l = Lienzo(26, 21)
    for s in (-1, 1):
        l.volumen(l.poli([(13 + s * 12, 0.5), (13 + s * 7, 0.5), (13 - s * 1.5, 11), (13 + s * 2.5, 11)]), '#d8434e', '#9c2a3c')
        l.poli([(13 + s * 10.4, 0.5), (13 + s * 8.8, 0.5), (13 + s * 0, 11), (13 + s * 1.2, 11)], '#f6f2ea')
    disco(l, 13, 14.6)
    l.contorno()
    pon('medalla_campeon', 'frente', l, (13, 1.4))
    l = Lienzo(20, 21)
    l.volumen(l.poli([(1, 0.5), (6, 0.5), (15, 11), (11, 12)]), '#d8434e', '#9c2a3c')
    l.poli([(2.8, 0.5), (4.4, 0.5), (13.8, 11), (12.4, 11)], '#f6f2ea')
    disco(l, 13.4, 14.6)
    l.contorno()
    pon('medalla_campeon', 'perfil', l, (7, 1.4))


def collar_diamantes(pon):
    def gema(l, x, y, r):
        m = l.poli([(x - r, y - r * 0.35), (x - r * 0.55, y - r), (x + r * 0.55, y - r), (x + r, y - r * 0.35), (x, y + r * 1.15)])
        l.pon(m, '#a8e6fa')
        l.pon(m & (l.X > x), '#6cb8e4')
        l.pon(m & (l.Y < y - r * 0.3), '#f2fdff')
        l.punto(int(x - r * 0.4), int(y), '#ffffff')

    def brillo(l, x, y):
        l.puntos([(x, y - 1), (x, y + 1), (x - 1, y), (x + 1, y)], '#dff8ff')
        l.punto(x, y, '#ffffff')
    l = Lienzo(30, 19)
    for a in np.linspace(180, 0, 30):
        a = np.radians(a)
        l.rect(15 + 12.6 * np.cos(a) - 0.6, 1 + 7.6 * np.sin(a), 15 + 12.6 * np.cos(a) + 0.9, 3 + 7.6 * np.sin(a), PLATA)
    for a in (158, 133, 47, 22):
        a = np.radians(a)
        gema(l, 15 + 12.6 * np.cos(a), 3.6 + 7.6 * np.sin(a), 2.5)
    gema(l, 15, 12, 4.6)
    l.contorno('#2c3a68')
    brillo(l, 21, 14)
    brillo(l, 6, 12)
    pon('collar_diamantes', 'frente', l, (15, 1.5))
    l = Lienzo(22, 19)
    for t in np.linspace(0, 1, 24):
        x, y = 2 + 13 * t, 1.5 + 8 * t ** 1.4
        l.rect(x - 0.6, y, x + 0.9, y + 2, PLATA)
    l.rect(17, 1, 18, 8, PLATA)
    gema(l, 5, 4.4, 2.4)
    gema(l, 10, 7.4, 2.5)
    gema(l, 15.4, 12, 4.4)
    l.contorno('#2c3a68')
    brillo(l, 20, 16)
    pon('collar_diamantes', 'perfil', l, (8, 1.5))


# ------------------------------------------------------------------ espalda
# El ancla es la barbilla. El cuerpo tapa el centro: lo que cuenta es lo que
# asoma por los lados. De 0 a 19 por debajo del ancla está el suelo.

def mochila_escolar(pon):
    r, r_s, r_l = '#4a8fd8', '#2f62a0', '#8cc2f6'
    l = Lienzo(46, 25)
    for x0, x1 in ((1, 9), (37, 45)):
        l.volumen(l.caja(x0, 11, x1, 22, 2.5), '#f0b03c', '#b87a24', '#ffd884')
        l.rect(x0 + 1, 14, x1 - 1, 15, '#b87a24')
    l.volumen(l.caja(6, 1, 40, 24, 6), r, r_s, r_l)
    l.pon(l.caja(8, 3, 38, 12, 4), mezcla(r, r_l, 0.35))
    l.rect(8, 11, 38, 12, r_s)
    l.volumen(l.caja(14, 13, 32, 22, 2), '#f0b03c', '#b87a24', '#ffd884')
    l.rect(22, 10, 25, 16, '#f6f2ea')
    l.dibujo(11, 5, ['.x.', 'xxx', '.x.'], {'x': '#ffe27a'})
    l.contorno()
    pon('mochila_escolar', 'frente', l, (23, 8))
    l = Lienzo(26, 24)
    l.volumen(l.caja(6, 1, 22, 23, 5), r, r_s, r_l)
    l.pon(l.caja(8, 3, 21, 11, 3), mezcla(r, r_l, 0.35))
    l.volumen(l.caja(1, 10, 9, 22, 2.5), '#f0b03c', '#b87a24', '#ffd884')
    l.rect(2, 13, 8, 14, '#b87a24')
    l.volumen(l.rect(18, 4, 21, 20), '#2f3a5c', None, None)
    l.contorno()
    pon('mochila_escolar', 'perfil', l, (24, 5))


def lazo_gigante(pon):
    c, s, h = '#f05a88', '#b83462', '#ffa0bc'

    def lazada(l, cx, cy, d):
        """Un ojal del lazo hacia `d`, con su hueco."""
        m = l.poli([(cx, cy - 3), (cx + d * 14, cy - 12), (cx + d * 24, cy - 11), (cx + d * 26, cy), (cx + d * 23, cy + 8), (cx + d * 13, cy + 8), (cx, cy + 3)])
        l.volumen(m, c, s, h, (0, 2))
        l.pon(l.elip(cx + d * 17, cy - 2, 5, 3.6), s)
        for k in (0, 1):
            l.linea(cx + d * 3, cy + k * 2 - 1, cx + d * 10, cy - 4 + k * 7, s)
    l = Lienzo(60, 36)
    for d in (-1, 1):
        l.volumen(l.poli([(30, 14), (30 + d * 9, 17), (30 + d * 21, 34), (30 + d * 15, 32), (30 + d * 11, 35), (30, 20)]), c, s, h)
    for d in (-1, 1):
        lazada(l, 30, 14, d)
    l.volumen(l.caja(25, 9, 35, 20, 3), h, c, '#ffd0de')
    l.contorno()
    pon('lazo_gigante', 'frente', l, (30, 15))
    l = Lienzo(32, 36)
    l.volumen(l.poli([(27, 14), (18, 17), (8, 34), (14, 32), (18, 35), (29, 20)]), c, s, h)
    lazada(l, 28, 14, -1)
    l.volumen(l.caja(24, 9, 31, 20, 3), h, c, '#ffd0de')
    l.contorno()
    pon('lazo_gigante', 'perfil', l, (31, 15))


def flotador_patito(pon):
    c, s, h = '#ffd23f', '#d99a22', '#fff2a0'

    def cabeza(l, x, y, d=0):
        l.volumen(l.elip(x, y, 5.6, 5.4), c, s, h)
        if d:
            l.volumen(l.poli([(x + d * 4, y - 0.6), (x + d * 9.4, y + 1), (x + d * 4, y + 3.4)]), '#f08a2c', '#b85a1c')
            l.rect(x + d * 1, y - 2, x + d * 1 + 2, y, NEGRO)
            l.punto(x + d * 1, y - 2, '#ffffff')
        else:
            l.volumen(l.elip(x, y + 1.8, 3.4, 1.9), '#f08a2c', '#b85a1c')
            for q in (-3, 2):
                l.rect(x + q, y - 2, x + q + 1.6, y, NEGRO)
    # Va por delante del bicho: sólo la mitad del aro que da la cara.
    def tubo(l, cx, cy, rx, ry, r):
        m = np.zeros(l.X.shape, bool)
        for a in np.radians(np.linspace(0, 180, 60)):
            m |= l.elip(cx + rx * np.cos(a), cy + ry * np.sin(a), r, r)
        l.volumen(m, c, s, h, (0, 3), (0, 1))
    l = Lienzo(50, 23)
    tubo(l, 25, 9.5, 19, 7, 4.8)
    for x in (9, 41):
        l.volumen(l.elip(x, 13, 2.4, 1.6), '#fff6d0', '#e8c25a')
    cabeza(l, 25, 12)
    l.contorno()
    pon('flotador_patito', 'frente', l, (25, 4))
    l = Lienzo(48, 22)
    tubo(l, 20, 11, 14, 5, 4.8)
    l.volumen(l.poli([(4, 10), (0.6, 4), (8, 7)]), c, s, h)
    l.volumen(l.elip(17, 15, 6, 1.8), '#fff6d0', '#e8c25a')
    cabeza(l, 37, 8, 1)
    l.contorno()
    pon('flotador_patito', 'perfil', l, (24, 1))


def capa_lluvia(pon):
    c, s, h = '#f8cc34', '#c8921e', '#fff09a'
    l = Lienzo(54, 25)
    # La capucha, caída en los hombros.
    m = l.poli([(14, 2), (40, 2), (52, 21), (51, 23.4), (3, 23.4), (2, 21)])
    l.volumen(m, c, s, h, (2, 1))
    for x0, x1 in ((17, 11), (22, 19), (32, 35), (37, 43)):
        l.linea(x0, 7, x1, 21, s)
    l.pon(m & (l.Y > 21.4), '#f6f2ea')
    l.volumen(l.elip(27, 4, 18, 3.6), h, c, '#fffbd8', (0, 1))
    for x, y in ((8, 14), (46, 13), (13, 18), (42, 19), (6, 19)):
        l.puntos([(x, y), (x, y + 1)], '#8fd0f0')
    l.contorno()
    pon('capa_lluvia', 'frente', l, (27, 4))
    l = Lienzo(32, 27)
    m = l.poli([(17, 2), (26, 2), (25, 23), (24, 25), (2, 24), (1.4, 21), (6, 12)])
    l.volumen(m, c, s, h, (2, 1))
    for x0, x1 in ((17, 8), (21, 15)):
        l.linea(x0, 7, x1, 22, s)
    l.pon(m & (l.Y > 22), '#f6f2ea')
    l.volumen(l.elip(18, 5, 8, 4), h, c, '#fffbd8', (0, 1))
    for x, y in ((8, 14), (13, 18), (5, 19)):
        l.puntos([(x, y), (x, y + 1)], '#8fd0f0')
    l.contorno()
    pon('capa_lluvia', 'perfil', l, (23, 4))


def espada_madera(pon):
    mad, mad_s, mad_l = '#c8925a', '#8f5f36', '#ecc08a'

    def espada(l, cx, cy, grados, largo):
        """A la espalda, con el puño asomando por el hombro."""
        g = giro(cx, cy, grados)
        l.volumen(l.poli([g(-3, 6), g(3, 6), g(3, largo - 4), g(0, largo), g(-3, largo - 4)]), mad, mad_s, mad_l)
        a, b = g(0, 9), g(0, largo - 7)
        l.linea(*a, *b, mad_s)
        l.volumen(l.poli([g(-7, 3), g(7, 3), g(7, 6.4), g(-7, 6.4)]), '#8a5a3c', '#5c3a28', '#b8805a')
        l.volumen(l.poli([g(-1.8, -6), g(1.8, -6), g(1.8, 3), g(-1.8, 3)]), '#c0493f', '#8c322f', '#e0786c')
        x, y = g(0, -7)
        l.volumen(l.elip(x, y, 2.6, 2.6), '#8a5a3c', '#5c3a28', '#b8805a')
    l = Lienzo(56, 46)
    espada(l, 45, 10, 52, 47)
    l.contorno()
    pon('espada_madera', 'frente', l, (26, 23))
    l = Lienzo(30, 42)
    espada(l, 20, 10, 24, 32)
    l.contorno()
    pon('espada_madera', 'perfil', l, (27, 21))


def guitarra(pon):
    caja, caja_s, caja_l = '#d98a3c', '#9c5a24', '#f8bc74'

    def dibuja(l, cx, cy, grados):
        g = giro(cx, cy, grados)
        # Mástil y clavijero.
        l.volumen(l.poli([g(-1.9, -30), g(1.9, -30), g(1.9, 0), g(-1.9, 0)]), '#6b452e', '#452a1e', '#96643f')
        l.volumen(l.poli([g(-3.4, -37), g(3.4, -37), g(2.6, -29), g(-2.6, -29)]), '#8a5a3c', '#5c3a28', '#b8805a')
        for k in (-35, -32):
            for q in (-4.4, 4.4):
                x, y = g(q, k)
                l.rect(x - 1, y - 1, x + 1, y + 1, PLATA_L)
        a, b = g(0, 0), g(0, 11)
        m = l.elip(*a, 8, 8) | l.elip(*b, 10.5, 9.5)
        l.volumen(m, caja, caja_s, caja_l)
        l.pon(m & ~corre(m, -1, -1), '#7a4420')
        c = g(0, 3)
        l.elip(*c, 3.8, 3.8, '#f6e2b8')
        l.elip(*c, 2.9, 2.9, '#3a2218')
        p, q = g(-4, 13), g(4, 13)
        l.linea(*p, *q, '#452a1e', 2)
        for k in (-0.8, 0.8):
            u, v = g(k, -29), g(k, 12)
            l.linea(*u, *v, '#f2ead8')
    l = Lienzo(72, 42)
    dibuja(l, 25, 26, 70)
    l.contorno()
    pon('guitarra', 'frente', l, (37, 21))
    l = Lienzo(32, 48)
    dibuja(l, 13, 26, 14)
    l.contorno()
    pon('guitarra', 'perfil', l, (28, 24))


def _alas(id_, pon, w, h, ancla, ala, contorno):
    """Un ala a cada lado; de perfil, sólo la de atrás."""
    l = Lienzo(w, h)
    ala(l)
    l.contorno(contorno)
    izq = l.a.copy()
    dos = Lienzo(w, h)
    dos.a = izq.copy()
    esp = izq[:, ::-1]
    m = (esp[..., 3] > 0) & (dos.a[..., 3] == 0)
    dos.a[m] = esp[m]
    pon(id_, 'frente', dos, ancla)
    mitad = Lienzo(w // 2 + 2, h)
    mitad.a = izq[:, :w // 2 + 2]
    pon(id_, 'perfil', mitad, (w // 2, ancla[1]))


def alas_mariposa(pon):
    def ala(l):
        x0 = 32
        sup = l.poli([(x0, 21), (25, 10), (15, 2), (5, 1), (1, 7), (3, 16), (11, 22), (22, 24)])
        inf = l.poli([(x0, 21), (20, 24), (9, 26), (7, 33), (12, 38), (20, 37), (27, 30)])
        for m, a, b, c in ((inf, '#8a5ae0', '#5c38a8', '#b894ff'), (sup, '#3fa8e8', '#2470b8', '#8fdcff')):
            l.volumen(m, a, b, c)
            borde = m & ~(corre(m, 2, 0) & corre(m, -2, 0) & corre(m, 0, 2) & corre(m, 0, -2))
            l.pon(borde, '#241c40')
        for x, y, r in ((9, 9, 3.6), (18, 13, 2.8)):
            l.pon(sup & l.elip(x, y, r, r), '#ffd75a')
            l.pon(sup & l.elip(x, y, r - 1.7, r - 1.7), '#f0702c')
        l.pon(inf & l.elip(15, 31, 3.2, 2.8), '#ff9ad0')
        for x, y in ((4, 4), (4, 12), (9, 20), (15, 3), (10, 35), (18, 36)):
            l.punto(x, y, '#f4f1ff')
        l.linea(30, 20, 22, 15, '#241c40')
        l.linea(29, 23, 21, 28, '#241c40')
    _alas('alas_mariposa', pon, 64, 40, (32, 23), ala, CONTORNO)


def alas_dragon(pon):
    def ala(l):
        x0 = 34
        # La membrana, entre dedo y dedo, y el borde en picos.
        m = l.poli([(x0, 24), (24, 9), (10, 3), (1, 13), (6, 14), (4, 24), (11, 21), (12, 31), (19, 25), (24, 32), (28, 25)])
        l.volumen(m, '#c83a34', '#8c2430', '#f07050', (0, 2))
        l.pon(m & (l.Y > 16) & ((l.X.astype(int) + l.Y.astype(int)) % 5 == 0), '#a82e32')
        hueso, luz = '#4a2440', '#7a4468'
        for x, y in ((2, 13), (5, 23), (12, 30), (24, 31)):
            l.linea(23, 9, x, y, hueso)
        l.linea(x0 - 1, 23, 24, 9, hueso, 3)
        l.linea(24, 8, 10, 2, hueso, 2)
        l.linea(x0 - 2, 22, 24, 8, luz)
        l.linea(22, 8, 11, 3, luz)
        # La garra del codo y las puntas.
        l.volumen(l.poli([(22, 8), (25, 1), (27, 8)]), '#f3e3c0', '#c4a878')
        for x, y in ((1, 13), (4, 24), (12, 31), (24, 32)):
            l.punto(x, y, '#f3e3c0')
    _alas('alas_dragon', pon, 68, 36, (34, 25), ala, CONTORNO)


TODOS = [
    cinta_deportiva, gorro_lana, flor_cabeza, visera_playa, sombrero_paja, auriculares_gamer, sombrero_mago, corona_cristal,
    gafas_redondas, gafas_corazon, antifaz_heroe, gafas_buceo, gafas_aviador, gafas_neon, visor_futurista, gafas_estrella,
    collar_cascabel, collar_flores, babero, corbata, panuelo_pirata, bufanda_invierno, medalla_campeon, collar_diamantes,
    mochila_escolar, lazo_gigante, flotador_patito, capa_lluvia, espada_madera, guitarra, alas_mariposa, alas_dragon,
]


def dibujar(registrar):
    def pon(id_, vista, l, ancla, apunta_der=False):
        nombre = id_ + ('.png' if vista == 'frente' else '_lado.png')
        # Si se apoya en un punto de fuera del dibujo, se le hace sitio.
        x, y = (max(0, int(np.ceil(0.5 - v))) for v in ancla)
        if x or y:
            l.a = np.pad(l.a, ((y, 0), (x, 0), (0, 0)))
            ancla = (ancla[0] + x, ancla[1] + y)
        registrar(id_, vista, nombre, l.a, ancla, apunta_der=apunta_der)
    for f in TODOS:
        f(pon)
