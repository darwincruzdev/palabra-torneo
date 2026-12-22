"""Genera las 20 spritesheets de la tortuga (6 frames de 128x128, 768x128 en total).

El esqueleto y la cara son de ../comun.py, y las poses, del panda. Aquí, la
paleta y los dibujos: cabeza redonda con lunares, peto de placas, caparazón a la espalda y una hoja.
Uso:  python generar.py [flaco enclenque obeso]
"""
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(AQUI))
import comun as c  # noqa: E402
import posturas  # noqa: E402

g = c.cargar_panda()
C, ell, cap = g.C, g.ell, g.cap
sup, union, corte, girar, gota = c.sup, c.union, c.corte, c.girar, c.gota

# ---------------------------------------------------------------- paleta
OUT = C(26, 34, 20)
PIEL = C(192, 216, 124)
PIEL_SH = C(156, 188, 96)
PIEL_HI = C(212, 232, 152)
PIEL_FAR = C(134, 166, 82)
LUNAR = C(146, 184, 92)
PETO = C(254, 234, 186)
PETO_SH = C(242, 212, 160)
PLACA = C(230, 192, 138)
EYE = C(18, 16, 22)
EYE_HI = C(78, 62, 84)
LID = C(60, 80, 40)
CAPARAZON = C(178, 100, 66)
CAPARAZON_SH = C(134, 70, 48)
CAPARAZON_HI = C(208, 132, 92)
HOJA = C(104, 190, 92)
HOJA_SH = C(70, 150, 72)
NERVIO = C(176, 226, 150)

BOCAS = c.bocas_sin_nariz(["X....X", ".X..X.", "..XX.."])
BOCAS_LADO = {'w': ["....X", "X..X.", ".XX.."], 'pant': ["....X", "XXXX.", ".RRR.", "..R.."]}
GLIFOS = {'F': HOJA, 'f': HOJA_SH, 'd': NERVIO}
BURBUJA = ["...wwwwwww...", ".wwwwwwwwwww.", ".wwwwwwFFFFw.", "wwwwwFFFFdFww", "wwwwFFFFdFFww",
           "wwwFFFFdFFFww", "wwwFFFdFFFwww", "wwwFFdFFFwwww", ".wwFdFFwwwww.", ".wwfwwwwwwww.",
           "...wwwwwww..."]
ESQ = dict(ojo_x=10.4, ojo_y=26.0, boca_y=30.0, craneo=7.0, ancho=42.5, ceja_y=18.4, lado_boca=(49.0, 29.6))


# ---------------------------------------------------------------- de frente
def detras(L):
    m = L.pieza(L.Qg, sup(34.5, 47, 17.5, 12.6, 2.2), CAPARAZON, shade=CAPARAZON_SH, hi=CAPARAZON_HI)
    for y in (42.5, 49):
        L.dentro(L.Qg, m, cap(46, y, 54, y + 1.2, 0.6), CAPARAZON_SH)


def piernas(L):
    L.pies(PIEL, LUNAR, hi=PIEL_HI)


def cuerpo(L):
    peto = sup(32, 48.4, 10.4, 10.2, 2.8)
    m = L.tripa(sup(32, 47.5, 13.6, 11.8, 2.2), peto, PIEL_SH, PIEL_FAR, PETO, PETO_SH)
    dentro = m & peto(*L.Qg)
    for f in (cap(32, 38, 32, 60, 0.6), cap(20, 45.4, 44, 45.4, 0.6), cap(20, 52, 44, 52, 0.6)):
        L.dentro(L.Qg, dentro, f, PLACA)
    g.ribs(L.cv, L.Qg, L.barriga, PLACA)


def brazo(L, h, m, lado):
    b = L.pieza(L.Qg, cap(*h, *m, 3.8), PIEL, shade=PIEL_SH, hi=PIEL_HI, sh=(0.7, 1.0), ho=(0.8, 1.1))
    L.dentro(L.Qg, b, ell(h[0] * .6 + m[0] * .4, h[1] * .6 + m[1] * .4, 1.5, 1.5), LUNAR)


