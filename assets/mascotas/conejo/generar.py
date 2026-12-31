"""Genera las 20 spritesheets del conejo (6 frames de 128x128, 768x128 en total).

Reutiliza las poses, efectos y utilidades del generador del panda
(../panda/generar.py) y solo cambia el dibujo del personaje:
pelo lila, orejas largas, barriga rosa, colita y zanahoria en vez de bambú.
El conejo se dibuja algo más pequeño (BASE) para que las orejas quepan al saltar.
Uso:  python generar.py
"""
import importlib.util
import math
import os
import shutil
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(AQUI))
import posturas  # noqa: E402

PANDA = os.path.join(AQUI, '..', 'panda', 'generar.py')
_spec = importlib.util.spec_from_file_location('panda_generar', PANDA)
g = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(g)

C, part, glyph, ell, cap, fwd, coords = g.C, g.part, g.glyph, g.ell, g.cap, g.fwd, g.coords
T, R, S, G, PIV, NECK = g.T, g.R, g.S, g.G, g.PIV, g.NECK
BASE = 0.74  # más pequeño que el panda (0.85): las orejas son largas

# ---------------------------------------------------------------- paleta
OUT = C(84, 64, 118)
FUR = C(216, 208, 238)
FUR_SH = C(190, 180, 222)
FUR_HI = C(236, 232, 250)
FUR_FAR = C(184, 174, 214)
BELLY = C(250, 208, 218)
BELLY_SH = C(238, 184, 200)
EAR_IN = C(246, 156, 174)
TAIL_COL = C(252, 250, 255)
EYE = C(30, 18, 34)
LID = C(84, 58, 112)
CARROT = C(246, 140, 50)
CARROT_SH = C(222, 108, 36)
CARROT_LINE = C(186, 84, 28)
LEAF = C(126, 192, 92)
LEAF_SH = C(86, 152, 72)

g.OUT = OUT
g.EYE = EYE
g.LID = LID
g.GCOL.update({'K': EYE, 'L': LID, 'O': OUT, 'k': EYE, 'C': CARROT, 'g': LEAF, 'f': CARROT})

# ojos grandes (6 de ancho) y párpados oscuros
g.EYES = {
    'open':    ([".KKKK.", "KWWKKK", "KWWKKK", "KKKKWK", "KKKKKK", ".KKKK."], False),
    'blink':   (["LLLLLL"], False),
    'happy':   ([".LLLL.", "L....L"], False),
    'sleep':   (["L....L", ".LLLL."], False),
    'half':    (["LLLLLL", "KKKKKK", "KWWKKK", ".KKKK."], False),
    'squeeze': (["LL....", "..LL..", "....L.", "..LL..", "LL...."], True),
    'sad':     ([".KKKK.", "KWWKKK", "KWWKKK", "KKKKKK", "KKKKKK", ".BBBB."], False),
    'shiny':   ([".KKKK.", "KWWKKK", "KWWKKK", "KKKKKK", "KKKWWK", ".KKKK."], False),
    'wide':    ([".KKKK.", "KWWWWK", "KWKKWK", "KWKKWK", "KWWWWK", ".KKKK."], False),
    'angry':   (["KK....", "KKKK..", "KWWKKK", "KKKKKK", ".KKKK."], True),
    'sick':    (["LLLLLL", "KKKKKK", ".KKKK."], False),
    'dead':    (["LL..LL", ".LLLL.", "..LL..", ".LLLL.", "LL..LL"], False),
}

# burbuja de hambre con una zanahoria
g.BUBBLE = ["...wwwwwww...", ".wwwwwwwwwww.", ".wwwwwwwgwgw.", "wwwwwwwwggwww", "wwwwwwwCCwwww",
            "wwwwwwCCCwwww", "wwwwwCCCwwwww", "wwwwCCCwwwwww", ".wwCCwwwwwww.", ".wwCwwwwwwww.",
            "...wwwwwww..."]


def union(*fs):
    def f(qx, qy):
        m = fs[0](qx, qy)
        for h in fs[1:]:
            m = m | h(qx, qy)
        return m
    return f


