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
import posturas  # noqa: E402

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

# ---------------------------------------------------------------- dormir y correr
PALO = C(168, 116, 76)
PALO_SH = C(130, 84, 54)
PALO_OUT = C(78, 46, 32)


def cama(cv, Q):
    """El palo en el que se posa."""
    f = cap(3, 60, 61, 60, 2.2)
    m = f(*Q)
    cv[g.dil(m) & ~m] = PALO_OUT
    cv[m] = PALO
    cv[m & (Q[1] > 60.6)] = PALO_SH
    for x in (10, 21, 45, 55):
        cv[m & cap(x, 59.4, x + 3, 59.4, 0.5)(*Q)] = PALO_SH


def dormir(L):
    """Posada a una pata, ahuecada, con el pico entre las plumas."""
    b = L.b
    L.de_pie(0, 1.08 + 0.03 * b, 0.97 + 0.02 * b, -3)
    detras(L)
    cama(L.cv, L.Q)
    L.pieza(L.Q, union(cap(33, 52, 33, 57, 1.6), ell(29, 58.6, 2.2, 1.9), ell(33, 59.2, 2.1, 1.9), ell(37, 58.6, 2.2, 1.9)),
            PATA, shade=PATA_SH, sh=(0.0, 1.1))
    cuerpo(L)
    ala(L, (43.5, 42), (46, 49), ALA, ALA_SH, ALA_HI)
    L.meneo = 34 - 24 * L.alza  # la cresta, agachada
    L.cara(-2, 4.5 - b, -9)
    ala(L, (19.5, 44), (17.5, 50) if L.alza >= 1 else (27.5, 37.6 - b), ALA, ALA_SH, ALA_HI)


ALETEO = (-62, -30, 14, 48, 26, -22)


def pluma(L, Q, eje, a, largo, col, sombra, hi, punta):
    """Un ala abierta, con las plumas de la punta en blanco."""
    x, y = eje
    f = suave((x + 5, y - 3), (x + 4, y + 5), (x - 4, y + largo * 0.62), (x - 12, y + largo), (x - 13, y + largo * 0.72),
              (x - 10, y + largo * 0.3), (x - 4, y - 3), veces=2)
    m = L.pieza(Q, girar(f, a, eje), col, shade=sombra, hi=hi, sh=(0.7, 1.1), ho=(0.8, 1.1))
    L.dentro(Q, m, girar(lambda qx, qy: qy > y + largo * 0.62, a, eje), punta)
    return m


def correr(L):
    """Para ir deprisa, vuela."""
    Q = L.Q
    a = ALETEO[L.i] * (0.6 + 0.4 * L.mover)
    alto = 8.8 * L.gordura
    y = 42 + (2.4, 1.2, -1.2, -2.4, -1.2, 1.2)[L.i] - 4 * (L.mover - 0.6)
    pluma(L, Q, (29, y - 4), a + 100 if a < 0 else a + 40, 19, ALA_FAR, None, None, CREMA_SH)
    f = suave((12, y - 5), (2, y - 3), (-7, y + 1), (-6, y + 4), (3, y + 4), (12, y + 5), veces=1)
    m = L.pieza(Q, f, ALA_SH)
    L.dentro(Q, m, cap(-6, y + 2, 12, y, 0.6), ALA_FAR)
    for x in (13, 18):
        L.pieza(Q, union(gota(x + 3, y + alto - 3, x - 3, y + alto + 1.5, 1.8, 1.4), ell(x - 4.6, y + alto + 1.6, 2.6, 1.5)), PATA)
    b = L.pieza(Q, girar(sup(23, y, 16, alto, 2.2), -8, (23, y)), ALA_SH, shade=ALA_FAR)
    L.dentro(Q, b, ell(28, y + 4, 14, alto * 0.75, -8), CREMA)
    L.costillas(b, 24, y + 2, CREMA_SH)
    L.meneo = 40
    L.perfil(11, y - 38, -2)
    pluma(L, Q, (26, y - 3), a + 60, 21, ALA, ALA_SH, ALA_HI, CREMA)


def correr_frente(L):
    Q = L.Q
    a = ALETEO[L.i]
    y = (2.4, 1.2, -1.2, -2.4, -1.2, 1.2)[L.i] - 5
    qx, qy = Q
    for espejado in (False, True):
        ej = ((64 - qx) if espejado else qx, qy)
        pluma(L, ej, (22, 42 + y), 60 + a * 0.8, 20, ALA, ALA_SH, ALA_HI, CREMA)
    L.de_pie(0, 1, 1, y)
    L.p['ll'], L.p['rl'] = (3, -2), (-3, -2)
    piernas(L)
    cuerpo(L)
    L.meneo = 20
    L.cara(0, 2 + y, 0)

def nuca(L):
    """La cabeza por detrás, con la cresta levantada."""
    Q = L.Qh
    L.pieza(Q, girar(CRESTA, L.meneo * 0.45, (33, 12)), AMARILLO, shade=AMARILLO_SH)
    L.pieza(Q, sup(32, 24.2, 20.2, 16.2), AMARILLO, shade=AMARILLO_SH, hi=AMARILLO_HI)
    L.pieza(Q, corte(girar(CRESTA, L.meneo * 0.45, (33, 12)), lambda x, y: y < 11), AMARILLO, outline=False)
    for a, b in (((36.6, 8.4), (37.8, 5.0)), ((40.2, 9.4), (41.6, 6.8))):
        L.dentro(Q, girar(CRESTA, L.meneo * 0.45, (33, 12))(*Q), girar(cap(*a, *b, 0.6), L.meneo * 0.45, (33, 12)), OUT)