def cabeza(L):
    m = L.craneo(sup(32, 23.6, 21.2, 16.6, 2.3), PIEL, PETO_SH, shade=PIEL_SH, hi=PIEL_HI)
    for x, y in ((27.4, 9.8), (36.6, 9.8), (32, 13.6)):
        L.dentro(L.Qh, m, ell(x, y, 2.1, 1.8), LUNAR)


def comida(cv, Q, cx, cy):
    g.part(cv, Q, cap(cx - 3, cy + 3, cx - 5.6, cy + 5.6, 0.7), HOJA_SH)
    m = g.part(cv, Q, ell(cx + 0.6, cy - 0.6, 6.2, 3.8, -42), HOJA, shade=HOJA_SH)
    cv[m & cap(cx - 3.4, cy + 3.4, cx + 4, cy - 4, 0.6)(*Q)] = NERVIO


# ---------------------------------------------------------------- de perfil
def lado_detras(L):
    L.pieza(L.Qc, girar(gota(20, 57, 13, 58.4, 2.6, 1.0), L.meneo, (20, 57)), PIEL)


def lado_brazo(L, h, m, lejos):
    L.pieza(L.Qg, cap(h[0] + 3, h[1], m[0] + 3, m[1], 3.4), PIEL_FAR if lejos else PIEL, hi=None if lejos else PIEL_HI)


def lado_pierna(L, x, pie, lejos):
    L.pieza(L.Qg, union(cap(x, 55, *pie, 3.7), ell(pie[0] + 1, pie[1] + 0.8, 4.6, 3)), PIEL_FAR if lejos else PIEL, hi=None if lejos else PIEL_HI)


def lado_cuerpo(L):
    Q = L.Qg
    L.pieza(Q, sup(34, 47.5, 11, 10.8, 2.2), PETO, shade=PETO_SH)
    f = corte(sup(25.5, 47, 14.5, 12.4, 2.2), lambda x, y: x < 34.5 + (y - 47) * 0.12)
    m = L.pieza(Q, f, CAPARAZON, shade=CAPARAZON_SH, hi=CAPARAZON_HI)
    for l in (cap(12, 46, 34, 46, 0.6), cap(20, 36, 18.5, 46, 0.6), cap(28, 35, 27.5, 46, 0.6), cap(23.5, 46, 22.5, 60, 0.6)):
        L.dentro(Q, m, l, CAPARAZON_SH)


def lado_cabeza(L):
    m = L.pieza(L.Qh, union(sup(32.5, 23.8, 18.8, 16.4, 2.3), ell(46.5, 29.5, 6.6, 6.2)), PIEL, shade=PIEL_SH, hi=PIEL_HI)
    for x, y in ((24, 12), (31, 10), (26, 17)):
        L.dentro(L.Qh, m, ell(x, y, 2.1, 1.8), LUNAR)

# ---------------------------------------------------------------- dormir y correr
HUECO = C(70, 40, 34)


def placas(L, Q, m, x, y, rx, ry):
    """Las placas del caparazón: una fila en medio y las de los lados."""
    for f in (cap(x - rx, y + ry * 0.35, x + rx, y + ry * 0.35, 0.6), cap(x - rx * 0.42, y - ry, x - rx * 0.30, y + ry * 0.35, 0.6),
              cap(x + rx * 0.42, y - ry, x + rx * 0.30, y + ry * 0.35, 0.6), cap(x, y + ry * 0.35, x, y + ry, 0.6),
              cap(x - rx * 0.62, y + ry * 0.35, x - rx * 0.66, y + ry, 0.6), cap(x + rx * 0.62, y + ry * 0.35, x + rx * 0.66, y + ry, 0.6)):
        L.dentro(Q, m, f, CAPARAZON_SH)