def inside(cv, Q, mask, f, col):
    cv[mask & f(*Q)] = col


def long_ear(cv, Q, cx, cy, rx, ry, ang, col=FUR, inner_col=EAR_IN):
    part(cv, Q, ell(cx, cy, rx, ry, ang), col, shade=FUR_SH if col is FUR else None, sh=(0.8, 1.2))
    if inner_col is not None:
        a = math.radians(ang)
        part(cv, Q, ell(cx - math.sin(a) * 1.2, cy + math.cos(a) * 1.2, rx * 0.5, ry * 0.72, ang),
             inner_col, outline=False)


def draw_carrot(cv, Q, ax, ay, bx, by):
    """Zanahoria sostenida entre las patitas: punta en (ax, ay), hojas en (bx, by)."""
    vx, vy = bx - ax, by - ay
    L = math.hypot(vx, vy)
    ux, uy = vx / L, vy / L
    ang = math.degrees(math.atan2(vy, vx))
    for dx, dy, a in ((1.5, -2.5, -35), (3.0, -1.0, 10)):  # hojas
        part(cv, Q, ell(bx + dx, by + dy, 3.2, 1.3, a), LEAF, shade=LEAF_SH, sh=(0.4, 0.6))
    body = union(cap(ax + ux * 2, ay + uy * 2, ax + vx * 0.5, ay + vy * 0.5, 2.0),
                 cap(ax + vx * 0.45, ay + vy * 0.45, bx - ux * 2.5, by - uy * 2.5, 3.0))
    m = part(cv, Q, body, CARROT, shade=CARROT_SH, sh=(0.0, 1.0))
    t = ((Q[0] - ax) * ux + (Q[1] - ay) * uy)
    n = (-(Q[0] - ax) * uy + (Q[1] - ay) * ux)
    for d, side in ((L * 0.35, -1), (L * 0.55, 1), (L * 0.75, -1)):  # rayitas
        cv[m & (np.abs(t - d) < 0.5) & (n * side > 0.3)] = CARROT_LINE


# ---------------------------------------------------------------- de frente
def cara(cv, Mh, p):
    """La cabeza de frente, con su cara. Devuelve dónde cae cada cosa."""
    Qh = coords(Mh)
    # `orejas`: cuánto las echa hacia atrás (al dormir y al correr)
    o = p.get('orejas', 0)
    long_ear(cv, coords(Mh @ R(-o, (22.5, 13))), 22.5, 4.0, 5.4, 10.5, -9)
    long_ear(cv, coords(Mh @ R(o, (41.5, 13))), 41.5, 4.0, 5.4, 10.5, 9)
    part(cv, Qh, ell(32, 24, 19.5, 16.0), FUR, shade=FUR_SH)
    if p['blush']:
        col, rx, ry = g.BLUSHES[p['blush']]
        for cx in (17.8, 46.2):
            part(cv, Qh, ell(cx, 32.2, rx, ry), col, outline=False)

    k = round((p['rot'] + p['hrot']) / 90)
    rows, mir = g.EYES[p['eyes']]
    for side, bx in ((0, 24), (1, 40)):
        ax, ay = fwd(Mh, (bx, 26.0))
        glyph(cv, rows, ax + p['look'], ay, k, mirror=(side == 1 and mir))
        if p['brows']:
            ax, ay = fwd(Mh, (bx - 0.5 if side == 0 else bx + 0.5, 17.8))
            glyph(cv, g.BROWS[p['brows']], ax, ay, k, mirror=(side == 1))
    ax, ay = fwd(Mh, (32, 31.4))
    glyph(cv, g.MOUTHS[p['mouth']], ax, ay, k, valign='t')
    return {'Mh': Mh, 'eL': fwd(Mh, (24, 26.0)), 'eR': fwd(Mh, (40, 26.0)),
         'm': fwd(Mh, (32, 31.4)), 'top': fwd(Mh, (32, 7.0)),
         'hl': fwd(Mh, (13, 20)), 'hr': fwd(Mh, (51, 20)), 'hrt': fwd(Mh, (54, 9))}


