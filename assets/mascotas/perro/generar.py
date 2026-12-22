"""Genera las 20 spritesheets del perro (6 frames de 128x128, 768x128 en total).

El esqueleto y la cara son de ../comun.py, y las poses, del panda. Aquí, la
paleta y los dibujos: orejas caídas, manchas marrones, rabo con la punta blanca y un hueso.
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
sup, pol, suave, union, girar, espejo, gota = c.sup, c.pol, c.suave, c.union, c.girar, c.espejo, c.gota

# ---------------------------------------------------------------- paleta
OUT = C(50, 28, 30)
PELO = C(200, 137, 104)
PELO_SH = C(172, 108, 80)
PELO_HI = C(217, 160, 128)
PELO_FAR = C(158, 98, 74)
OREJA = C(146, 88, 70)
CREMA = C(254, 244, 230)
CREMA_SH = C(236, 212, 198)
DEDO = C(196, 160, 146)
EYE = C(18, 14, 20)
EYE_HI = C(82, 62, 86)
LID = C(74, 42, 40)
HUESO = C(248, 240, 222)
HUESO_SH = C(222, 206, 178)

BOCAS = dict(c.BOCAS_HOCICO)
BOCAS_LADO = dict(c.LADO_HOCICO)
GLIFOS = {'F': HUESO, 'f': C(240, 228, 204), 'd': C(150, 132, 112)}
BURBUJA = ["...wwwwwww...", ".wwwwwwwwwww.", ".wwwwwwwddww.", "wwwwwwwdFFdww", "wwwwwwdFFFdww",
           "wwwwwdFFddwww", "wwddwdFdwwwww", "wdFFdFdwwwwww", ".dFFFdwwwww..", ".wddFdwwwwww.",
           "...wdwwwww..."]
ESQ = dict(craneo=7.0)

RABO = union(gota(42, 56, 50, 53.5, 3.8, 3.6), gota(50, 53.5, 54, 47, 3.6, 3.0), gota(54, 47, 53.6, 42, 3.0, 1.8))
OREJA_IZQ = suave((23.5, 6.0), (18.5, 13.5), (13.8, 26.5), (9.5, 27.5), (4.0, 22), (2.2, 14.5), (7.5, 9.0), (16, 4.5))


# ---------------------------------------------------------------- de frente
def detras(L):
    f = girar(RABO, L.meneo, (42, 56))
    m = L.pieza(L.Qc, f, PELO, shade=PELO_SH)
    L.dentro(L.Qc, m, girar(ell(54.5, 42, 6, 5.6), L.meneo, (42, 56)), CREMA)


def piernas(L):
    L.pies(CREMA, DEDO)


def cuerpo(L):
    L.tripa(sup(32, 47.5, 13.6, 11.8, 2.2), sup(32, 49.5, 9.2, 9.6, 2.2), PELO, PELO_SH, CREMA, CREMA_SH)


def brazo(L, h, m, lado):
    b = L.pieza(L.Qg, cap(*h, *m, 3.8), PELO, hi=PELO_HI)
    L.dentro(L.Qg, b, ell(m[0], m[1], 4.4, 4.4), CREMA)


def cabeza(L):
    Q = L.Qh
    m = L.craneo(sup(32, 23.5, 21, 16.5), CREMA, CREMA_SH, shade=CREMA_SH)
    L.dentro(Q, m, pol((5, 0), (27, 0), (28.6, 10), (27.4, 16), (24.5, 22), (21, 28), (16, 32), (5, 34)), PELO)
    L.dentro(Q, m, pol((36, 0), (60, 0), (60, 26), (51, 26), (47.5, 20), (44, 11), (39, 8)), PELO)
    for f in (OREJA_IZQ, espejo(OREJA_IZQ)):
        izq = f is OREJA_IZQ
        eje = (22, 7) if izq else (42, 7)
        vuelo = (1 if izq else -1) * (max(0, -L.p['oy']) * 2.0 + L.meneo * 0.35)
        f2 = girar(f, vuelo, eje)
        o = L.pieza(Q, f2, PELO, hi=PELO_HI)
        punta = pol((0, 18), (6, 15.5), (9, 18), (12, 14.5), (16, 17), (22, 14), (22, 34), (0, 34))
        L.dentro(Q, o, girar(punta if izq else espejo(punta), vuelo, eje), OREJA)


def comida(cv, Q, cx, cy):
    f = union(cap(cx - 5, cy + 1.2, cx + 5, cy - 1.2, 1.5), ell(cx - 6.2, cy - 0.4, 2, 2), ell(cx - 5.4, cy + 3, 2, 2),
              ell(cx + 6.2, cy + 0.4, 2, 2), ell(cx + 5.4, cy - 3, 2, 2))
    g.part(cv, Q, f, HUESO, shade=HUESO_SH, sh=(0.0, 1.2))


# ---------------------------------------------------------------- de perfil
def lado_detras(L):
    f = union(gota(21, 53, 13, 50, 3.6, 3.3), gota(13, 50, 9.5, 43, 3.3, 2.6), gota(9.5, 43, 11, 38, 2.6, 1.7))
    f = girar(f, L.meneo, (21, 53))
    m = L.pieza(L.Qc, f, PELO, shade=PELO_SH)
    L.dentro(L.Qc, m, girar(ell(10, 38.5, 5.5, 5), L.meneo, (21, 53)), CREMA)


def lado_brazo(L, h, m, lejos):
    b = L.pieza(L.Qg, cap(*h, *m, 3.5), PELO_FAR if lejos else PELO, hi=None if lejos else PELO_HI)
    L.dentro(L.Qg, b, ell(*m, 4, 4), CREMA_SH if lejos else CREMA)


def lado_pierna(L, x, pie, lejos):
    b = L.pieza(L.Qg, cap(x, 55, *pie, 3.7), PELO_FAR if lejos else PELO)
    L.dentro(L.Qg, b, ell(pie[0], pie[1] + 1.4, 5, 3.6), CREMA_SH if lejos else CREMA)


def lado_cuerpo(L):
    m = L.pieza(L.Qg, sup(31, 47.5, 12.5, 10.8, 2.2), PELO, shade=PELO_SH)
    L.dentro(L.Qg, m, ell(38.5, 49.5, 6.5, 8.5), CREMA)


def lado_cabeza(L):
    Q = L.Qh
    m = L.pieza(Q, union(sup(32, 24, 18.8, 16.5), ell(47.5, 30.8, 6.4, 5.0)), CREMA, shade=CREMA_SH)
    L.dentro(Q, m, pol((8, 0), (36, 0), (35, 9), (30, 18), (29, 28), (24, 35), (18, 42), (8, 42)), PELO)
    f = suave((31, 7.5), (30, 14), (26, 28), (20, 31), (14.5, 26), (15, 16), (21, 8))
    a = max(0, -L.p['oy']) * 5 + L.meneo * 0.5
    o = L.pieza(Q, girar(f, a, (28, 8)), PELO, hi=PELO_HI)
    L.dentro(Q, o, girar(pol((8, 20), (15, 21), (18, 18), (22, 21), (26, 18), (32, 21), (32, 36), (8, 36)), a, (28, 8)), OREJA)

# ---------------------------------------------------------------- dormir y correr
def dormir(L):
    """Echado, con la cabeza sobre las patas. En sueños mueve una y el rabo."""
    Q = L.Qb
    a = 10 * (L.i % 2) * (L.b > 0.5)
    m = L.pieza(L.Q, girar(union(gota(54, 54, 60, 50, 3.6, 3.2), gota(60, 50, 62, 44, 3.2, 1.9)), a, (54, 54)),
                PELO, shade=PELO_SH)
    L.dentro(L.Q, m, girar(ell(62.5, 43, 5, 5), a, (54, 54)), CREMA)
    lomo = L.pieza(Q, sup(38.5, 49.5, 19.5, 11.6, 2.2), PELO, shade=PELO_SH)
    L.costillas(lomo, 38, 48, PELO_SH)
    L.pieza(Q, ell(50, 52.5, 9.6, 8.4), PELO, hi=PELO_HI)
    pie = L.pieza(L.Q, ell(51, 59, 7.4, 2.9), CREMA)
    L.dentro(L.Q, pie, cap(55.5, 58.6, 55.5, 61, 0.6), DEDO)
    for x, sube in ((16, 0), (30, 1.6 * (L.i in (2, 4)))):
        p = L.pieza(L.Q, ell(x, 58.8 - sube, 6.4, 3.1), CREMA)
        for d in (-1.8, 1.8):
            L.dentro(L.Q, p, cap(x + d, 59.4 - sube, x + d, 62 - sube, 0.6), DEDO)
    L.cara(-7, 14.5, -3)


def correr(L):
    """Galope con las orejas al viento."""
    def cola(L, x, y):
        f = union(gota(x + 2, y, x - 4, y - 5, 3.4, 3.0), gota(x - 4, y - 5, x - 5, y - 12, 3.0, 1.8))
        a = L.meneo * 1.6
        m = L.pieza(L.Q, girar(f, a, (x + 2, y)), PELO, shade=PELO_SH)
        L.dentro(L.Q, m, girar(ell(x - 5, y - 12, 5, 5), a, (x + 2, y)), CREMA)

    def al_viento(L):
        L.meneo = 42 + 34 * c.math.sin(2 * c.math.pi * (L.i + 1) / 6)
    posturas.cuadrupedo(L, posturas.GALOPE, pelo=PELO, sombra=PELO_SH, brillo=PELO_HI, lejos=PELO_FAR, mano=CREMA,
                        mano_lejos=CREMA_SH, barriga=CREMA, ry=9.2, r=3.4, cola=cola, antes=al_viento)


def correr_frente(L):
    def cola(L, x, y):
        f = union(gota(38, 44, 46, 34, 3.4, 3.0), gota(46, 34, x + 11, 25, 3.0, 1.9))
        m = L.pieza(L.Q, f, PELO, shade=PELO_SH)
        L.dentro(L.Q, m, ell(x + 11, 25, 5, 5), CREMA)

    def al_viento(L):
        L.meneo = 50 * abs(c.math.sin(2 * c.math.pi * L.i / 6))
    posturas.cuadrupedo_frente(L, pelo=PELO, sombra=PELO_SH, brillo=PELO_HI, lejos=PELO_FAR, mano=CREMA, cola=cola,
                               antes=al_viento)

def nuca(L):
    """La cabeza por detrás, con las orejas colgando."""
    Q = L.Qh
    L.pieza(Q, sup(32, 23.5, 21, 16.5), PELO, shade=PELO_SH)
    for izq in (True, False):
        f, eje = (OREJA_IZQ, (22, 7)) if izq else (espejo(OREJA_IZQ), (42, 7))
        L.pieza(Q, girar(f, (1 if izq else -1) * L.meneo * 0.35, eje), OREJA, hi=PELO)


def correr_espalda(L):
    """Orejas al viento y el rabo sin parar."""
    def cola(L, x, y, v):
        f = union(gota(x, y + 2, x + 3 * v, y - 7, 3.6, 3.2), gota(x + 3 * v, y - 7, x + 8 * v, y - 15, 3.2, 2.0))
        m = L.pieza(L.Q, f, PELO, shade=PELO_SH)
        L.dentro(L.Q, m, ell(x + 8 * v, y - 15, 5, 5), CREMA)

    def al_viento(L):
        L.meneo = 50 * abs(c.math.sin(2 * c.math.pi * L.i / 6))
    posturas.cuadrupedo_espalda(L, pelo=PELO, sombra=PELO_SH, brillo=PELO_HI, lejos=PELO_FAR, mano=CREMA, planta=DEDO,
                                cola=cola, antes=al_viento)


def rabo(L, x, y, a):
    f = union(gota(x + 2, y, x - 4, y - 5, 3.4, 3.0), gota(x - 4, y - 5, x - 5, y - 12, 3.0, 1.8))
    m = L.pieza(L.Q, girar(f, a, (x + 2, y)), PELO, shade=PELO_SH)
    L.dentro(L.Q, m, girar(ell(x - 5, y - 12, 5, 5), a, (x + 2, y)), CREMA)


def cola_quieta(L, x, y, v):
    rabo(L, x + 1, y - 1, -14 + 16 * v)


def cola_quieta4(L, x, y):
    rabo(L, x, y, 18 * posturas.onda(L, 2))


def cola_frente(L, x, y, v):
    f = union(gota(x, y - 2, x + 7, y - 7, 3.6, 3.0), gota(x + 7, y - 7, x + 9, y - 14, 3.0, 1.9))
    m = L.pieza(L.Q, girar(f, 8 * v, (x, y)), PELO, shade=PELO_SH)
    L.dentro(L.Q, m, girar(ell(x + 9, y - 14, 5, 5), 8 * v, (x, y)), CREMA)


def aspecto():
    """Los colores del cuerpo, leídos al pintar (ver `preparar_zonas`)."""
    return dict(pelo=PELO, sombra=PELO_SH, brillo=PELO_HI, lejos=PELO_FAR, mano=CREMA, mano_lejos=CREMA_SH, barriga=CREMA)


def sentarse(L):
    posturas.sentado(L, cola=cola_quieta, **aspecto())


def olfatear(L):
    posturas.olfateo(L, cola=cola_quieta4, **aspecto())


def desperezarse(L):
    posturas.estiron(L, cola=cola_quieta4, **aspecto())


def acicalarse(L):
    posturas.aseo(L, 'oreja', cola=None, **aspecto())


def cadaver(L):
    """Haciéndose el muerto, pero de verdad."""
    def cola(L, x, y):
        f = union(gota(x - 2, y, x + 3, y + 0.5, 3.4, 2.8), gota(x + 3, y + 0.5, x + 8, y - 0.5, 2.8, 1.8))
        m = L.pieza(L.Q, f, PELO, shade=PELO_SH)
        L.dentro(L.Q, m, ell(x + 9, y, 4.4, 4), CREMA)

    def caidas(L):
        L.meneo = -14
    posturas.panza_arriba(L, pelo=PELO, sombra=PELO_SH, brillo=PELO_HI, lejos=PELO_FAR, barriga=CREMA, mano=CREMA,
                          mano_lejos=CREMA_SH, cx=41, rx=15.5, r=3.4, largo=10, cola=cola, cabeza=(-10, 14.5, -55), antes=caidas)



ZONAS_COLOR = {
    'principal': ['PELO', 'PELO_SH', 'PELO_HI', 'PELO_FAR', 'OREJA', 'OUT'],
    'secundario': ['CREMA', 'CREMA_SH', 'DEDO'],
    'ojos': ['EYE', 'EYE_HI', 'LID'],
}
c.montar(g, globals(), 'perro', ZONAS_COLOR, BURBUJA, GLIFOS)

if __name__ == '__main__':
    c.principal(g, globals(), 'perro', 'Perro', sys.argv[1:])