def dormir(L):
    """Se mete en el caparazón: por el hueco sólo asoma la cara dormida."""
    Q, b = L.Qb, L.b
    fuera = L.alza  # lo que le falta por meterse
    for s in (-1, 1):
        L.pieza(L.Q, ell(32 + s * (17 + 5 * fuera), 58.6, 5.6, 3.0), PIEL, hi=PIEL_HI)
    casa = L.pieza(Q, sup(32, 46.5, 27, 15.5, 2.3), CAPARAZON, shade=CAPARAZON_SH, hi=CAPARAZON_HI)
    placas(L, Q, casa, 32, 44, 27, 14)
    L.pieza(Q, corte(sup(32, 47.5, 28.5, 13.5, 2.6), lambda x, y: y > 54), PETO, shade=PETO_SH, sh=(0, 1.6))
    boca = L.pieza(L.Q, sup(32, 48.5 - b * 0.6, 16.5, 10.6, 2.3), HUECO)
    if fuera >= 1:
        L.cara(0, 15, 0, 0.9)
        return
    antes, L.cv = L.cv, L.cv * 0
    L.cara(0, 20.4 + 5 * fuera - b * 0.4, 0, 0.72 + 0.1 * fuera)
    dentro, L.cv = L.cv, antes
    m = boca & (dentro[..., 3] > 0)
    L.cv[m] = dentro[m]
    mx, my = L.A['m']
    L.A['m'] = (mx + 2, my - 4)  # la burbuja, que no se salga por abajo


def correr(L):
    """A cuatro patas y con todo el empeño del mundo, que tampoco es mucho."""
    def cola(L, x, y):
        L.pieza(L.Q, gota(x + 2, y + 9, x - 4, y + 11, 2.4, 0.9), PIEL)

    def concha(L, m, cx, cy, rx, ry):
        placas(L, L.Q, m, cx, cy - 1, rx, ry)
        L.dentro(L.Q, m, lambda x, y: y > cy + ry * 0.62, PETO)
        L.dentro(L.Q, m, lambda x, y: (y > cy + ry * 0.50) & (y <= cy + ry * 0.62), CAPARAZON_SH)
    posturas.cuadrupedo(L, posturas.TROTE, pelo=CAPARAZON, sombra=CAPARAZON_SH, lejos=PIEL_FAR, patas=(PIEL, PIEL_FAR),
                        cx=22, cy=45, rx=18, ry=12.4, r=3.7, cola=cola, encima=concha, muslo=False, cabeza=(13, 9),
                        zancada=0.8, giro=0.6)
    if L.i % 6 in (1, 2, 4, 5):
        px, py = g.fwd(L.Mh, (24 - 2 * (L.i % 3), 6 - 3 * (L.i % 3)))
        g.glyph(L.cv, g.DROP, px, py, outline=g.TEAR_OUT)


def correr_frente(L):
    def concha(L, m, sube):
        placas(L, L.Q, m, 32, 42 - sube, 20, 13)
    posturas.cuadrupedo_frente(L, pelo=CAPARAZON, sombra=CAPARAZON_SH, patas=(PIEL, PIEL_FAR), ancho=23, r=4.4,
                               salto=1, paso=3.6, encima=concha)

def nuca(L):
    """La cabeza por detrás, con sus lunares."""
    m = L.pieza(L.Qh, sup(32, 23.6, 21.2, 16.6, 2.3), PIEL, shade=PIEL_SH, hi=PIEL_HI)
    for x, y in ((27.4, 10.5), (36.6, 10.5), (32, 15), (24, 17), (40, 17)):
        L.dentro(L.Qh, m, ell(x, y, 2.1, 1.8), LUNAR)


def correr_espalda(L):
    """El caparazón entero, y por debajo las patas a lo que dan."""
    def concha(L, m, sube):
        placas(L, L.Q, m, 32, 44 - sube, 21, 13)
        L.dentro(L.Q, m, lambda x, y: y > 57.4 - sube, PETO_SH)

    def cola(L, x, y, v):
        L.pieza(L.Q, gota(x, y + 8, x + 3 * v, y + 12, 2.4, 1.0), PIEL)
    posturas.cuadrupedo_espalda(L, pelo=CAPARAZON, sombra=CAPARAZON_SH, patas=(PIEL, PIEL_FAR), planta=PETO, cola=cola,
                                encima=concha, ancho=22, alto=13, r=4.2, salto=1, paso=3.8, cabeza=2.5)


def cola_quieta(L, x, y, v):
    L.pieza(L.Q, gota(x + 2, y + 1, x - 4, y + 2, 2.4, 0.9), PIEL)


def cola_quieta4(L, x, y):
    L.pieza(L.Q, gota(x + 2, y + 9, x - 4, y + 11, 2.4, 0.9), PIEL)


