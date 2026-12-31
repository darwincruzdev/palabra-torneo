"""Genera las 20 spritesheets del gatito (6 frames de 128x128, 768x128 en total).

Reutiliza las poses, efectos y utilidades del generador del panda
(../panda/generar.py) y solo cambia el dibujo del personaje:
paleta, orejas en punta, rayas, hocico crema, cola y pescado en vez de bambú.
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
T, R, S, G, BASE, PIV, NECK = g.T, g.R, g.S, g.G, g.BASE, g.PIV, g.NECK

# ---------------------------------------------------------------- paleta
OUT = C(126, 52, 22)
FUR = C(248, 168, 72)
FUR_SH = C(230, 136, 50)
FUR_HI = C(255, 198, 118)
FUR_FAR = C(216, 124, 46)
STRIPE = C(218, 112, 38)
CREAM = C(255, 238, 208)
CREAM_SH = C(246, 214, 172)
EAR_IN = C(246, 152, 150)
EYE = C(32, 20, 18)
LID = C(110, 46, 20)
FISH = C(140, 178, 214)
FISH_SH = C(104, 142, 192)
FISH_FIN = C(118, 160, 206)

g.OUT = OUT          # part() y los contornos usan g.OUT
g.EYE = EYE
g.LID = LID
g.GCOL.update({'K': EYE, 'L': LID, 'O': OUT, 'F': FISH, 'k': EYE, 'f': FISH_SH})  # f: migas de pescado

# ojos más grandes (6 de ancho) y párpados oscuros: el gato no tiene manchas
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

# burbuja de hambre con un pescado
g.BUBBLE = ["...wwwwwww...", ".wwwwwwwwwww.", ".wwwwwwwwwww.", "wwwwFFFwwFwww", "wwwFFFFFFFwww",
            "wwFkFFFFFFwww", "wwwFFFFFFFwww", "wwwwFFFwwFwww", ".wwwwwwwwwww.", ".wwwwwwwwwww.",
            "...wwwwwww..."]


def tri(a, b, c):
    def f(qx, qy):
        d1 = (qx - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (qy - b[1])
        d2 = (qx - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (qy - c[1])
        d3 = (qx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (qy - a[1])
        neg = (d1 < 0) | (d2 < 0) | (d3 < 0)
        pos = (d1 > 0) | (d2 > 0) | (d3 > 0)
        return ~(neg & pos)
    return f


def inner(a, b, c, k=0.55, dy=1.0):
    cx, cy = (a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3 + dy
    return [(cx + (p[0] - cx) * k, cy + (p[1] - cy) * k) for p in (a, b, c)]


def union(*fs):
    def f(qx, qy):
        m = fs[0](qx, qy)
        for h in fs[1:]:
            m = m | h(qx, qy)
        return m
    return f


def inside(cv, Q, mask, f, col):
    """Pinta f solo dentro de mask (rayas y manchas sin salirse)."""
    cv[mask & f(*Q)] = col


def ear(cv, Q, a, b, c, col=FUR, inner_col=EAR_IN):
    part(cv, Q, tri(a, b, c), col, shade=FUR_SH if col is FUR else None, sh=(0.8, 1.2))
    if inner_col is not None:
        part(cv, Q, tri(*inner(a, b, c)), inner_col, outline=False)


def tail(cv, Q, pts, col=FUR, stripes=()):
    f = union(*[cap(*pts[i], *pts[i + 1], 3.2) for i in range(len(pts) - 1)])
    m = part(cv, Q, f, col, shade=FUR_SH, sh=(0.8, 1.0))
    for (x, y, ang) in stripes:
        inside(cv, Q, m, ell(x, y, 1.0, 3.6, ang), STRIPE)


def draw_fish(cv, Q, ax, ay, bx, by):
    """Pescado sostenido entre las patitas: cola en (ax, ay), cabeza en (bx, by)."""
    vx, vy = bx - ax, by - ay
    L = math.hypot(vx, vy)
    ux, uy = vx / L, vy / L
    ang = math.degrees(math.atan2(vy, vx))
    tx, ty = ax + ux * 3.5, ay + uy * 3.5
    part(cv, Q, tri((tx, ty), (ax - uy * 3.4, ay + ux * 3.4), (ax + uy * 3.4, ay - ux * 3.4)), FISH_FIN)
    mx, my = ax + vx * 0.58, ay + vy * 0.58
    part(cv, Q, ell(mx, my, L * 0.4, 3.4, ang), FISH, shade=FISH_SH, sh=(0.0, 1.0))
    ex, ey = bx - ux * 3.2, by - uy * 3.2 - 0.6
    cv[ell(ex, ey, 0.8, 0.8)(*Q)] = EYE


# ---------------------------------------------------------------- de frente
L_EAR = ((12.5, 17.5), (14.5, 3.2), (27.5, 9.5))
R_EAR = tuple((64 - x, y) for x, y in L_EAR)
TAIL = [(40, 56), (48, 55.5), (53, 50.5), (55, 43.5), (54.5, 37)]
TAIL_STRIPES = [(49, 55.2, 80), (53.8, 48.8, 35), (55.2, 41.5, 5)]


def cara(cv, Mh, p):
    """La cabeza de frente, con su cara. Devuelve dónde cae cada cosa."""
    Qh = coords(Mh)
    ear(cv, Qh, *L_EAR)
    ear(cv, Qh, *R_EAR)
    head = part(cv, Qh, ell(32, 24, 20.5, 16.5), FUR, shade=FUR_SH)
    for x, y, rx, ry, a in ((27.5, 11.8, 1.1, 3.3, -12), (32, 10.8, 1.2, 3.7, 0), (36.5, 11.8, 1.1, 3.3, 12),
                            (13.6, 24.5, 3.4, 0.9, -12), (13.9, 28.6, 3.0, 0.85, -4),
                            (50.4, 24.5, 3.4, 0.9, 12), (50.1, 28.6, 3.0, 0.85, 4)):
        inside(cv, Qh, head, ell(x, y, rx, ry, a), STRIPE)
    inside(cv, Qh, head, union(ell(32, 33.6, 8.6, 6.4), ell(32, 28.5, 3.0, 3.5)), CREAM)
    if p['blush']:
        col, rx, ry = g.BLUSHES[p['blush']]
        for cx in (17.3, 46.7):
            part(cv, Qh, ell(cx, 32.4, rx, ry), col, outline=False)

    k = round((p['rot'] + p['hrot']) / 90)
    rows, mir = g.EYES[p['eyes']]
    for side, bx in ((0, 24), (1, 40)):
        ax, ay = fwd(Mh, (bx, 26.0))
        glyph(cv, rows, ax + p['look'], ay, k, mirror=(side == 1 and mir))
        if p['brows']:
            ax, ay = fwd(Mh, (bx - 0.5 if side == 0 else bx + 0.5, 18.0))
            glyph(cv, g.BROWS[p['brows']], ax, ay, k, mirror=(side == 1))
    ax, ay = fwd(Mh, (32, 31.2))
    glyph(cv, g.MOUTHS[p['mouth']], ax, ay, k, valign='t')
    return {'Mh': Mh, 'eL': fwd(Mh, (24, 26.0)), 'eR': fwd(Mh, (40, 26.0)),
         'm': fwd(Mh, (32, 31.2)), 'top': fwd(Mh, (32, 6.0)),
         'hl': fwd(Mh, (12.5, 20)), 'hr': fwd(Mh, (51.5, 20)), 'hrt': fwd(Mh, (53, 7.5))}


def render(p, with_fx=True):
    cv = np.zeros((G, G, 4), np.uint8)
    Mg = T(p['ox'], p['oy']) @ R(p['rot'], PIV) @ S(p['sx'], p['sy'], PIV) @ S(BASE * g.CHAR_SCALE, BASE * g.CHAR_SCALE, PIV)
    Mh = g.cabeza_M(Mg @ T(p['hdx'], p['hdy']) @ R(p['hrot'], NECK))
    Qg = coords(g.body_M(Mg))
    if with_fx:
        for fx in p['fx']:
            if fx[0] == 'confetti':
                g.draw_fx(cv, fx, None)

    tail(cv, Qg, TAIL, stripes=TAIL_STRIPES)
    for cx, (dx, dy) in ((25, p['ll']), (39, p['rl'])):
        part(cv, Qg, ell(cx + dx, 57.6 + dy, 5.6, 4.2), FUR, hi=FUR_HI)
    body = part(cv, Qg, ell(32, 47, 13.5, 11.5), FUR, shade=FUR_SH)
    belly = ell(32, 49.5, 9.0, 8.6)
    inside(cv, Qg, body, belly, CREAM)
    inside(cv, Qg, body, lambda qx, qy: belly(qx, qy) & ~belly(qx + 1.0, qy + 1.4), CREAM_SH)
    g.ribs(cv, Qg, body & belly(*Qg), CREAM_SH)

    def arms():
        for sh, hd in (((21.5, 41.5), p['lh']), ((42.5, 41.5), p['rh'])):
            part(cv, Qg, cap(sh[0], sh[1], hd[0], hd[1], 3.8), FUR, hi=FUR_HI)

    if not p['front']:
        arms()

    A = cara(cv, Mh, p)

    if p['front']:
        arms()
    if p['bamboo']:  # el pescado delante de las patitas, que lo sujetan por debajo
        draw_fish(cv, Qg, *p['bamboo'])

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
SIDE_TAIL = [(19.5, 51), (13, 49), (9.5, 43), (10, 36.5), (13, 32.5)]
SIDE_TAIL_STRIPES = [(13.5, 49.2, 70), (9.8, 42, 95), (11, 35, 130)]


def cara_de_lado(cv, Mh, p):
    """La cabeza de perfil."""
    Qh = coords(Mh)
    ear(cv, Qh, (31, 11), (36.5, 1.8), (43, 12), col=FUR_FAR, inner_col=None)
    ear(cv, Qh, (17, 15), (20.5, 1.5), (31.5, 9))
    head = part(cv, Qh, union(ell(32, 24, 18.5, 16.5), ell(47, 29.6, 6.2, 4.9)), FUR, shade=FUR_SH)
    for x, y, rx, ry, a in ((24, 11.5, 1.1, 3.3, -25), (28.5, 9.8, 1.1, 3.3, -12),
                            (17.5, 25.5, 3.2, 0.9, -10), (17.8, 29.5, 2.9, 0.85, -4)):
        inside(cv, Qh, head, ell(x, y, rx, ry, a), STRIPE)
    inside(cv, Qh, head, ell(46.5, 32.5, 7.0, 4.6), CREAM)
    if not p.get('palida'):
        part(cv, Qh, ell(40.5, 33.6, 2.8, 1.8), g.BLUSH, outline=False)
    ax, ay = fwd(Mh, (40.6, 25.8))
    glyph(cv, g.EYES[p['eyes']][0], ax, ay)
    ax, ay = fwd(Mh, (52.2, 28.0))
    glyph(cv, g.SIDE_MOUTHS[p['mouth']], ax, ay, valign='t')


def render_side(p):
    cv = np.zeros((G, G, 4), np.uint8)
    Mg = T(p['ox'], p['oy']) @ R(p['rot'], PIV) @ S(BASE * g.CHAR_SCALE, BASE * g.CHAR_SCALE, PIV)
    Mh = g.cabeza_M(Mg @ T(0, p['hdy']) @ R(p['hrot'], NECK), 'lado')
    Qg = coords(g.body_M(Mg))
    (nfx, nfl), (ffx, ffl) = p['nf'], p['ff']

    tail(cv, Qg, SIDE_TAIL, stripes=SIDE_TAIL_STRIPES)
    part(cv, Qg, cap(29, 42.5, *p['fh'], 3.4), FUR_FAR)
    part(cv, Qg, cap(33, 55, 33 + ffx, 58.3 - ffl, 3.7), FUR_FAR)
    body = part(cv, Qg, ell(31, 47.5, 12.5, 10.5), FUR, shade=FUR_SH)
    inside(cv, Qg, body, ell(37.5, 49.5, 6.5, 7.5), CREAM)
    for x, y in ((24, 40.5), (21.5, 44.5)):
        inside(cv, Qg, body, ell(x, y, 1.0, 3.2, 35), STRIPE)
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
            glyph(cv, g.PUFF_S, fx[1] - 3, fx[2], outline=g.PUFF_OUT)
    return cv[:, ::-1].copy() if p['flip'] else cv


# las patitas sujetan el pescado por debajo, cerca de los extremos
for pose in g.ANIMS['eat']:
    ax, ay, bx, by = pose['bamboo']
    pose['bamboo'] = (ax + 1, ay, bx - 1, by)
    pose['lh'], pose['rh'] = (24, ay + 2.5), (40, by + 2.5)

# ---------------------------------------------------------------- dormir y correr
def dormir(L):
    """Hecho un ovillo, con la cola por delante."""
    Q = L.Qb
    lomo = part(L.cv, Q, posturas.sup(37.5, 48, 23, 13.2, 2.1), FUR, shade=FUR_SH)
    for x, y, a in ((33, 37.6, -8), (40, 37.2, 4), (47, 39.2, 18), (53.5, 43, 36)):
        L.dentro(Q, lomo, ell(x, y, 1.2, 4.0, a), STRIPE)
    L.costillas(lomo, 38, 47, FUR_SH)
    part(L.cv, Q, ell(49, 53, 9.5, 8), FUR, hi=FUR_HI)
    L.cara(-10, 16.5, -6)
    tail(L.cv, L.Q, [(59, 52), (57, 57.4), (49, 59), (38, 59), (27, 58.4)],
         stripes=((55, 58, 62), (45.5, 59, 0), (37, 59, 0)))


def correr(L):
    """Galope elástico: se estira y se encoge entero."""
    def cola(L, x, y):
        v = 2.5 * math.sin(2 * math.pi * L.i / 6)
        tail(L.cv, L.Q, [(x + 2, y), (x - 4, y - 2 + v * .4), (x - 7.5, y - 8 + v), (x - 5, y - 14 + v)],
             stripes=((x - 6, y - 5 + v * .7, 60), (x - 7, y - 10.5 + v, 100)))

    def lomo(L, m, cx, cy, rx, ry):
        for d in (-9, -4, 1):
            L.dentro(L.Q, m, ell(cx + d, cy - ry + 1.5, 1.1, 3.4, 12), STRIPE)
    posturas.cuadrupedo(L, posturas.GALOPE, pelo=FUR, sombra=FUR_SH, brillo=FUR_HI, lejos=FUR_FAR, barriga=CREAM,
                        ry=8.6, r=3.2, cola=cola, encima=lomo)


def correr_frente(L):
    def cola(L, x, y):
        tail(L.cv, L.Q, [(36, 44), (46, 36), (x + 12, y - 8), (x + 9, y - 14)])
    posturas.cuadrupedo_frente(L, pelo=FUR, sombra=FUR_SH, brillo=FUR_HI, lejos=FUR_FAR, cola=cola)


def nuca(L):
    """La cabeza por detrás, con las rayas que le bajan por la nuca."""
    ear(L.cv, L.Qh, *L_EAR, inner_col=None)
    ear(L.cv, L.Qh, *R_EAR, inner_col=None)
    head = part(L.cv, L.Qh, ell(32, 24, 20.5, 16.5), FUR, shade=FUR_SH)
    for x, y, rx, ry, a in ((26.5, 13, 1.1, 4.6, -10), (32, 13, 1.2, 6, 0), (37.5, 13, 1.1, 4.6, 10),
                            (14.5, 24.5, 4, 0.9, -12), (15.5, 29, 3.6, 0.9, -4), (49.5, 24.5, 4, 0.9, 12), (48.5, 29, 3.6, 0.9, 4)):
        inside(L.cv, L.Qh, head, ell(x, y, rx, ry, a), STRIPE)


def correr_espalda(L):
    """Se va, con la cola bien alta."""
    def cola(L, x, y, v):
        tail(L.cv, L.Q, [(x, y + 2), (x + v, y - 5), (x + 3 * v, y - 12), (x + 6 * v, y - 18)],
             stripes=((x + v, y - 4, 90), (x + 2.5 * v, y - 10, 90), (x + 5 * v, y - 15.5, 90)))

    def lomo(L, m, sube):
        for y in (41, 46, 51):
            for s in (-1, 1):
                L.dentro(L.Q, m, ell(32 + s * 11, y - sube, 4.2, 0.9, s * 14), STRIPE)
    posturas.cuadrupedo_espalda(L, pelo=FUR, sombra=FUR_SH, brillo=FUR_HI, lejos=FUR_FAR, planta=EAR_IN, cola=cola, encima=lomo)


def cola_quieta(L, x, y, v):
    tail(L.cv, L.Q, [(x + 4, y), (x - 3, y + 0.5), (x - 8, y - 4), (x - 8 - 2.5 * v, y - 11)],
         stripes=((x - 5, y - 1.5, 40), (x - 8, y - 7, 90)))


def cola_quieta4(L, x, y):
    v = 2 * posturas.onda(L)
    tail(L.cv, L.Q, [(x + 2, y), (x - 3, y - 5), (x - 4 + v * 0.5, y - 12), (x - 1 + v, y - 18)],
         stripes=((x - 3, y - 6, 80), (x - 3.5 + v * 0.5, y - 12, 90)))


def lomo_rayado(L, m, cx, cy, rx, ry):
    for d in (-9, -4, 1):
        L.dentro(L.Q, m, ell(cx + d, cy - ry + 1.5, 1.1, 3.4, 12), STRIPE)


def cola_frente(L, x, y, v):
    tail(L.cv, L.Q, [(x - 2, y), (x + 7, y - 1), (x + 10, y - 7), (x + 8 + 2 * v, y - 13)],
         stripes=((x + 8, y - 3, 40), (x + 9.5, y - 8, 90)))


def aspecto():
    """Los colores del cuerpo, leídos al pintar (ver `preparar_zonas`)."""
    return dict(pelo=FUR, sombra=FUR_SH, brillo=FUR_HI, lejos=FUR_FAR, barriga=CREAM)


def sentarse(L):
    posturas.sentado(L, cola=cola_quieta, **aspecto())


def olfatear(L):
    posturas.olfateo(L, cola=cola_quieta4, **{**aspecto(), 'encima': lomo_rayado})


def desperezarse(L):
    posturas.estiron(L, cola=cola_quieta4, **{**aspecto(), 'encima': lomo_rayado})


def acicalarse(L):
    posturas.aseo(L, 'lamer', cola=cola_frente, **aspecto())


def cadaver(L):
    """Se le acabó la séptima. La cola, tirada."""
    def cola(L, x, y):
        tail(L.cv, L.Q, [(x - 2, y), (x + 3, y + 0.4), (x + 6, y - 2.5), (x + 6.5, y - 7)],
             stripes=((x + 3, y, 80), (x + 6.4, y - 4.5, 10)))
    posturas.panza_arriba(L, pelo=FUR, sombra=FUR_SH, brillo=FUR_HI, lejos=FUR_FAR, barriga=CREAM, cx=41, rx=15.5,
                          largo=10.5, r=3.1, cola=cola, cabeza=(-12, 15, -62))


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
    'principal': ['FUR', 'FUR_SH', 'FUR_HI', 'FUR_FAR', 'STRIPE', 'OUT'],
    'secundario': ['CREAM', 'CREAM_SH', 'EAR_IN'],
    'ojos': ['EYE', 'LID'],
}

if __name__ == '__main__':
    plantilla = os.path.join(AQUI, 'preview.html')
    if not os.path.exists(plantilla):
        shutil.copy(os.path.join(AQUI, '..', 'panda', 'preview.html'), plantilla)
        html = open(plantilla, encoding='utf-8').read().replace('Panda — animaciones', 'Gatito — animaciones')
        open(plantilla, 'w', encoding='utf-8').write(html)
    g.preparar_zonas(sys.modules[__name__], ZONAS_COLOR, ['draw_fish'])
    g.main(sys.argv[1:])
