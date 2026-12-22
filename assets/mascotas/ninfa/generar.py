"""Genera las 20 spritesheets de la ninfa (6 frames de 128x128, 768x128 en total).

El esqueleto y la cara son de ../comun.py, y las poses, del panda. Aquí, la
paleta y los dibujos: cresta de plumas, alas grises con blanco, pico, patas de tres dedos y una espiga.
Uso:  python generar.py [flaco enclenque obeso]
"""
import os
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(AQUI))
import comun as c  # noqa: E402

g = c.cargar_panda()
C, ell, cap = g.C, g.ell, g.cap
sup, pol, suave, union, corte, girar, gota = c.sup, c.pol, c.suave, c.union, c.corte, c.girar, c.gota

# ---------------------------------------------------------------- paleta
OUT = C(46, 28, 22)
AMARILLO = C(254, 224, 128)
AMARILLO_SH = C(244, 196, 96)
AMARILLO_HI = C(255, 238, 172)
ALA = C(160, 158, 188)
ALA_SH = C(116, 114, 150)
ALA_HI = C(190, 188, 212)
ALA_FAR = C(102, 100, 136)
CREMA = C(255, 246, 230)
CREMA_SH = C(238, 220, 206)
EYE = C(18, 14, 20)
EYE_HI = C(76, 62, 88)
LID = C(96, 66, 40)
PICO = C(246, 162, 70)
PICO_HI = C(255, 200, 118)
PICO_SH = C(222, 122, 44)
PICO_OUT = C(82, 30, 16)
PATA = C(248, 160, 66)
PATA_SH = C(218, 118, 42)
GRANO = C(236, 190, 90)
GRANO_SH = C(200, 146, 58)
TALLO = C(134, 170, 82)

BOCAS = c.bocas_de_pico(c.PICO_CURVO)
BOCAS_LADO = {
    'w':    ["QQQ..", "QHNQ.", "QNNNQ", "QMNNQ", ".QMNQ", "..QQ."],
    'pant': ["QQQ..", "QHNQ.", "QNNNQ", "QRRNQ", "QMRNQ", ".QMQ.", "..Q.."],
}
GLIFOS = {'N': PICO, 'H': PICO_HI, 'M': PICO_SH, 'Q': PICO_OUT, 'F': GRANO, 'f': GRANO_SH, 'd': TALLO}
BURBUJA = ["...wwwwwww...", ".wwwwwwwwFww.", ".wwwwwwFfFww.", "wwwwwwFFfFwww", "wwwwwFfFFwwww",
           "wwwwFFfFwwwww", "wwwwfFFwwwwww", "wwwwdfwwwwwww", ".wwdwwwwwwww.", ".wwdwwwwwwww.",
           "...wwwwwww..."]
ESQ = dict(ojo_x=9.8, ojo_y=27.0, boca_y=26.6, craneo=8.0, ancho=41.0, ceja_y=19.6, rubor_x=15.0,
           lado_ojo=(40.5, 26.6), lado_boca=(51.8, 25.6))

CRESTA = pol((21, 11), (28, 7.5), (33.5, 3), (37, 0.6), (38, 4.2), (41.5, 2.4), (41.8, 5.8), (45, 5.6), (44, 9), (46, 13), (32, 14))


def ala(L, h, m, col, sombra, hi):
    """El ala, con el borde de las plumas en blanco."""
    a = L.pieza(L.Qg, union(gota(*h, *m, 4.6, 3.3)), col, shade=sombra, hi=hi, sh=(0.7, 1.1), ho=(0.8, 1.1))
    L.dentro(L.Qg, a, ell(m[0], m[1] + 0.6, 3.6, 2.6), CREMA)
    L.dentro(L.Qg, a, ell(m[0], m[1] + 3.0, 2.4, 1.3), sombra if sombra is not None else col)


# ---------------------------------------------------------------- de frente
def detras(L):
    f = suave((40, 50), (48, 51.5), (56, 55.5), (55, 58.5), (46, 59.5), (38, 58), veces=1)
    m = L.pieza(L.Qc, girar(f, L.meneo * 0.8, (41, 55)), ALA_SH)
    L.dentro(L.Qc, m, girar(cap(42, 55.6, 55, 57, 0.6), L.meneo * 0.8, (41, 55)), ALA_FAR)


def piernas(L):
    for cx, (dx, dy) in ((24.8, L.p['ll']), (39.2, L.p['rl'])):
        x, y = cx + dx, 58.4 + dy
        f = union(ell(x, y - 0.6, 3.6, 2.4), ell(x - 4, y + 1.6, 2.1, 1.9), ell(x, y + 2.0, 2.0, 1.7), ell(x + 4, y + 1.6, 2.1, 1.9))
        L.pieza(L.Qg, f, PATA, shade=PATA_SH, sh=(0.0, 1.1))


