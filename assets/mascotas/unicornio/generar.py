"""Genera las 20 spritesheets del unicornio (6 frames de 128x128, 768x128 en total).

El esqueleto y la cara son de ../comun.py, y las poses, del panda. Aquí, la
paleta y los dibujos: cuerno dorado, crin y cola de arcoíris, y una piruleta.
Uso:  python generar.py [flaco enclenque obeso]
"""
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(AQUI))
import comun as c  # noqa: E402

g = c.cargar_panda()
C, ell, cap = g.C, g.ell, g.cap
sup, pol, suave, union, girar, espejo, gota = c.sup, c.pol, c.suave, c.union, c.girar, c.espejo, c.gota

# ---------------------------------------------------------------- paleta
OUT = C(58, 36, 52)
PELO = C(255, 250, 246)
PELO_SH = C(234, 220, 218)
PELO_FAR = C(216, 200, 202)
DEDO = C(190, 168, 174)
ROSA = C(240, 134, 190)
CORAL = C(252, 146, 136)
AMARILLO = C(252, 226, 120)
CELESTE = C(142, 204, 240)
MORADO = C(180, 146, 224)
OREJA = C(244, 146, 178)
EYE = C(16, 14, 20)
EYE_HI = C(80, 62, 86)
LID = C(92, 60, 84)
CUERNO = C(252, 204, 76)
CUERNO_HI = C(255, 232, 140)
CUERNO_SH = C(214, 150, 44)
CARAMELO = C(250, 116, 150)
CARAMELO_2 = C(255, 246, 240)
PALO = C(236, 224, 208)

BOCAS = dict(c.BOCAS_HOCICO)
BOCAS_LADO = dict(c.LADO_HOCICO)
GLIFOS = {'F': CARAMELO, 'f': CARAMELO_2, 'd': C(190, 172, 150)}
BURBUJA = ["...wwwwwww...", ".wwwwFFFwwww.", ".wwwFFffFwww.", "wwwFFfFFfFwww", "wwwFfFFFfFwww",
           "wwwFFfffFFwww", "wwwwFFFFFwwww", "wwwwwwdwwwwww", ".wwwwwdwwwww.", ".wwwwwdwwwww.",
           "...wwwdwww..."]
ESQ = dict(craneo=9.0, ancho=41.0, ceja_y=20.4, lado_ojo=(41.0, 27.0))


def arcoiris(L, Q, m, t):
    """Reparte los cinco colores en franjas según t(x, y), de 0 a 1."""
    v = t(*Q)
    for i, col in enumerate((CORAL, AMARILLO, CELESTE, MORADO, ROSA)):
        L.cv[m & (v >= (i / 5 if i else -9)) & (v < ((i + 1) / 5 if i < 4 else 9))] = col


def crin(L, Q, a):
    f = suave((17, 12), (9, 15), (4.5, 22), (6, 27), (3, 32), (3.5, 37), (8, 38.5), (9, 43), (14, 46), (20, 43), (22, 34), (18, 24))
    m = L.pieza(Q, girar(f, a, (17, 16)), ROSA)
    arcoiris(L, Q, m, lambda x, y: (y + 0.55 * x - 21) / 31)


def cola(L, Q, espejada=False):
    f = suave((39, 52), (45, 44), (50.5, 43.5), (53, 49), (55.5, 49.5), (57, 45), (60.5, 45.5), (61, 54), (56, 60.5), (48, 61.5), (41, 58))
    if espejada:
        f = espejo(f, 31)
    a = L.meneo
    f = girar(f, a, (41, 54) if not espejada else (21, 54))
    m = L.pieza(Q, f, ROSA)
    arcoiris(L, Q, m, lambda x, y: (y - 44.5 - 0.3 * ((62 - x if espejada else x) - 50)) / 15.5)


def cuerno(L, Q, base, punta, r=3.2):
    f = gota(*base, *punta, r, 0.7)
    m = L.pieza(Q, f, CUERNO, hi=CUERNO_HI, shade=CUERNO_SH, sh=(1.0, 0.4), ho=(0.8, 0.4))
    for t in (0.2, 0.5, 0.78):
        x, y = base[0] + (punta[0] - base[0]) * t, base[1] + (punta[1] - base[1]) * t
        L.dentro(Q, m, cap(x - 4, y + 0.9, x + 4, y - 0.9, 0.5), CUERNO_SH)


# ---------------------------------------------------------------- de frente
def detras(L):
    crin(L, L.Qh, L.meneo * 0.6)
    cola(L, L.Qc)


def piernas(L):
    L.pies(PELO, DEDO)


def cuerpo(L):
    L.tripa(sup(32, 47.5, 13.4, 11.8, 2.2), sup(32, 49, 9.6, 9.4, 2.2), PELO_SH, PELO_FAR, PELO, PELO_SH)