def concha_lado(L, m, cx, cy, rx, ry):
    placas(L, L.Q, m, cx, cy - 1, rx, ry)
    L.dentro(L.Q, m, lambda x, y: y > cy + ry * 0.62, PETO)
    L.dentro(L.Q, m, lambda x, y: (y > cy + ry * 0.50) & (y <= cy + ry * 0.62), CAPARAZON_SH)


def concha_sentada(L, m, cx, cy, rx, ry):
    placas(L, L.Q, m, cx - 2, cy, rx, ry)


def concha_detras(L):
    m = L.pieza(L.Q, sup(32, 47, 20 * (1 + (L.gordura - 1) * 0.8), 14, 2.2), CAPARAZON, shade=CAPARAZON_SH, hi=CAPARAZON_HI)
    placas(L, L.Q, m, 32, 44, 20, 13)


def aspecto():
    """Los colores del cuerpo, leídos al pintar (ver `preparar_zonas`)."""
    return dict(pelo=CAPARAZON, sombra=CAPARAZON_SH, lejos=PIEL_FAR, patas=(PIEL, PIEL_FAR))


def sentarse(L):
    posturas.sentado(L, cola=cola_quieta, **{**aspecto(), 'encima': concha_sentada, 'rx': 13.5, 'anca': 6, 'barriga': PETO})


def olfatear(L):
    posturas.olfateo(L, cola=cola_quieta4, **{**aspecto(), 'encima': concha_lado, 'cy': 46, 'rx': 17, 'ry': 12, 'r': 3.6, 'muslo': False, 'cabeza': (11, 14)})


def desperezarse(L):
    posturas.estiron(L, cola=cola_quieta4, **{**aspecto(), 'encima': concha_lado, 'cy': 45, 'rx': 17, 'ry': 12, 'r': 3.6, 'muslo': False, 'cabeza': (13, 7)})


def acicalarse(L):
    posturas.aseo(L, 'cara', detras=concha_detras, pelo=PIEL_SH, sombra=PIEL_FAR, lejos=PIEL_FAR, barriga=PETO, patas=(PIEL, PIEL_FAR))


def cadaver(L):
    """Volcada, que es lo peor que le puede pasar. El caparazón aún se mece."""
    vaiven = (-5, -2, 3, 5, 2, -3)[L.i]
    qx, qy = L.Q
    a = c.math.radians(vaiven)
    dx, dy = qx - 32, qy - 61
    Q = (32 + c.math.cos(a) * dx + c.math.sin(a) * dy - vaiven * 0.25, 61 - c.math.sin(a) * dx + c.math.cos(a) * dy)
    k = L.gordura
    alto = 13.5 * (1 + (k - 1) * 0.6)
    y = 61 - alto
    for s in (-1, 1):
        t = 3 * L.tic if s > 0 else 0
        L.pieza(Q, union(gota(32 + s * 13, y - 6, 32 + s * 18 + t, y - 16, 4.2, 3.8), ell(32 + s * 18.4 + t, y - 17, 4.4, 3.8)), PIEL, hi=PIEL_HI)
    casa = L.pieza(Q, corte(sup(32, y - 2, 27, alto + 2, 2.3), lambda x, yy: yy > y - 7), CAPARAZON, shade=CAPARAZON_SH)
    placas(L, (Q[0], 2 * y - Q[1]), casa, 32, y - 3, 27, alto)
    peto = L.pieza(Q, sup(32, y - 7, 25.5, 4.6, 2.4), PETO, shade=PETO_SH, sh=(0, 1.4))
    L.costillas(peto, 28, y - 7, PETO_SH, paso=4)
    L.cara(vaiven * 0.5, 21.5, 180 + vaiven, 0.72)



ZONAS_COLOR = {
    'principal': ['PIEL', 'PIEL_SH', 'PIEL_HI', 'PIEL_FAR', 'LUNAR', 'OUT'],
    'secundario': ['PETO', 'PETO_SH', 'PLACA'],
    'ojos': ['EYE', 'EYE_HI', 'LID'],
}
c.montar(g, globals(), 'tortuga', ZONAS_COLOR, BURBUJA, GLIFOS)

if __name__ == '__main__':
    c.principal(g, globals(), 'tortuga', 'Tortuga', sys.argv[1:])