def render(p, with_fx=True):
    cv = np.zeros((G, G, 4), np.uint8)
    Mg = T(p['ox'], p['oy']) @ R(p['rot'], PIV) @ S(p['sx'], p['sy'], PIV) @ S(BASE * g.CHAR_SCALE, BASE * g.CHAR_SCALE, PIV)
    Mh = g.cabeza_M(Mg @ T(p['hdx'], p['hdy']) @ R(p['hrot'], NECK))
    Qg = coords(g.body_M(Mg))
    if with_fx:
        for fx in p['fx']:
            if fx[0] == 'confetti':
                g.draw_fx(cv, fx, None)

    for cx, (dx, dy) in ((25, p['ll']), (39, p['rl'])):
        part(cv, Qg, ell(cx + dx, 57.6 + dy, 5.6, 4.2), FUR, hi=FUR_HI)
    body = part(cv, Qg, ell(32, 47, 13.5, 11.5), FUR, shade=FUR_SH)
    belly = ell(32, 49.5, 9.0, 8.6)
    inside(cv, Qg, body, belly, BELLY)
    inside(cv, Qg, body, lambda qx, qy: belly(qx, qy) & ~belly(qx + 1.0, qy + 1.4), BELLY_SH)
    g.ribs(cv, Qg, body & belly(*Qg), BELLY_SH)

    def arms():
        for sh, hd in (((21.5, 41.5), p['lh']), ((42.5, 41.5), p['rh'])):
            part(cv, Qg, cap(sh[0], sh[1], hd[0], hd[1], 3.8), FUR, hi=FUR_HI)

    if not p['front']:
        arms()

    A = cara(cv, Mh, p)

    if p['front']:
        arms()
    if p['bamboo']:  # la zanahoria delante de las patitas
        draw_carrot(cv, Qg, *p['bamboo'])

    if with_fx:
        for fx in p['fx']:
            if fx[0] != 'confetti':
                g.draw_fx(cv, fx, A)
    return cv


# ---------------------------------------------------------------- de perfil
g.SIDE_MOUTHS = {
    'w':    ["KK", "K.", ".K"],
    'pant': ["KK.", "K..", "KKK", "RR."],
}


def cara_de_lado(cv, Mh, p):
    """La cabeza de perfil."""
    Qh = coords(Mh)
    Qo = coords(Mh @ R(-p.get('orejas', 0), (30, 12)))
    long_ear(cv, Qo, 33, 2.5, 4.4, 10.5, -14, col=FUR_FAR, inner_col=None)
    long_ear(cv, Qo, 25.5, 3.5, 5.0, 11.5, -24)
    part(cv, Qh, union(ell(32, 24, 18.5, 16.0), ell(46, 29.8, 5.4, 4.5)), FUR, shade=FUR_SH)
    if not p.get('palida'):
        part(cv, Qh, ell(40.5, 33.4, 2.8, 1.8), g.BLUSH, outline=False)
    ax, ay = fwd(Mh, (40.6, 25.8))
    glyph(cv, g.EYES[p['eyes']][0], ax, ay)
    ax, ay = fwd(Mh, (51.0, 28.2))
    glyph(cv, g.SIDE_MOUTHS[p['mouth']], ax, ay, valign='t')