def brazo(L, h, m, lado):
    L.pieza(L.Qg, cap(*h, *m, 3.8), PELO, shade=PELO_SH, sh=(0.8, 1.2))


def cabeza(L):
    Q = L.Qh
    for s in (1, -1):
        def esp(f):
            return f if s == 1 else espejo(f)
        L.pieza(Q, esp(ell(17.0, 9.0, 5.6, 7.8, -12)), PELO, shade=PELO_SH)
        L.pieza(Q, esp(ell(16.8, 8.8, 2.9, 4.6, -12)), OREJA, outline=False)
    m = L.craneo(sup(32, 24.8, 20.2, 15.6), PELO, PELO_SH, shade=PELO_SH)
    flequillo = suave((25, 6.5), (32, 5), (40, 7), (43.5, 12), (47, 16.5), (43.5, 19.8), (36, 19.5), (30, 16), (26, 12))
    f = L.pieza(Q, flequillo, ROSA)
    L.dentro(Q, f, pol((33, 0), (37, 0), (43, 13), (44, 22), (36, 22), (38, 16)), MORADO)
    L.dentro(Q, f, pol((37, 0), (52, 0), (52, 22), (43.5, 22), (43, 13)), CELESTE)
    L.dentro(Q, f, pol((22, 6), (27, 5), (32, 14), (40, 20), (36, 22), (28, 17)), CORAL)
    cuerno(L, Q, (32.5, 11.2), (32.5, 0.8))


def comida(cv, Q, cx, cy):
    g.part(cv, Q, cap(cx, cy, cx, cy + 8, 0.9), PALO)
    m = g.part(cv, Q, ell(cx, cy - 1.6, 4.8, 4.8), CARAMELO)
    aro = lambda x, y: ell(cx, cy - 1.6, 3.4, 3.4)(x, y) & ~ell(cx + 0.7, cy - 1.0, 2.2, 2.2)(x, y)
    cv[m & aro(*Q)] = CARAMELO_2


# ---------------------------------------------------------------- de perfil
def lado_detras(L):
    cola(L, L.Qc, True)
    Q = L.Qh
    L.pieza(Q, ell(35, 7.6, 4.0, 6.0, 8), PELO_FAR)
    f = suave((27, 6), (17, 7), (10, 14), (9, 21), (5.5, 27), (8, 32), (6, 38), (11, 43), (18, 42), (22, 34), (24, 20))
    m = L.pieza(Q, girar(f, L.meneo * 0.6, (22, 12)), ROSA)
    arcoiris(L, Q, m, lambda x, y: (y + 0.35 * x - 12) / 34)


def lado_brazo(L, h, m, lejos):
    L.pieza(L.Qg, cap(*h, *m, 3.5), PELO_FAR if lejos else PELO, shade=None if lejos else PELO_SH, sh=(0.8, 1.2))


def lado_pierna(L, x, pie, lejos):
    L.pieza(L.Qg, cap(x, 55, *pie, 3.7), PELO_FAR if lejos else PELO)


def lado_cuerpo(L):
    m = L.pieza(L.Qg, sup(31, 47.5, 12.5, 10.8, 2.2), PELO_SH, shade=PELO_FAR)
    L.dentro(L.Qg, m, ell(38.5, 49.5, 7, 8.5), PELO)


def lado_cabeza(L):
    Q = L.Qh
    L.pieza(Q, union(sup(32.5, 24.2, 17.6, 16.2), ell(47, 30.6, 6.4, 5.0)), PELO, shade=PELO_SH)
    f = L.pieza(Q, suave((26, 8), (34, 5.5), (42, 7.5), (47, 12), (48, 17), (43, 18), (36, 14), (29, 14)), ROSA)
    L.dentro(Q, f, pol((38, 0), (54, 0), (54, 22), (44, 22), (43, 12)), CELESTE)
    L.dentro(Q, f, pol((35, 0), (39, 0), (43, 12), (44, 20), (38, 16)), MORADO)
    L.pieza(Q, ell(25.5, 9.2, 4.8, 7.0, -8), PELO, shade=PELO_SH)
    L.pieza(Q, ell(26, 10.6, 2.3, 4.2, -8), OREJA, outline=False)
    cuerno(L, Q, (41, 10.5), (45.5, 1.2), 3.0)

ZONAS_COLOR = {
    'principal': ['PELO', 'PELO_SH', 'PELO_FAR', 'DEDO', 'OUT'],
    # La crin entera gira de tono con el color que se elija: sigue siendo arcoíris.
    'secundario': ['ROSA', 'CORAL', 'AMARILLO', 'CELESTE', 'MORADO', 'OREJA'],
    'ojos': ['EYE', 'EYE_HI', 'LID'],
}
c.montar(g, globals(), 'unicornio', ZONAS_COLOR, BURBUJA, GLIFOS)

if __name__ == '__main__':
    c.principal(g, globals(), 'unicornio', 'Unicornio', sys.argv[1:])
