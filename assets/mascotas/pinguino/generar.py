"""Genera las 20 spritesheets del pingüino (6 frames de 128x128, 768x128 en total).

El esqueleto y la cara son de ../comun.py, y las poses, del panda. Aquí, la
paleta y los dibujos: antifaz blanco, copete, aletas, pico y patas naranjas, y un pescado.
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
sup, pol, suave, union, corte, girar, gota = c.sup, c.pol, c.suave, c.union, c.corte, c.girar, c.gota

# ---------------------------------------------------------------- paleta
OUT = C(26, 24, 46)
PLUMA = C(74, 73, 112)
PLUMA_SH = C(56, 54, 90)
PLUMA_HI = C(98, 100, 146)
PLUMA_FAR = C(50, 48, 82)
BLANCO = C(255, 249, 240)
BLANCO_SH = C(226, 220, 232)
EYE = C(16, 14, 22)
EYE_HI = C(78, 62, 90)
LID = C(60, 54, 92)
PICO = C(252, 178, 58)
PICO_HI = C(255, 214, 110)
PICO_SH = C(232, 128, 38)
PICO_OUT = C(84, 32, 18)
PATA = C(250, 164, 50)
PATA_SH = C(226, 120, 36)
PEZ = C(132, 192, 226)
PEZ_SH = C(92, 152, 200)

BOCAS = c.bocas_de_pico(c.PICO_ANCHO)
BOCAS_LADO = {
    'w':    ["QQQ...", "QHNQQ.", "QNNNNQ", "QMMQQ.", "QQQ..."],
    'pant': ["QQQ...", "QHNQQ.", "QNNNNQ", "QRRQQ.", "QMMMQ.", "QQQQ.."],
}
GLIFOS = {'N': PICO, 'H': PICO_HI, 'M': PICO_SH, 'Q': PICO_OUT, 'F': PEZ, 'f': PEZ_SH, 'e': C(40, 44, 70)}
BURBUJA = ["...wwwwwww...", ".wwwwwwwwwww.", ".wwwwwwwwwww.", "wwwwFFFwwFwww", "wwwFFFFFFFwww",
           "wwFeFFFFFFwww", "wwfFFFFFFFwww", "wwwwfffwwFwww", ".wwwwwwwwwww.", ".wwwwwwwwwww.",
           "...wwwwwww..."]
ESQ = dict(ojo_x=10.6, ojo_y=27.0, ceja_y=20.0, boca_y=27.2, craneo=7.0, ancho=46.0, rubor_x=16.5,
           lado_ojo=(40.5, 26.4), lado_boca=(52.4, 25.8))

COPETE = union(suave((26, 9), (30.5, 1.2), (33, 0.8), (35, 5), (34.5, 10)), suave((33, 9), (36, 3), (39.5, 2.6), (40, 5.5), (38, 10)))


def aleta(h, m):
    return union(gota(*h, *m, 4.6, 3.0))


# ---------------------------------------------------------------- de frente
def detras(L):
    L.pieza(L.Qh, girar(COPETE, L.meneo, (32, 9)), PLUMA, shade=PLUMA_SH)


def piernas(L):
    for cx, (dx, dy) in ((23.8, L.p['ll']), (40.2, L.p['rl'])):
        m = L.pieza(L.Qg, ell(cx + dx, 58.8 + dy, 5.8, 3.1), PATA, shade=PATA_SH)
        for d in (-1.8, 1.8):
            L.dentro(L.Qg, m, cap(cx + dx + d, 60 + dy, cx + dx + d, 62 + dy, 0.6), PATA_SH)


def cuerpo(L):
    L.tripa(sup(32, 47, 15.6, 12.2, 2.2), sup(32, 48.5, 12.0, 10.6, 2.3), PLUMA, PLUMA_SH, BLANCO, BLANCO_SH)


def brazo(L, h, m, lado):
    L.pieza(L.Qg, aleta(h, m), PLUMA, shade=PLUMA_SH, hi=PLUMA_HI, sh=(0.6, 1.0), ho=(0.8, 1.0))


def cabeza(L):
    Q = L.Qh
    m = L.craneo(sup(32, 23.8, 22.5, 16.8), PLUMA, BLANCO_SH, hi=PLUMA_HI, ho=(1.2, 1.6))
    cara = union(ell(22.2, 24.5, 9.6, 10.8), ell(41.8, 24.5, 9.6, 10.8), sup(32, 32.2, 19.6, 9.6))
    L.dentro(Q, m, cara, BLANCO)
    L.dentro(Q, m, lambda x, y: cara(x, y) & ~cara(x, y + 1.6), BLANCO_SH)
    L.pieza(Q, corte(girar(COPETE, L.meneo, (32, 9)), lambda x, y: y < 8.5), PLUMA, outline=False)


def comida(cv, Q, cx, cy):
    g.part(cv, Q, pol((cx + 2.5, cy), (cx + 8, cy - 3.6), (cx + 6.8, cy), (cx + 8, cy + 3.6)), PEZ_SH)
    m = g.part(cv, Q, ell(cx - 1.5, cy, 6.2, 3.5), PEZ, shade=PEZ_SH, sh=(0.0, 1.2))
    cv[m & ell(cx - 5, cy - 0.8, 0.8, 0.8)(*Q)] = PICO_OUT


# ---------------------------------------------------------------- de perfil
def copete_lado(L):
    f = suave((22, 12), (22, 3.5), (25, 1.5), (28, 4), (31, 2.5), (33, 5), (32, 11))
    L.pieza(L.Qh, girar(f, L.meneo, (28, 9)), PLUMA, shade=PLUMA_SH)


def lado_detras(L):
    L.pieza(L.Qc, girar(suave((22, 50), (13, 55), (12, 58), (24, 57)), L.meneo, (22, 53)), PLUMA, shade=PLUMA_SH)
    copete_lado(L)


def lado_brazo(L, h, m, lejos):
    if lejos:
        L.pieza(L.Qg, aleta(h, m), PLUMA_FAR)
    else:
        L.pieza(L.Qg, aleta((h[0] - 2, h[1]), m), PLUMA, shade=PLUMA_SH, hi=PLUMA_HI, sh=(0.6, 1.0))


def lado_pierna(L, x, pie, lejos):
    L.pieza(L.Qg, union(cap(x, 56, *pie, 2.4), ell(pie[0] + 2, pie[1] + 1, 4.8, 2.6)), PATA_SH if lejos else PATA)


def lado_cuerpo(L):
    m = L.pieza(L.Qg, sup(31, 47.3, 13.6, 11.2, 2.2), PLUMA, shade=PLUMA_SH)
    L.dentro(L.Qg, m, ell(39.5, 49, 8, 10), BLANCO)


def lado_cabeza(L):
    Q = L.Qh
    m = L.pieza(Q, sup(32.5, 24, 20, 16.6), PLUMA, shade=PLUMA_SH, hi=PLUMA_HI)
    cara = union(ell(42, 25, 9.8, 10.4), sup(44, 32, 13, 7.6))
    L.dentro(Q, m, cara, BLANCO)
    L.dentro(Q, m, lambda x, y: cara(x, y) & ~cara(x, y + 1.6), BLANCO_SH)

# ---------------------------------------------------------------- dormir y correr
def dormir(L):
    """De pie, como duermen ellos: ahuecado, cabeceando y con el pico bajo el ala."""
    vaiven = 2.5 * c.math.sin(2 * c.math.pi * L.i / 6)
    L.de_pie(vaiven * 0.6, 1.05, 0.98 + 0.02 * L.b)
    piernas(L)
    cuerpo(L)
    brazo(L, (21.5, 41.5), (17, 50), 0)
    L.cara(3 + vaiven * 0.3, 6 - 1.2 * L.b, 10 + vaiven, antes=detras)
    if not L.alza:
        brazo(L, (45, 45), (34.5, 39.5 - L.b), 1)
    else:
        brazo(L, (42.5, 41.5), (45, 50), 1)


def correr(L):
    """Se tira de barriga y va resbalando, remando con las aletas."""
    Q = L.Q
    s = c.math.sin(2 * c.math.pi * L.i / 6)
    bote = 1.4 * L.mover * abs(s)
    alto = 9.4 * L.gordura
    y = 60 - alto - bote
    for dy, col in ((-2.5 - 2.5 * s, PATA_SH), (2.5 * s, PATA)):
        L.pieza(Q, union(gota(6, y + 1, 0, y + dy, 2.2, 2.0), ell(-1.5, y + dy, 2.4, 3.6)), col)
    L.pieza(Q, gota(27, y - 2, 17 - 5 * s, y - 13 + 3 * s, 3.8, 2.4), PLUMA_FAR)
    m = L.pieza(Q, sup(22, y, 21, alto, 2.2), PLUMA, shade=PLUMA_SH, hi=PLUMA_HI)
    L.dentro(Q, m, ell(26, y + alto * 0.75, 20, alto * 0.62), BLANCO)
    L.costillas(m, 14, y, PLUMA_SH)
    L.perfil(12, 13.5 - bote + s * 0.6, -4, antes=copete_lado)
    L.pieza(Q, gota(26, y + 1, 13 + 6 * s, y + 5 - 5 * max(0, s), 4.2, 2.6), PLUMA, shade=PLUMA_SH, hi=PLUMA_HI)
    posturas.polvo(L, (4 - 3 * (L.i % 2), 59.5), (14 + 2 * (L.i % 3), 61))


def correr_frente(L):
    s = c.math.sin(2 * c.math.pi * L.i / 6)
    Q = L.Q
    L.pieza(Q, sup(32, 45, 19 * (1 + (L.gordura - 1) * 1.1), 15, 2.2), PLUMA, shade=PLUMA_SH, hi=PLUMA_HI)
    for k in (-1, 1):
        L.pieza(Q, gota(32 + k * 16, 48, 32 + k * 29, 53 + 5 * s, 4.4, 2.8), PLUMA, shade=PLUMA_SH, hi=PLUMA_HI)
    L.cara(0, 19 - 1.4 * abs(s), 2 * s, antes=detras)

def nuca(L):
    """La cabeza por detrás: ni rastro del antifaz."""
    L.pieza(L.Qh, girar(COPETE, L.meneo, (32, 9)), PLUMA, shade=PLUMA_SH)
    L.pieza(L.Qh, sup(32, 23.8, 22.5, 16.8), PLUMA, shade=PLUMA_SH, hi=PLUMA_HI, ho=(1.2, 1.6))


def correr_espalda(L):
    """Deslizándose de barriga hacia el fondo: se le ven las plantas."""
    s = c.math.sin(2 * c.math.pi * L.i / 6)
    Q = L.Q
    ancho = 18 * (1 + (L.gordura - 1) * 1.1)
    bote = 1.4 * L.mover * abs(s)
    L.nuca(0, 12 - bote, 2 * s)
    for k in (-1, 1):
        L.pieza(Q, gota(32 + k * (ancho - 3), 47, 32 + k * (ancho + 10), 52 + 5 * s, 4.4, 2.8), PLUMA, shade=PLUMA_SH, hi=PLUMA_HI)
    m = L.pieza(Q, sup(32, 49 - bote, ancho, 11, 2.2), PLUMA, shade=PLUMA_SH, hi=PLUMA_HI)
    L.costillas(m, 27, 45, PLUMA_SH, n=4)
    L.pieza(Q, girar(suave((28, 48), (36, 48), (34.5, 55), (32, 58), (29.5, 55)), 8 * s, (32, 49)), PLUMA_FAR)
    for k in (-1, 1):
        y = 55.5 - bote + 2 * k * s * L.mover
        p = L.pieza(Q, union(ell(32 + k * 9, y, 4.2, 4.6), *(ell(32 + k * 9 + d, y - 3.8, 1.7, 2.0) for d in (-2.7, 0, 2.7))), PATA)
        L.dentro(Q, p, ell(32 + k * 9, y + 1, 2.3, 2.3), PATA_SH)
    posturas.polvo(L, (8 - 2 * (L.i % 3), 60), (56 + 2 * (L.i % 3), 60))


def de_lado(L, giro=0.0, baja=0.0, cabeza=(0, 0), rot=0.0, ala=(31, 51), alza=0.0):
    """De pie y de perfil: así se sienta, y así se asoma a oler."""
    L.de_pie(giro, 1.03, 1 - baja)
    L.pieza(L.Qg, girar(suave((22, 50), (13, 55), (12, 58), (24, 57)), 4 * posturas.onda(L), (22, 53)), PLUMA, shade=PLUMA_SH)
    qg = L.Qg
    L.Qg = L.Q
    lado_pierna(L, 33, (33, 58.6), True)
    L.Qg = qg
    lado_cuerpo(L)
    L.Qg = L.Q
    lado_pierna(L, 28, (28, 58.6 - alza), False)
    L.Qg = qg
    L.perfil(*cabeza, rot, antes=copete_lado)
    lado_brazo(L, (33, 42.5), ala, False)


def sentarse(L):
    """Plantado en el sitio, con la barriga descansando en los pies."""
    b = posturas.RESPIRA[L.i]
    de_lado(L, 0, 0.12 - 0.02 * b, (0, 4.4 - b), 0, (30, 51 + b))


def olfatear(L):
    """Se inclina a mirar de cerca, con las aletas hacia atrás."""
    h = posturas.HUSMEA[L.i] * L.mover
    de_lado(L, 14 + h, 0.06, (9, 9 + h), 9 + h, (22, 47 - h))
    posturas.soplos(L, 61, 54)


def acicalarse(L):
    """Se atusa las plumas del costado con el pico."""
    s = posturas.onda(L) * L.mover
    L.de_pie(0, 1.03, 0.97)
    piernas(L)
    cuerpo(L)
    brazo(L, (21.5, 41.5), (16, 50), 0)
    brazo(L, (43.5, 42), (57, 40 + 2 * s), 1)
    L.cara(4, 6 + 1.6 * s, 12 + 2 * s, antes=detras)


def cadaver(L):
    """De espaldas en el hielo: la barriga blanca al cielo y las patas tiesas."""
    Q = L.Q
    alto = 9.6 * L.gordura
    y = 61 - alto
    t = 3 * L.tic
    for x, dx, col in ((56, 0, PATA_SH), (53, t, PATA)):
        L.pieza(Q, union(gota(x - 3, y - 2, x + 2 + dx * 0.5, y - 8, 2.2, 2.0), ell(x + 2.4 + dx, y - 11, 2.6, 4.4, 14)), col)
    m = L.pieza(Q, sup(41, y, 18, alto, 2.2), PLUMA, shade=PLUMA_SH)
    L.dentro(Q, m, ell(42, y - alto * 0.55, 15.5, alto * 0.95), BLANCO)
    L.costillas(m, 38, y - alto * 0.4, BLANCO_SH)
    L.cara(-11, 15, -78, antes=detras)
    L.pieza(Q, gota(34, y + 1, 44, 59, 4.2, 2.6), PLUMA, shade=PLUMA_SH, hi=PLUMA_HI)



ZONAS_COLOR = {
    'principal': ['PLUMA', 'PLUMA_SH', 'PLUMA_HI', 'PLUMA_FAR', 'OUT'],
    'secundario': ['BLANCO', 'BLANCO_SH'],
    'ojos': ['EYE', 'EYE_HI', 'LID'],
}
c.montar(g, globals(), 'pinguino', ZONAS_COLOR, BURBUJA, GLIFOS)

g.ANIMS['stretch'] = [dict(p) for p in posturas.ESTIRON_DE_PIE]  # con las aletas en alto

if __name__ == '__main__':
    c.principal(g, globals(), 'pinguino', 'Pingüino', sys.argv[1:])
