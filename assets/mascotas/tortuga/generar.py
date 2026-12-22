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

ZONAS_COLOR = {
    'principal': ['PIEL', 'PIEL_SH', 'PIEL_HI', 'PIEL_FAR', 'LUNAR', 'OUT'],
    'secundario': ['PETO', 'PETO_SH', 'PLACA'],
    'ojos': ['EYE', 'EYE_HI', 'LID'],
}
c.montar(g, globals(), 'tortuga', ZONAS_COLOR, BURBUJA, GLIFOS)

if __name__ == '__main__':
    c.principal(g, globals(), 'tortuga', 'Tortuga', sys.argv[1:])
