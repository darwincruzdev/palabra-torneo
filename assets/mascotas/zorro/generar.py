"""Genera las 20 spritesheets del zorro (6 frames de 128x128, 768x128 en total).

El esqueleto y la cara son de ../comun.py, y las poses, del panda. Aquí, la
paleta y los dibujos: orejas grandes de punta oscura, carrillos en pico, cola espesa y unas bayas.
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
sup, pol, suave, union, girar, espejo = c.sup, c.pol, c.suave, c.union, c.girar, c.espejo

# ---------------------------------------------------------------- paleta
OUT = C(66, 20, 14)
PELO = C(246, 126, 60)
PELO_SH = C(214, 90, 40)
PELO_HI = C(255, 160, 98)
PELO_FAR = C(196, 80, 36)
CALCETIN = C(116, 68, 56)
CREMA = C(255, 238, 220)
CREMA_SH = C(240, 208, 188)
OREJA = C(252, 164, 166)
EYE = C(18, 14, 20)
EYE_HI = C(78, 62, 84)
LID = C(92, 38, 26)
BAYA = C(108, 96, 196)
BAYA_HI = C(154, 144, 230)
HOJA = C(110, 180, 88)

BOCAS = dict(c.BOCAS_HOCICO)
BOCAS_LADO = dict(c.LADO_HOCICO)
GLIFOS = {'F': BAYA, 'f': BAYA_HI, 'd': HOJA}
BURBUJA = ["...wwwwwww...", ".wwwwwwwdddw.", ".wwwwwwddwww.", "wwwwwFFdFFwww", "wwwwFfFFfFFww",
           "wwwwFFFFFFFww", "wwwwwFFfFFwww", "wwwwwFfFFFwww", ".wwwwFFFFFww.", ".wwwwwFFFwww.",
           "...wwwwwww..."]
ESQ = dict(craneo=9.8, ancho=44.0, ojo_y=26.4, ceja_y=19.0)

OREJA_IZQ = suave((11, 24), (6.5, 14), (6.0, 4.5), (9.5, 0.4), (15.5, 1.8), (22.5, 6.8), (28, 12), (22, 20), veces=1)
DENTRO_IZQ = pol((12.5, 20), (9.4, 14), (9.6, 7.6), (13.2, 5.8), (21.5, 12), (20, 18))


# ---------------------------------------------------------------- de frente
def detras(L):
    eje = (42, 57)
    f = suave((40, 60), (43, 52), (48, 47.5), (51.5, 40.5), (56, 37), (60.5, 39), (61.5, 48), (59, 56), (53, 61), (46, 62))
    m = L.pieza(L.Qc, girar(f, L.meneo * 0.8, eje), PELO, shade=PELO_SH, sh=(1.6, 2.4))
    punta = pol((46, 30), (66, 30), (66, 50), (60.5, 48.5), (58, 51.5), (55.5, 47), (53.5, 49), (51.5, 45.5), (48, 46.5))
    L.dentro(L.Qc, m, girar(punta, L.meneo * 0.8, eje), CREMA)


def piernas(L):
    L.pies(CALCETIN, OUT)


def cuerpo(L):
    L.tripa(sup(32, 47.5, 13.4, 11.8, 2.2), sup(32, 49, 9.0, 9.6, 2.2), PELO, PELO_SH, CREMA, CREMA_SH)


def brazo(L, h, m, lado):
    b = L.pieza(L.Qg, cap(*h, *m, 3.8), PELO, hi=PELO_HI)
    L.dentro(L.Qg, b, ell(*m, 4.4, 4.2), CALCETIN)


def cabeza(L):
    Q = L.Qh
    for s in (1, -1):
        def esp(f):
            return f if s == 1 else espejo(f)
        a = s * L.meneo * 0.25
        eje = (20, 14) if s == 1 else (44, 14)
        o = L.pieza(Q, girar(esp(OREJA_IZQ), a, eje), PELO, shade=PELO_SH)
        L.dentro(Q, o, girar(esp(DENTRO_IZQ), a, eje), CREMA)
        L.dentro(Q, o, girar(esp(ell(14.8, 11.8, 2.2, 3.4, -25)), a, eje), OREJA)
        L.dentro(Q, o, girar(esp(pol((2, -3), (22, -3), (17.5, 5), (13, 5), (9.4, 8.2), (4, 9.5))), a, eje), CALCETIN)
    cara = union(sup(32, 24.6, 20.5, 14.8, 2.2), suave((13, 20), (8.0, 28.5), (13, 33), (22, 39), (42, 39), (51, 33), (56.0, 28.5), (51, 20)))
    m = L.craneo(cara, PELO, CREMA_SH, hi=PELO_HI, ho=(0.9, 1.5))
    abajo = pol((0, 30), (14, 28.6), (18, 30), (24, 29.2), (28, 25), (30.6, 19.5), (32, 17.5), (33.4, 19.5), (36, 25), (40, 29.2), (46, 30), (50, 28.6), (64, 30), (64, 48), (0, 48))
    L.dentro(Q, m, abajo, CREMA)
    L.dentro(Q, m, lambda x, y: abajo(x, y) & ~cara(x + 0.0, y + 1.7), CREMA_SH)


def comida(cv, Q, cx, cy):
    g.part(cv, Q, ell(cx + 2.2, cy - 5.2, 2.6, 1.4, -20), HOJA)
    for dx, dy in ((-2.6, -1.6), (2.6, -1.6), (0, 2.2)):
        m = g.part(cv, Q, ell(cx + dx, cy + dy, 2.7, 2.7), BAYA)
        cv[m & ell(cx + dx - 0.8, cy + dy - 0.9, 0.9, 0.9)(*Q)] = BAYA_HI


# ---------------------------------------------------------------- de perfil
def lado_detras(L):
    eje = (22, 54)
    f = suave((24, 58), (22, 50), (16, 46), (13, 38), (8, 33.5), (3, 36), (2.5, 45), (5, 54), (11, 60), (18, 61))
    m = L.pieza(L.Qc, girar(f, L.meneo * 0.7, eje), PELO, shade=PELO_SH, sh=(-1.4, 2.4))
    punta = pol((-2, 28), (18, 28), (16, 43), (12.5, 42.5), (10.5, 46), (8, 43.5), (5.5, 47.5), (3, 45), (-2, 47))
    L.dentro(L.Qc, m, girar(punta, L.meneo * 0.7, eje), CREMA)


def lado_brazo(L, h, m, lejos):
    b = L.pieza(L.Qg, cap(*h, *m, 3.5), PELO_FAR if lejos else PELO, hi=None if lejos else PELO_HI)
    L.dentro(L.Qg, b, ell(*m, 4, 4), CALCETIN)


def lado_pierna(L, x, pie, lejos):
    b = L.pieza(L.Qg, cap(x, 55, *pie, 3.7), PELO_FAR if lejos else PELO)
    L.dentro(L.Qg, b, ell(pie[0], pie[1] + 1.4, 5, 3.6), CALCETIN)


def lado_cuerpo(L):
    m = L.pieza(L.Qg, sup(31, 47.5, 12.5, 10.8, 2.2), PELO, shade=PELO_SH)
    L.dentro(L.Qg, m, ell(38.5, 49.5, 6.5, 8.5), CREMA)


def lado_cabeza(L):
    Q = L.Qh
    o = L.pieza(Q, suave((31, 12), (35, 2.4), (38, 1.6), (43.5, 12), veces=1), PELO_FAR)
    L.dentro(Q, o, lambda x, y: y < 6, CALCETIN)
    o = L.pieza(Q, suave((16, 16), (17.5, 4), (20, 1.2), (24, 3), (32, 11), veces=1), PELO, shade=PELO_SH)
    L.dentro(Q, o, pol((19, 15), (20, 6.5), (22.5, 6.5), (28, 12)), CREMA)
    L.dentro(Q, o, pol((10, 0), (28, 0), (23, 6), (16, 8.5)), CALCETIN)
    cara = union(sup(32, 24, 18.6, 16.0, 2.2), suave((40, 22), (50, 25.5), (55.5, 29.5), (53, 34), (44, 38), (36, 36)))
    m = L.pieza(Q, cara, PELO, shade=PELO_SH, hi=PELO_HI)
    L.dentro(Q, m, pol((22, 48), (24, 36), (30, 31.5), (38, 32.5), (45, 30), (48, 26.5), (60, 27), (60, 48)), CREMA)

# ---------------------------------------------------------------- dormir y correr
def dormir(L):
    """Enroscado y tapado con la cola, que para eso es tan grande."""
    Q = L.Qb
    lomo = L.pieza(Q, sup(37.5, 48, 22.5, 13.2, 2.1), PELO, shade=PELO_SH, hi=PELO_HI)
    L.costillas(lomo, 38, 46, PELO_SH)
    L.cara(-9, 14, -5)
    b = L.b
    f = suave((61, 41), (64.5, 50), (61, 58.5), (50, 62), (34, 62), (20, 61.5), (11, 57), (11, 51 - b), (18, 47.6 - b),
              (27, 48.4 - b), (37, 52), (47, 52), (54, 47), (57, 41))
    m = L.pieza(L.Q, f, PELO, shade=PELO_SH, sh=(1.0, 2.4), hi=PELO_HI)
    L.dentro(L.Q, m, pol((0, 40), (24, 40), (27.5, 50), (24.5, 52.5), (28, 55), (25, 57.5), (28.5, 64), (0, 64)), CREMA)


def correr(L):
    """Carrera rasante, con la cola flotando detrás."""
    def cola(L, x, y):
        v = 2.4 * c.math.sin(2 * c.math.pi * L.i / 6)
        f = suave((x + 5, y - 3), (x, y - 8), (x - 5, y - 14 + v), (x - 11, y - 14 + v), (x - 14, y - 8 + v),
                  (x - 12, y - 1 + v), (x - 6, y + 4 + v * .5), (x + 4, y + 4))
        m = L.pieza(L.Q, f, PELO, shade=PELO_SH, sh=(0.6, 2.2))
        L.dentro(L.Q, m, pol((x - 24, y - 26), (x + 4, y - 26), (x - 2, y - 10 + v), (x - 5, y - 11 + v), (x - 7, y - 7 + v),
                             (x - 10, y - 8 + v), (x - 12, y - 3 + v), (x - 24, y)), CREMA)
    posturas.cuadrupedo(L, posturas.GALOPE, pelo=PELO, sombra=PELO_SH, brillo=PELO_HI, lejos=PELO_FAR, mano=CALCETIN,
                        mano_lejos=CALCETIN, barriga=CREMA, cx=26, cy=48.5, rx=15.5, ry=7.8, r=3.1, cola=cola,
                        cabeza=(12, 9), zancada=1.15)


def correr_frente(L):
    def cola(L, x, y):
        qx, qy = L.Q
        eje = (42, 57)
        a = 10 * c.math.sin(2 * c.math.pi * L.i / 6)
        f = suave((36, 50), (42, 40), (47, 30), (54, 23), (60, 25), (61, 35), (55, 45), (46, 51))
        m = L.pieza((qx, qy), girar(f, a, eje), PELO, shade=PELO_SH)
        L.dentro((qx, qy), m, girar(pol((46, 15), (68, 15), (68, 36), (60, 34), (56, 37), (53, 32), (49, 33)), a, eje), CREMA)
    posturas.cuadrupedo_frente(L, pelo=PELO, sombra=PELO_SH, brillo=PELO_HI, lejos=PELO_FAR, mano=CALCETIN, cola=cola)

def nuca(L):
    """La cabeza por detrás: las orejas, con la punta oscura."""
    Q = L.Qh
    for s in (1, -1):
        def esp(f):
            return f if s == 1 else espejo(f)
        o = L.pieza(Q, esp(OREJA_IZQ), PELO, shade=PELO_SH)
        L.dentro(Q, o, esp(pol((2, -3), (24, -3), (19, 7), (13, 8.5), (4, 12))), CALCETIN)
    L.pieza(Q, union(sup(32, 24.6, 20.5, 14.8, 2.2), suave((13, 20), (8.0, 28.5), (13, 33), (22, 39), (42, 39), (51, 33), (56.0, 28.5), (51, 20))),
            PELO, shade=PELO_SH, hi=PELO_HI, ho=(0.9, 1.5))


def correr_espalda(L):
    """Detrás de semejante cola casi no se ve el zorro."""
    def cola(L, x, y, v):
        f = suave((x - 3, y + 6), (x - 8, y - 1), (x - 9, y - 9), (x - 5, y - 16), (x, y - 20), (x + 5, y - 16), (x + 9, y - 9),
                  (x + 8, y - 1), (x + 3, y + 6))
        eje = (x, y + 5)
        m = L.pieza(L.Q, girar(f, 16 * v, eje), PELO, shade=PELO_SH, hi=PELO_HI)
        punta = pol((x - 14, y - 26), (x + 14, y - 26), (x + 14, y - 9), (x + 6, y - 11), (x + 3, y - 7), (x, y - 11), (x - 3, y - 7),
                    (x - 6, y - 11), (x - 14, y - 9))
        L.dentro(L.Q, m, girar(punta, 16 * v, eje), CREMA)
    posturas.cuadrupedo_espalda(L, pelo=PELO, sombra=PELO_SH, brillo=PELO_HI, lejos=PELO_FAR, mano=CALCETIN, planta=OREJA,
                                cola=cola)


def cola_quieta(L, x, y, v):
    """La cola, que le da la vuelta a los pies."""
    f = suave((x + 8, y - 6), (x - 1, y - 9), (x - 7, y - 14 - v), (x - 12, y - 11 - v), (x - 12, y - 2), (x - 7, y + 3), (x + 4, y + 3.5))
    m = L.pieza(L.Q, f, PELO, shade=PELO_SH, sh=(0.6, 2.2))
    L.dentro(L.Q, m, pol((x - 24, y - 26), (x, y - 26), (x - 5, y - 10), (x - 7, y - 11), (x - 9, y - 6), (x - 11, y - 7), (x - 24, y - 2)), CREMA)


def cola_quieta4(L, x, y):
    v = 1.6 * posturas.onda(L)
    f = suave((x + 5, y - 3), (x - 2, y - 5), (x - 8, y - 5 + v), (x - 14, y - 1 + v), (x - 15, y + 4 + v), (x - 9, y + 6 + v),
              (x - 2, y + 5), (x + 4, y + 4))
    m = L.pieza(L.Q, f, PELO, shade=PELO_SH, sh=(0.6, 2.2))
    L.dentro(L.Q, m, pol((x - 24, y - 12), (x - 8, y - 12), (x - 10, y - 2), (x - 8, y), (x - 10.5, y + 2), (x - 9, y + 12), (x - 24, y + 12)), CREMA)


def cola_frente(L, x, y, v):
    f = suave((x - 6, y + 3), (x - 2, y - 7), (x + 6, y - 13), (x + 9, y - 22 - v), (x + 14, y - 22 - v), (x + 15, y - 10), (x + 11, y), (x + 3, y + 4.5))
    m = L.pieza(L.Q, f, PELO, shade=PELO_SH, sh=(1.0, 2.2))
    L.dentro(L.Q, m, pol((x, y - 30), (x + 24, y - 30), (x + 24, y - 13), (x + 13, y - 14), (x + 11, y - 11), (x + 9, y - 15), (x + 6, y - 13)), CREMA)


def aspecto():
    """Los colores del cuerpo, leídos al pintar (ver `preparar_zonas`)."""
    return dict(pelo=PELO, sombra=PELO_SH, brillo=PELO_HI, lejos=PELO_FAR, mano=CALCETIN, mano_lejos=CALCETIN, barriga=CREMA)


def sentarse(L):
    posturas.sentado(L, cola=cola_quieta, **aspecto())


def olfatear(L):
    posturas.olfateo(L, cola=cola_quieta4, **{**aspecto(), 'ry': 8, 'cx': 22})


def desperezarse(L):
    posturas.estiron(L, cola=cola_quieta4, **{**aspecto(), 'ry': 8, 'cx': 24})


def acicalarse(L):
    posturas.aseo(L, 'lamer', cola=cola_frente, **aspecto())


def cadaver(L):
    """Ni con toda su astucia. La cola, extendida por el suelo."""
    def cola(L, x, y):
        f = suave((x - 5, y - 6), (x + 2, y - 8), (x + 9, y - 6.5), (x + 13, y - 1), (x + 9, y + 2.8), (x, y + 2.8), (x - 6, y + 1))
        m = L.pieza(L.Q, f, PELO, shade=PELO_SH, sh=(0.6, 2.0))
        L.dentro(L.Q, m, pol((x + 5, y - 14), (x + 6, y - 5), (x + 4, y - 3), (x + 6.5, y - 1), (x + 4.5, y + 6), (x + 20, y + 6),
                             (x + 20, y - 14)), CREMA)
    posturas.panza_arriba(L, pelo=PELO, sombra=PELO_SH, brillo=PELO_HI, lejos=PELO_FAR, barriga=CREMA, mano=CALCETIN,
                          mano_lejos=CALCETIN, cx=38, rx=14.5, r=3.0, largo=10.5, cola=cola, cabeza=(-11, 15, -60))



ZONAS_COLOR = {
    'principal': ['PELO', 'PELO_SH', 'PELO_HI', 'PELO_FAR', 'CALCETIN', 'OUT'],
    'secundario': ['CREMA', 'CREMA_SH', 'OREJA'],
    'ojos': ['EYE', 'EYE_HI', 'LID'],
}
c.montar(g, globals(), 'zorro', ZONAS_COLOR, BURBUJA, GLIFOS)

if __name__ == '__main__':
    c.principal(g, globals(), 'zorro', 'Zorro', sys.argv[1:])