def cuerpo(L):
    L.tripa(sup(32, 47, 14.8, 12.2, 2.2), sup(32, 47.6, 11.6, 11.0, 2.3), ALA_SH, ALA_FAR, CREMA, CREMA_SH)


def brazo(L, h, m, lado):
    ala(L, h, m, ALA, ALA_SH, ALA_HI)


def cabeza(L):
    Q = L.Qh
    L.pieza(Q, girar(CRESTA, L.meneo * 0.45, (33, 12)), AMARILLO, shade=AMARILLO_SH)
    m = L.craneo(sup(32, 24.2, 20.2, 16.2), AMARILLO, CREMA_SH, hi=AMARILLO_HI)
    abajo = union(ell(20, 34, 9.5, 7.4), ell(44, 34, 9.5, 7.4), sup(32, 35, 15, 8), pol((25, 31), (32, 17.5), (39, 31)))
    L.dentro(Q, m, abajo, CREMA)
    L.pieza(Q, corte(girar(CRESTA, L.meneo * 0.45, (33, 12)), lambda x, y: y < 11), AMARILLO, outline=False)
    for a, b in (((36.6, 8.4), (37.8, 5.0)), ((40.2, 9.4), (41.6, 6.8))):
        L.dentro(Q, girar(CRESTA, L.meneo * 0.45, (33, 12))(*Q), girar(cap(*a, *b, 0.6), L.meneo * 0.45, (33, 12)), OUT)


def comida(cv, Q, cx, cy):
    g.part(cv, Q, cap(cx - 2, cy + 3, cx - 5, cy + 7, 0.8), TALLO)
    m = g.part(cv, Q, ell(cx + 0.8, cy - 0.8, 5.8, 2.9, -52), GRANO)
    qx, qy = Q
    cv[m & ((np.floor(qx * 0.85) + np.floor(qy * 0.85)) % 3 == 0)] = GRANO_SH


# ---------------------------------------------------------------- de perfil
def lado_detras(L):
    f = suave((22, 49), (12, 53), (4.5, 57.5), (6, 60), (16, 59.5), (25, 57), veces=1)
    m = L.pieza(L.Qc, girar(f, L.meneo * 0.7, (22, 54)), ALA_SH)
    L.dentro(L.Qc, m, girar(cap(7, 58.4, 22, 55, 0.6), L.meneo * 0.7, (22, 54)), ALA_FAR)


def lado_brazo(L, h, m, lejos):
    if lejos:
        L.pieza(L.Qg, gota(*h, *m, 4.2, 2.8), ALA_FAR)
    else:
        ala(L, (h[0] - 3, h[1]), (m[0] - 2, m[1]), ALA, ALA_SH, ALA_HI)


def lado_pierna(L, x, pie, lejos):
    f = union(cap(x, 56, *pie, 1.7), ell(pie[0] + 3, pie[1] + 1.6, 2.4, 1.7), ell(pie[0], pie[1] + 1.8, 2.2, 1.6), ell(pie[0] - 3, pie[1] + 1.6, 1.9, 1.5))
    L.pieza(L.Qg, f, PATA_SH if lejos else PATA)


def lado_cuerpo(L):
    m = L.pieza(L.Qg, sup(31, 47.3, 13.0, 11.2, 2.2), ALA_SH, shade=ALA_FAR)
    L.dentro(L.Qg, m, ell(38.5, 48.5, 8.2, 10), CREMA)


def lado_cabeza(L):
    Q = L.Qh
    f = pol((20, 13), (15, 5.5), (19.5, 6), (18.5, 1.8), (24, 3.2), (25.5, 0.8), (32, 4), (40, 9), (40, 14))
    f = girar(f, -L.meneo * 0.45, (30, 11))
    L.pieza(Q, f, AMARILLO, shade=AMARILLO_SH)
    m = L.pieza(Q, sup(32.5, 24.2, 18.8, 16.2), AMARILLO, hi=AMARILLO_HI)
    L.dentro(Q, m, union(ell(41, 34, 12, 7.6), ell(47, 28, 5.6, 7)), CREMA)
    L.pieza(Q, corte(f, lambda x, y: y < 11), AMARILLO, outline=False)

ZONAS_COLOR = {
    'principal': ['AMARILLO', 'AMARILLO_SH', 'AMARILLO_HI', 'OUT'],
    'secundario': ['ALA', 'ALA_SH', 'ALA_HI', 'ALA_FAR'],
    'ojos': ['EYE', 'EYE_HI', 'LID'],
}
c.montar(g, globals(), 'ninfa', ZONAS_COLOR, BURBUJA, GLIFOS)

if __name__ == '__main__':
    c.principal(g, globals(), 'ninfa', 'Ninfa', sys.argv[1:])