def render_side(p):
    cv = np.zeros((G, G, 4), np.uint8)
    Mg = T(p['ox'], p['oy']) @ R(p['rot'], PIV) @ S(BASE * g.CHAR_SCALE, BASE * g.CHAR_SCALE, PIV)
    Mh = g.cabeza_M(Mg @ T(0, p['hdy']) @ R(p['hrot'], NECK), 'lado')
    Qg = coords(g.body_M(Mg))
    (nfx, nfl), (ffx, ffl) = p['nf'], p['ff']

    part(cv, Qg, cap(29, 42.5, *p['fh'], 3.4), FUR_FAR)
    part(cv, Qg, cap(33, 55, 33 + ffx, 58.3 - ffl, 3.7), FUR_FAR)
    body = part(cv, Qg, ell(31, 47.5, 12.5, 10.5), FUR, shade=FUR_SH)
    inside(cv, Qg, body, ell(37.5, 49.5, 6.5, 7.5), BELLY)
    part(cv, Qg, ell(18.2, 48.5, 3.6, 3.6), TAIL_COL, shade=FUR_HI, sh=(0.6, 0.9))   # colita
    part(cv, Qg, cap(29, 55, 29 + nfx, 58.3 - nfl, 3.7), FUR, hi=FUR_HI)

    cara_de_lado(cv, Mh, p)
    part(cv, Qg, cap(33, 42.5, *p['nh'], 3.5), FUR, hi=FUR_HI)

    for fx in p['fx']:
        if fx[0] == 'speed':
            ph = fx[1]
            for n, y in enumerate((28, 37, 46)):
                ln = 3 + (n + ph) % 3
                for k in range(ln):
                    cv[y + (ph % 2), 1 + k + (ph % 3)] = g.PUFF_OUT
        elif fx[0] == 'puff':
            glyph(cv, g.PUFF_S, fx[1], fx[2], outline=g.PUFF_OUT)
    return cv[:, ::-1].copy() if p['flip'] else cv


# las patitas sujetan la zanahoria por debajo, cerca de los extremos
for pose in g.ANIMS['eat']:
    ax, ay, bx, by = pose['bamboo']
    pose['bamboo'] = (ax + 1, ay + 1, bx - 1, by - 1)
    pose['lh'], pose['rh'] = (24, ay + 3), (40, by + 1.5)

# ---------------------------------------------------------------- dormir y correr
def dormir(L):
    """Agazapado como un pan de molde, con las orejas echadas atrás."""
    Q = L.Qb
    part(L.cv, Q, ell(60, 51, 4.6, 4.6), TAIL_COL, shade=FUR_HI, sh=(0.6, 0.9))
    lomo = part(L.cv, Q, posturas.sup(38.5, 48, 21.5, 13.4, 2.2), FUR, shade=FUR_SH)
    L.costillas(lomo, 38, 46, FUR_SH)
    part(L.cv, Q, ell(48.5, 52.5, 10.5, 8.6), FUR, hi=FUR_HI)
    part(L.cv, L.Q, ell(48, 59.4, 8.2, 2.6), FUR, hi=FUR_HI)
    L.p['orejas'] = 58 - 30 * L.alza - (5 if L.i == 4 else 0)
    L.cara(-9, 17, 0)
    for x in (17.5, 28.5):
        part(L.cv, L.Q, ell(x, 59.4, 4.6, 2.6), FUR, hi=FUR_HI)


def correr(L):
    """A brincos: empujan las dos de atrás y las orejas van a rastras del aire."""
    def cola(L, x, y):
        part(L.cv, L.Q, ell(x - 0.5, y, 4.2, 4.2), TAIL_COL, shade=FUR_HI, sh=(0.6, 0.9))
    L.p['orejas'] = (24, 44, 52, 40, 16, 8)[L.i] * L.mover
    posturas.cuadrupedo(L, posturas.BRINCOS, pelo=FUR, sombra=FUR_SH, brillo=FUR_HI, lejos=FUR_FAR, barriga=BELLY,
                        rx=16, ry=9.8, r=3.6, cola=cola, cabeza=(11, 5))


def correr_frente(L):
    L.p['orejas'] = 14 + 14 * abs(math.sin(2 * math.pi * L.i / 6))
    posturas.cuadrupedo_frente(L, pelo=FUR, sombra=FUR_SH, brillo=FUR_HI, lejos=FUR_FAR, juntas=True, salto=8)