def correr_espalda(L):
    """Se va volando, con el abanico de la cola abierto."""
    Q = L.Q
    a = ALETEO[L.i]
    y = (2.4, 1.2, -1.2, -2.4, -1.2, 1.2)[L.i] - 5
    ancho = 14 * L.gordura
    qx, qy = Q
    L.meneo = 20
    L.nuca(0, 3 + y, 0)
    m = L.pieza(Q, sup(32, 47 + y, ancho, 11, 2.2), ALA_SH, shade=ALA_FAR)
    L.costillas(m, 27, 45 + y, ALA_FAR, n=4)
    for espejado in (False, True):
        ej = ((64 - qx) if espejado else qx, qy)
        pluma(L, ej, (23, 43 + y), 60 + a * 0.8, 20, ALA, ALA_SH, ALA_HI, CREMA)
    for k in (-1, 1):
        L.pieza(Q, ell(32 + k * 6.5, 57.5 + y, 2.6, 2.2), PATA)
    f = suave((28, 50 + y), (36, 50 + y), (41, 62 + y), (36, 65 + y), (32, 66 + y), (28, 65 + y), (23, 62 + y), veces=1)
    m = L.pieza(Q, f, ALA, shade=ALA_SH)
    for d in (-4, 0, 4):
        L.dentro(Q, m, cap(32 + d * 0.4, 53 + y, 32 + d, 65 + y, 0.6), ALA_FAR)


def de_lado(L, giro=0.0, baja=0.0, cabeza=(0, 0), rot=0.0, ala=(29, 50)):
    """Posada y de perfil."""
    L.de_pie(giro, 1.04, 1 - baja)
    f = suave((22, 49), (12, 53), (4.5, 57.5), (6, 60), (16, 59.5), (25, 57), veces=1)
    L.pieza(L.Qc, girar(f, 4 * posturas.onda(L), (22, 54)), ALA_SH)
    qg = L.Qg
    L.Qg = L.Q
    lado_pierna(L, 34, (34, 58.6), True)
    lado_pierna(L, 28, (28, 58.6), False)
    L.Qg = qg
    lado_cuerpo(L)
    L.perfil(*cabeza, rot)
    lado_brazo(L, (33, 42.5), ala, False)


def sentarse(L):
    """Posada y ahuecada, con la cresta a medio subir."""
    b = posturas.RESPIRA[L.i]
    L.meneo = 16 - 10 * (L.i in (2, 3))
    de_lado(L, 0, 0.1 - 0.02 * b, (0, 4 - b), 0, (29, 51 + b))


def olfatear(L):
    """Picotea el suelo."""
    h = (0, 4, 8, 3, 8, 2)[L.i] * (0.4 + 0.6 * L.mover)
    L.meneo = 30
    de_lado(L, 12 + h, 0.05, (7 + h * 0.3, 6 + h * 0.7), 5 + h, (24, 48 - h * 0.4))


def acicalarse(L):
    """Se peina el ala por dentro."""
    s = posturas.onda(L) * L.mover
    L.de_pie(0, 1.04, 0.97)
    detras(L)
    piernas(L)
    cuerpo(L)
    ala(L, (19.5, 43), (17, 51), ALA, ALA_SH, ALA_HI)
    ala(L, (44, 42), (57, 38 + 2 * s), ALA, ALA_SH, ALA_HI)
    L.meneo = 26
    L.cara(4, 6 + 1.6 * s, 7 + 1.5 * s)


def cadaver(L):
    """Caída del palo, con las alas abiertas y las plumas aún bajando."""
    Q = L.Q
    alto = 9.0 * L.gordura
    y = 61 - alto
    t = 3 * L.tic
    f = suave((52, y + 1), (60, y + 3), (67, 58), (66, 61), (57, 61.4), (50, 60), veces=1)
    L.pieza(Q, f, ALA_SH, shade=ALA_FAR)
    for x, dx in ((50, 0), (45, t)):
        L.pieza(Q, union(gota(x, y - alto + 3, x + 1 + dx * 0.6, y - alto - 6, 1.7, 1.4), ell(x - 0.8 + dx, y - alto - 7.4, 1.5, 2.2, -25),
                         ell(x + 3 + dx, y - alto - 7.4, 1.5, 2.2, 25)), PATA)
    m = L.pieza(Q, sup(41, y, 16, alto, 2.2), ALA_SH, shade=ALA_FAR)
    L.dentro(Q, m, ell(41, y - alto * 0.5, 14, alto * 0.95), CREMA)
    L.costillas(m, 38, y - alto * 0.4, CREMA_SH)
    L.meneo = 26
    L.cara(-11, 15.5, -74)
    pluma(L, Q, (37, y - 1), -92 + t, 15, ALA, ALA_SH, ALA_HI, CREMA)
    for k, (x, alto0) in enumerate(((42, 0), (57, 3))):
        fase = (L.i + alto0) % 6
        L.pieza(Q, ell(x + 2.5 * c.math.sin(fase * 1.9), 9 + fase * 3.6, 2.8, 1.2, 30 if fase % 2 else -30), ALA_HI if k else CREMA)



ZONAS_COLOR = {
    'principal': ['AMARILLO', 'AMARILLO_SH', 'AMARILLO_HI', 'OUT'],
    'secundario': ['ALA', 'ALA_SH', 'ALA_HI', 'ALA_FAR'],
    'ojos': ['EYE', 'EYE_HI', 'LID'],
}
c.montar(g, globals(), 'ninfa', ZONAS_COLOR, BURBUJA, GLIFOS)

g.ANIMS['stretch'] = [dict(p) for p in posturas.ESTIRON_DE_PIE]  # con las alas en alto

if __name__ == '__main__':
    c.principal(g, globals(), 'ninfa', 'Ninfa', sys.argv[1:])
