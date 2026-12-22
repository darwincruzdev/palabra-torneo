"""Genera las 20 spritesheets del dinosaurio (6 frames de 128x128, 768x128 en total).

El esqueleto y la cara son de ../comun.py, y las poses, del panda. Aquí, la
paleta y los dibujos: pinchos por la cabeza y la cola, barriga crema y un muslo de carne.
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
sup, union, girar, gota = c.sup, c.union, c.girar, c.gota

# ---------------------------------------------------------------- paleta
OUT = C(18, 46, 42)
PIEL = C(134, 218, 166)
PIEL_SH = C(92, 188, 146)
PIEL_HI = C(166, 234, 190)
PIEL_FAR = C(78, 170, 132)
PINCHO = C(42, 146, 90)
PINCHO_SH = C(26, 108, 74)
CREMA = C(255, 242, 206)
CREMA_SH = C(238, 218, 174)
EYE = C(14, 14, 20)
EYE_HI = C(80, 60, 86)
LID = C(24, 74, 62)
CARNE = C(200, 104, 70)
CARNE_HI = C(226, 142, 100)
HUESO = C(250, 242, 226)

BOCAS = c.bocas_sin_nariz(["X.XX.X", ".X..X."])
BOCAS_LADO = {'w': ["....X", "X..X.", ".XX.."], 'pant': ["....X", "XXXX.", ".RRR.", "..R.."]}
GLIFOS = {'F': CARNE, 'f': CARNE_HI, 'd': C(196, 180, 156)}
BURBUJA = ["...wwwwwww...", ".wwwwwFFFFww.", ".wwwwFffFFFw.", "wwwwwFfFFFFww", "wwwwwFFFFFFww",
           "wwwwwFFFFFwww", "wwwwdFFFwwwww", "wwddwdwwwwwww", ".wdwwdwwwwww.", ".wwddwwwwwww.",
           "...wwwwwww..."]
ESQ = dict(ojo_x=10.4, boca_y=31.0, craneo=7.0, ancho=42.0, lado_boca=(49.5, 29.4))


def pinchos(L, Q, cuales, col, sombra):
    for (bx, by, px, py) in cuales:
        L.pieza(Q, gota(bx, by, px, py, 4.0, 1.9), col, shade=sombra)


# ---------------------------------------------------------------- de frente
def pinchos_frente(L):
    pinchos(L, L.Qh, ((47, 36, 50.5, 38.5), (51, 30, 55, 32), (52, 22.5, 56.5, 22.5), (48.5, 14.5, 53, 11.5),
                      (41, 9, 43.5, 4.8), (31.5, 8, 31.5, 3)), PINCHO, PINCHO_SH)


def detras(L):
    eje = (42, 57)
    for bx, by, px, py in ((46, 51, 47, 47.5), (51.5, 50, 52.5, 46.5)):
        L.pieza(L.Qc, girar(gota(bx, by, px, py, 2.6, 1.2), L.meneo, eje), PINCHO)
    f = union(gota(41, 57, 49, 54.5, 4.8, 4.0), gota(49, 54.5, 57, 47.5, 4.0, 1.4))
    L.pieza(L.Qc, girar(f, L.meneo, eje), PIEL, shade=PIEL_SH)
    pinchos_frente(L)


def piernas(L):
    L.pies(PIEL, PIEL_FAR, hi=PIEL_HI)


def cuerpo(L):
    L.tripa(sup(32, 47.5, 13.8, 11.8, 2.2), sup(32, 49, 9.2, 9.8, 2.1), PIEL, PIEL_SH, CREMA, CREMA_SH)


def brazo(L, h, m, lado):
    L.pieza(L.Qg, cap(*h, *m, 3.8), PIEL, shade=PIEL_SH, hi=PIEL_HI, sh=(0.7, 1.0), ho=(0.8, 1.1))


def cabeza(L):
    L.craneo(sup(32, 23.8, 21, 16.6), PIEL, PIEL_SH, shade=PIEL_SH, hi=PIEL_HI)


def comida(cv, Q, cx, cy):
    g.part(cv, Q, union(cap(cx - 1, cy + 1, cx - 5.5, cy + 4, 1.1), ell(cx - 6.4, cy + 3.4, 1.5, 1.5), ell(cx - 5.2, cy + 5.2, 1.5, 1.5)), HUESO)
    g.part(cv, Q, gota(cx + 2.4, cy - 1.8, cx - 2.2, cy + 1.6, 4.4, 2.0), CARNE, hi=CARNE_HI)


# ---------------------------------------------------------------- de perfil
def pinchos_lado(L):
    pinchos(L, L.Qh, ((18, 35, 14, 37), (14.5, 28, 9.5, 29), (14.5, 20, 9.5, 18.5), (19, 12.5, 15, 8.5),
                      (26.5, 8.5, 24.8, 3.6), (35, 8, 35.5, 3.2)), PINCHO, PINCHO_SH)


def lado_detras(L):
    eje = (22, 55)
    for bx, by, px, py in ((17, 49.5, 15.5, 46), (11.5, 48.5, 9.8, 45.2)):
        L.pieza(L.Qc, girar(gota(bx, by, px, py, 2.6, 1.2), L.meneo, eje), PINCHO)
    f = union(gota(22, 54, 14, 53, 4.8, 3.8), gota(14, 53, 6, 47, 3.8, 1.4))
    L.pieza(L.Qc, girar(f, L.meneo, eje), PIEL, shade=PIEL_SH)
    pinchos_lado(L)


def lado_brazo(L, h, m, lejos):
    L.pieza(L.Qg, cap(*h, *m, 3.4), PIEL_FAR if lejos else PIEL, hi=None if lejos else PIEL_HI)


def lado_pierna(L, x, pie, lejos):
    L.pieza(L.Qg, union(cap(x, 55, *pie, 3.7), ell(pie[0] + 1, pie[1] + 0.8, 4.6, 3)), PIEL_FAR if lejos else PIEL, hi=None if lejos else PIEL_HI)


def lado_cuerpo(L):
    m = L.pieza(L.Qg, sup(31, 47.5, 12.8, 10.8, 2.2), PIEL, shade=PIEL_SH)
    L.dentro(L.Qg, m, ell(39, 49.5, 6.5, 8.8), CREMA)


def lado_cabeza(L):
    L.pieza(L.Qh, union(sup(32, 24, 18.8, 16.5), ell(46.5, 30, 7.2, 6.0)), PIEL, shade=PIEL_SH, hi=PIEL_HI)

# ---------------------------------------------------------------- dormir y correr
def dormir(L):
    """Enroscado en su propia cola, como un dragón pequeño."""
    Q = L.Qb
    for x, y, a in ((29, 39, -8), (37, 37, 0), (45, 38, 12), (52.5, 42, 32)):
        L.pieza(Q, girar(gota(x, y, x, y - 5.5, 4.2, 1.5), a, (x, y)), PINCHO, shade=PINCHO_SH)
    lomo = L.pieza(Q, sup(38, 48.5, 21.5, 12.4, 2.2), PIEL, shade=PIEL_SH)
    L.costillas(lomo, 38, 47, PIEL_SH)
    L.pieza(Q, ell(49, 52.5, 9.6, 8.2), PIEL, hi=PIEL_HI)
    L.cara(-9, 14.5, -4, antes=pinchos_frente)
    for x, y in ((50, 54.6), (42.5, 55.4), (35, 56)):
        L.pieza(L.Q, gota(x, y, x + 0.6, y - 3, 2.6, 1.2), PINCHO)
    f = union(gota(59, 52, 54, 58, 4.6, 4.2), gota(54, 58, 38, 59, 4.2, 3.2), gota(38, 59, 19, 58.6, 3.2, 1.2))
    L.pieza(L.Q, f, PIEL, shade=PIEL_SH, hi=PIEL_HI, sh=(0.6, 1.0), ho=(0.8, 1.1))


def correr(L):
    """A dos patas, echado hacia delante y con la cola tiesa de contrapeso."""
    Q, m = L.Q, L.mover
    a = 2 * c.math.pi * L.i / 6
    co, se = c.math.cos(a), c.math.sin(a)
    sube = 2.6 * m * abs(se)
    y = 43.5 - sube
    alto = 10 * L.gordura

    def pata(fase, col, hi):
        dx, lift = 10 * m * c.math.cos(a + fase), 6.5 * m * max(0, -c.math.sin(a + fase))
        px, py = 25 + dx, 57.6 - lift
        f = union(gota(24, y + 5, 26 + dx * 0.5, (y + 6 + py) / 2, 5.6, 4.2), gota(26 + dx * 0.5, (y + 6 + py) / 2, px, py, 4.2, 3.4),
                  ell(px + 1.6, py + 0.8, 5.2, 3.0))
        L.pieza(Q, f, col, hi=hi)
    pata(c.math.pi, PIEL_FAR, None)
    L.pieza(Q, cap(35, y + 3, 40, y + 6 + 1.5 * se, 2.4), PIEL_FAR)
    v = 1.6 * se * m
    for x, dy in ((11, -7.4), (5, -7.6), (-0.5, -7.4)):
        L.pieza(Q, gota(x, y + dy + 2 + v * (12 - x) / 12, x - 1.4, y + dy - 2 + v * (12 - x) / 12, 2.8, 1.2), PINCHO)
    L.pieza(Q, union(gota(17, y + 1, 6, y - 2 + v * 0.5, 7.0, 4.2), gota(6, y - 2 + v * 0.5, -5, y - 4 + v, 4.2, 1.3)), PIEL, shade=PIEL_SH)
    b = L.pieza(Q, girar(sup(25, y + 1, 14.5, alto, 2.2), -18, (25, y + 1)), PIEL, shade=PIEL_SH)
    L.dentro(Q, b, ell(35, y + 6, 8, alto * 0.8, -20), CREMA)
    L.costillas(b, 19, y, PIEL_SH)
    pata(0, PIEL, PIEL_HI)
    L.perfil(11, 3 - sube, 3 * se, antes=pinchos_lado)
    L.pieza(Q, cap(32, y + 4, 38.5, y + 6.5 - 1.5 * se, 2.5), PIEL, hi=PIEL_HI)
    if L.i in (0, 3):
        posturas.polvo(L, (12, 60.5))


def nuca(L):
    """La cabeza por detrás, con la fila de pinchos en medio."""
    Q = L.Qh
    pinchos(L, Q, ((32, 8, 32, 2.6),), PINCHO, PINCHO_SH)
    L.pieza(Q, sup(32, 23.8, 21, 16.6), PIEL, shade=PIEL_SH, hi=PIEL_HI)
    pinchos(L, Q, ((32, 14, 32, 8.4), (32, 21.5, 32, 15.5), (32, 29.5, 32, 23)), PINCHO, PINCHO_SH)


def correr_espalda(L):
    """La cola barre de lado a lado."""
    def lomo(L, m, sube):
        pinchos(L, L.Q, ((32, 42 - sube, 32, 36.5 - sube),), PINCHO, PINCHO_SH)

    def cola(L, x, y, v):
        f = union(gota(x, y - 1, x + 4 * v, y + 5, 7.0, 5.2), gota(x + 4 * v, y + 5, x + 13 * v, y + 9, 5.2, 1.6))
        L.pieza(L.Q, f, PIEL, shade=PIEL_SH, hi=PIEL_HI)
        pinchos(L, L.Q, ((x + 0.5 * v, y - 0.5, x + 0.5 * v, y - 5), (x + 4 * v, y + 5, x + 4.6 * v, y + 1)), PINCHO, PINCHO_SH)
    posturas.cuadrupedo_espalda(L, pelo=PIEL, sombra=PIEL_SH, brillo=PIEL_HI, lejos=PIEL_FAR, planta=CREMA_SH, cola=cola,
                                encima=lomo, r=4.4)


def cola_quieta(L, x, y, v):
    for a, b in ((x - 1, y - 5), (x - 6, y - 3.5)):
        L.pieza(L.Q, gota(a, b, a - 1, b - 3.4, 2.6, 1.2), PINCHO)
    L.pieza(L.Q, union(gota(x + 6, y - 1, x - 4, y, 5.4, 3.6), gota(x - 4, y, x - 11, y - 3 - 2 * v, 3.6, 1.3)), PIEL, shade=PIEL_SH)


def cola_quieta4(L, x, y):
    v = 1.6 * posturas.onda(L)
    for a, b in ((x - 1, y - 4), (x - 6, y - 4 + v * 0.5)):
        L.pieza(L.Q, gota(a, b, a - 1, b - 3.4, 2.6, 1.2), PINCHO)
    L.pieza(L.Q, union(gota(x + 6, y + 1, x - 4, y, 5.6, 3.8), gota(x - 4, y, x - 13, y - 3 + v, 3.8, 1.3)), PIEL, shade=PIEL_SH)


def cola_frente(L, x, y, v):
    f = union(gota(x - 3, y, x + 6, y - 1, 5.2, 4.0), gota(x + 6, y - 1, x + 13, y - 8 - 2 * v, 4.0, 1.4))
    L.pieza(L.Q, f, PIEL, shade=PIEL_SH)


def aspecto():
    """Los colores del cuerpo, leídos al pintar (ver `preparar_zonas`)."""
    return dict(pelo=PIEL, sombra=PIEL_SH, brillo=PIEL_HI, lejos=PIEL_FAR, barriga=CREMA)


def sentarse(L):
    posturas.sentado(L, cola=cola_quieta, **{**aspecto(), 'antes': pinchos_lado})


def olfatear(L):
    posturas.olfateo(L, cola=cola_quieta4, **{**aspecto(), 'antes': pinchos_lado, 'cx': 22})


def desperezarse(L):
    posturas.estiron(L, cola=cola_quieta4, **{**aspecto(), 'antes': pinchos_lado, 'cx': 23})


def acicalarse(L):
    posturas.aseo(L, 'oreja', cola=None, antes=pinchos_frente, **aspecto())


ROCA = C(112, 96, 98)
ROCA_SH = C(78, 64, 70)
ROCA_OUT = C(40, 30, 38)
BRASA = C(255, 150, 60)
HUMO = C(150, 146, 156)


def meteorito(cv, Q, i):
    """El culpable, todavía humeando."""
    f = ell(55, 56.5, 6.4, 5.0)
    m = f(*Q)
    cv[g.dil(m) & ~m] = ROCA_OUT
    cv[m] = ROCA
    cv[m & ~f(Q[0] + 1.6, Q[1] + 1.8)] = ROCA_SH
    for x, y in ((52, 55), (57, 54), (55.5, 58.5)):
        cv[m & ell(x, y, 1.3, 1.0)(*Q)] = BRASA
    for k, x in enumerate((52, 57)):
        y = 49 - (i + 3 * k) % 6
        cv[ell(x + (i + k) % 2, y, 1.2, 1.2)(*Q)] = HUMO


def cadaver(L):
    """Lo del meteorito."""
    def cola(L, x, y):
        L.pieza(L.Q, union(gota(x - 5, y - 2, x + 3, y, 5.4, 3.4), gota(x + 3, y, x + 11, y + 0.6, 3.4, 1.2)), PIEL, shade=PIEL_SH)
    posturas.panza_arriba(L, pelo=PIEL, sombra=PIEL_SH, brillo=PIEL_HI, lejos=PIEL_FAR, barriga=CREMA, cx=37, rx=14,
                          r=3.7, largo=7.5, cola=cola, cabeza=(-11, 14.5, -66), antes=pinchos_frente)
    meteorito(L.cv, L.Q, L.i)


# De frente, a dos patas, como iba.
g.ANIMS['run'] = g.CORRER_DE_PIE


ZONAS_COLOR = {
    'principal': ['PIEL', 'PIEL_SH', 'PIEL_HI', 'PIEL_FAR', 'PINCHO', 'PINCHO_SH', 'OUT'],
    'secundario': ['CREMA', 'CREMA_SH'],
    'ojos': ['EYE', 'EYE_HI', 'LID'],
}
c.montar(g, globals(), 'dinosaurio', ZONAS_COLOR, BURBUJA, GLIFOS)

if __name__ == '__main__':
    c.principal(g, globals(), 'dinosaurio', 'Dinosaurio', sys.argv[1:])