def nuca(L):
    """La cabeza por detrás: las orejas no enseñan el rosa."""
    o = L.p.get('orejas', 0)
    long_ear(L.cv, coords(L.Mh @ R(-o, (22.5, 13))), 22.5, 4.0, 5.4, 10.5, -9, inner_col=None)
    long_ear(L.cv, coords(L.Mh @ R(o, (41.5, 13))), 41.5, 4.0, 5.4, 10.5, 9, inner_col=None)
    part(L.cv, L.Qh, ell(32, 24, 19.5, 16.0), FUR, shade=FUR_SH)


def correr_espalda(L):
    """Lo último que se ve de un conejo: el pompón."""
    def cola(L, x, y, v):
        part(L.cv, L.Q, ell(x, y - 1, 5.4, 5.0), TAIL_COL, shade=FUR_HI, sh=(0.8, 1.2))
    L.p['orejas'] = 6 + 16 * abs(math.sin(2 * math.pi * L.i / 6))
    posturas.cuadrupedo_espalda(L, pelo=FUR, sombra=FUR_SH, brillo=FUR_HI, lejos=FUR_FAR, planta=EAR_IN, cola=cola,
                                juntas=True, salto=8, r=4.4)


def cola_quieta(L, x, y, v):
    part(L.cv, L.Q, ell(x, y - 2, 4.2, 4.2), TAIL_COL, shade=FUR_HI, sh=(0.6, 0.9))


def cola_quieta4(L, x, y):
    part(L.cv, L.Q, ell(x - 0.5, y, 4.2, 4.2), TAIL_COL, shade=FUR_HI, sh=(0.6, 0.9))


def aspecto():
    """Los colores del cuerpo, leídos al pintar (ver `preparar_zonas`)."""
    return dict(pelo=FUR, sombra=FUR_SH, brillo=FUR_HI, lejos=FUR_FAR, barriga=BELLY)


def sentarse(L):
    posturas.sentado(L, cola=cola_quieta, **{**aspecto(), 'cabeza': (4, 5)})


def olfatear(L):
    posturas.olfateo(L, cola=cola_quieta4, **{**aspecto(), 'cabeza': (8, 15)})


def desperezarse(L):
    posturas.estiron(L, cola=cola_quieta4, **{**aspecto(), 'cabeza': (9, 7)})


def acicalarse(L):
    posturas.aseo(L, 'cara', **aspecto())


def cadaver(L):
    """Patas arriba, con las orejas desmayadas."""
    def cola(L, x, y):
        part(L.cv, L.Q, ell(x + 2, y - 2, 4.2, 4.2), TAIL_COL, shade=FUR_HI, sh=(0.6, 0.9))
    L.p['orejas'] = 40
    posturas.panza_arriba(L, pelo=FUR, sombra=FUR_SH, brillo=FUR_HI, lejos=FUR_FAR, barriga=BELLY, r=3.5, largo=10,
                          cola=cola, cabeza=(-8, 14, -70))


g.render = render
g.render_side = render_side
g.CARA = lambda L: cara(L.cv, L.Mh, L.p)
g.PERFIL = lambda L: cara_de_lado(L.cv, L.Mh, L.p)
g.NUCA = nuca
g.OUTDIR = AQUI
posturas.montar(g, globals())

# Las zonas que se pueden pintar desde la app (ver `preparar_zonas`): la
# primera de cada una es su base. Las lee también ../zonas.py.
ZONAS_COLOR = {
    'principal': ['FUR', 'FUR_SH', 'FUR_HI', 'FUR_FAR', 'OUT'],
    'secundario': ['BELLY', 'BELLY_SH', 'EAR_IN'],
    'ojos': ['EYE', 'LID'],
}

if __name__ == '__main__':
    plantilla = os.path.join(AQUI, 'preview.html')
    if not os.path.exists(plantilla):
        shutil.copy(os.path.join(AQUI, '..', 'panda', 'preview.html'), plantilla)
        html = open(plantilla, encoding='utf-8').read().replace('Panda — animaciones', 'Conejo — animaciones')
        open(plantilla, 'w', encoding='utf-8').write(html)
    g.preparar_zonas(sys.modules[__name__], ZONAS_COLOR, ['draw_carrot'])
    g.main(sys.argv[1:])
