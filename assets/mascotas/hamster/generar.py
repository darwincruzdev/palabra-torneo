"""Genera las 20 spritesheets del hámster (6 frames de 128x128, 768x128 en total).

Reutiliza las poses, efectos y utilidades del generador del panda
(../panda/generar.py) y solo cambia el dibujo del personaje:
cuerpo redondito, mofletes crema, orejas redondas, rayas y pipa de girasol.
Uso:  python generar.py
"""
import importlib.util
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
OUT = C(130, 58, 24)
FUR = C(246, 172, 80)
FUR_SH = C(228, 140, 56)
FUR_HI = C(255, 202, 124)
FUR_FAR = C(216, 130, 52)
STRIPE = C(214, 116, 40)
CREAM = C(255, 238, 206)
CREAM_SH = C(244, 212, 170)
EAR_IN = C(244, 150, 150)
EYE = C(30, 18, 16)
LID = C(116, 50, 20)
SEED = C(72, 62, 64)
SEED_LINE = C(232, 222, 204)

g.OUT = OUT
g.EYE = EYE
g.LID = LID
g.GCOL.update({'K': EYE, 'L': LID, 'O': OUT, 'k': EYE, 'D': SEED, 'd': SEED_LINE,
               'f': C(206, 186, 150)})  # f: migas de pipa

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

# burbuja de hambre con una pipa
g.BUBBLE = ["...wwwwwww...", ".wwwwwwwwwww.", ".wwwwwDwwwww.", "wwwwwDDDwwwww", "wwwwDDdDDwwww",
            "wwwwDDdDDwwww", "wwwwDDdDDwwww", "wwwwDDdDDwwww", ".wwwwDDDwwww.", ".wwwwwwwwwww.",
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


def round_ear(cv, Q, cx, cy, r, col=FUR, inner_col=EAR_IN):
    part(cv, Q, ell(cx, cy, r, r), col, hi=FUR_HI if col is FUR else None)
    if inner_col is not None:
        part(cv, Q, ell(cx + (0.4 if cx < 32 else -0.4), cy + 0.8, r * 0.55, r * 0.55), inner_col, outline=False)


def draw_seed(cv, Q, cx, cy):
    """Pipa de girasol vertical, punta hacia arriba."""
    m = part(cv, Q, union(ell(cx, cy + 0.8, 2.8, 3.6), ell(cx, cy - 2.2, 1.6, 2.2)), SEED)
    cv[m & ell(cx, cy, 0.55, 3.6)(*Q)] = SEED_LINE


# ---------------------------------------------------------------- de frente
def cara(cv, Mh, p):
    """La cabeza de frente, con su cara. Devuelve dónde cae cada cosa."""
    Qh = coords(Mh)
    round_ear(cv, Qh, 14.5, 11.5, 6.2)
    round_ear(cv, Qh, 49.5, 11.5, 6.2)
    head = part(cv, Qh, ell(32, 25, 21.5, 16.5), FUR, shade=FUR_SH)
    for x, y, rx, ry, a in ((27.5, 12.0, 1.1, 3.2, -12), (32, 11.0, 1.2, 3.6, 0), (36.5, 12.0, 1.1, 3.2, 12)):
        inside(cv, Qh, head, ell(x, y, rx, ry, a), STRIPE)
    cheeks = union(ell(32, 35.0, 15.5, 7.2), ell(32, 29.5, 4.2, 4.0))
    inside(cv, Qh, head, cheeks, CREAM)
    if p['blush']:
        col, rx, ry = g.BLUSHES[p['blush']]
        for cx in (16.8, 47.2):
            part(cv, Qh, ell(cx, 32.4, rx, ry), col, outline=False)

    k = round((p['rot'] + p['hrot']) / 90)
    rows, mir = g.EYES[p['eyes']]
    for side, bx in ((0, 23), (1, 41)):
        ax, ay = fwd(Mh, (bx, 26.2))
        glyph(cv, rows, ax + p['look'], ay, k, mirror=(side == 1 and mir))
        if p['brows']:
            ax, ay = fwd(Mh, (bx - 0.5 if side == 0 else bx + 0.5, 18.0))
            glyph(cv, g.BROWS[p['brows']], ax, ay, k, mirror=(side == 1))
    ax, ay = fwd(Mh, (32, 30.8))
    glyph(cv, g.MOUTHS[p['mouth']], ax, ay, k, valign='t')
    return {'Mh': Mh, 'eL': fwd(Mh, (23, 26.2)), 'eR': fwd(Mh, (41, 26.2)),
         'm': fwd(Mh, (32, 30.8)), 'top': fwd(Mh, (32, 8.0)),
         'hl': fwd(Mh, (11.5, 21)), 'hr': fwd(Mh, (52.5, 21)), 'hrt': fwd(Mh, (51, 5))}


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
        part(cv, Qg, ell(cx + dx, 58.0 + dy, 5.6, 3.8), FUR, hi=FUR_HI)
    body = part(cv, Qg, ell(32, 47, 15.5, 11.8), FUR, shade=FUR_SH)
    belly = ell(32, 49, 10.5, 9.2)
    inside(cv, Qg, body, belly, CREAM)
    inside(cv, Qg, body, lambda qx, qy: belly(qx, qy) & ~belly(qx + 1.0, qy + 1.4), CREAM_SH)
    g.ribs(cv, Qg, body & belly(*Qg), CREAM_SH)

    def arms():
        for sh, hd in (((21.5, 41.5), p['lh']), ((42.5, 41.5), p['rh'])):
            part(cv, Qg, cap(sh[0], sh[1], hd[0], hd[1], 3.6), FUR, hi=FUR_HI)

    if not p['front']:
        arms()

    A = cara(cv, Mh, p)

    if p['front']:
        arms()
    if p['bamboo']:  # pipa delante de las patitas
        ax, ay, bx, by = p['bamboo']
        draw_seed(cv, Qg, (ax + bx) / 2, (ay + by) / 2 - 1)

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
    round_ear(cv, Qh, 34, 6.5, 5.0, col=FUR_FAR, inner_col=None)
    round_ear(cv, Qh, 24.5, 7.8, 5.8)
    head = part(cv, Qh, union(ell(32, 25, 19.5, 16.5), ell(46, 30, 5.6, 4.6)), FUR, shade=FUR_SH)
    for x, y, a in ((25, 12, -25), (29.5, 10.2, -12)):
        inside(cv, Qh, head, ell(x, y, 1.1, 3.2, a), STRIPE)
    inside(cv, Qh, head, union(ell(41, 34.5, 11, 6.2), ell(47, 31.5, 5, 3.6)), CREAM)
    if not p.get('palida'):
        part(cv, Qh, ell(39.5, 32.5, 2.8, 1.8), g.BLUSH, outline=False)
    ax, ay = fwd(Mh, (40.2, 25.8))
    glyph(cv, g.EYES[p['eyes']][0], ax, ay)
    ax, ay = fwd(Mh, (50.8, 28.4))
    glyph(cv, g.SIDE_MOUTHS[p['mouth']], ax, ay, valign='t')


def render_side(p):
    cv = np.zeros((G, G, 4), np.uint8)
    Mg = T(p['ox'], p['oy']) @ R(p['rot'], PIV) @ S(BASE * g.CHAR_SCALE, BASE * g.CHAR_SCALE, PIV)
    Mh = g.cabeza_M(Mg @ T(0, p['hdy']) @ R(p['hrot'], NECK), 'lado')
    Qg = coords(g.body_M(Mg))
    (nfx, nfl), (ffx, ffl) = p['nf'], p['ff']

    part(cv, Qg, cap(29, 42.5, *p['fh'], 3.3), FUR_FAR)
    part(cv, Qg, cap(33, 55.5, 33 + ffx, 58.6 - ffl, 3.4), FUR_FAR)
    body = part(cv, Qg, ell(31, 47.5, 14, 11), FUR, shade=FUR_SH)
    inside(cv, Qg, body, ell(38.5, 50, 7, 7.5), CREAM)
    part(cv, Qg, cap(29, 55.5, 29 + nfx, 58.6 - nfl, 3.4), FUR, hi=FUR_HI)

    cara_de_lado(cv, Mh, p)
    part(cv, Qg, cap(33, 42.5, *p['nh'], 3.3), FUR, hi=FUR_HI)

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


# sujeta la pipa con las dos patitas juntas
for pose in g.ANIMS['eat']:
    ax, ay, bx, by = pose['bamboo']
    pose['lh'], pose['rh'] = (28.5, ay + 2.5), (35.5, by + 2.5)

# ---------------------------------------------------------------- dormir y correr
PAJA = C(236, 206, 128)
PAJA_SH = C(206, 166, 88)
PAJA_OUT = C(150, 110, 54)


def cama(cv, Q, delante):
    """Su nido de paja: el montón detrás y las briznas sueltas por delante."""
    f = posturas.sup(32, 59 if delante else 57, 30, 3.4 if delante else 6.5, 2.2)
    m = f(*Q)
    cv[g.dil(m) & ~m] = PAJA_OUT
    cv[m] = PAJA
    for j, x in enumerate(range(4, 62, 5)):
        lado = 2.6 if j % 2 else -2.6
        cv[m & cap(x - lado, 55, x + lado, 62, 0.55)(*Q)] = PAJA_SH
    if delante:
        for x, y, dx in ((3, 57, -3), (12, 57, 3), (51, 57, -3), (60, 57, 3)):
            cv[cap(x, y, x + dx, y - 4, 0.55)(*Q)] = PAJA_SH


def dormir(L):
    """Una bola con la cara metida en la barriga, en su nido."""
    Q = L.Qb
    cama(L.cv, L.Q, False)
    bola = part(L.cv, Q, posturas.sup(32, 43.5, 25, 18.5, 2.1), FUR, shade=FUR_SH)
    for x, a in ((26, -12), (32, 0), (38, 12)):
        L.dentro(Q, bola, ell(x, 26.8, 1.3, 3.6, a), STRIPE)
    L.cara(0, 17, 0, 0.86)
    for x in (27.5, 36.5):
        part(L.cv, L.Q, ell(x, 55.6 - 5 * L.alza, 3.6, 2.9), FUR, hi=FUR_HI)
    cama(L.cv, L.Q, True)


def correr(L):
    """Pegado al suelo, con las patitas a toda velocidad."""
    def cola(L, x, y):
        part(L.cv, L.Q, ell(x, y + 3, 2.2, 2.0), FUR)
    posturas.cuadrupedo(L, posturas.CORRETEO, pelo=FUR, sombra=FUR_SH, brillo=FUR_HI, lejos=FUR_FAR, barriga=CREAM,
                        cx=24, cy=49, rx=16.5, ry=10.6, r=2.7, cola=cola, cabeza=(10, 11), muslo=False)


def correr_frente(L):
    posturas.cuadrupedo_frente(L, pelo=FUR, sombra=FUR_SH, brillo=FUR_HI, lejos=FUR_FAR, ancho=18, r=3.4,
                               salto=1.2, paso=3.4)


def nuca(L):
    """La cabeza por detrás."""
    round_ear(L.cv, L.Qh, 14.5, 11.5, 6.2, inner_col=None)
    round_ear(L.cv, L.Qh, 49.5, 11.5, 6.2, inner_col=None)
    head = part(L.cv, L.Qh, ell(32, 25, 21.5, 16.5), FUR, shade=FUR_SH)
    for x, ry, a in ((26.5, 5.5, -8), (32, 7.5, 0), (37.5, 5.5, 8)):
        inside(L.cv, L.Qh, head, ell(x, 14.5, 1.2, ry, a), STRIPE)


def correr_espalda(L):
    """Una bola que se aleja a pasitos."""
    def cola(L, x, y, v):
        part(L.cv, L.Q, ell(x + v, y + 2, 2.4, 2.2), FUR_FAR)

    def lomo(L, m, sube):
        L.dentro(L.Q, m, ell(32, 41 - sube, 1.3, 5.5), STRIPE)
    posturas.cuadrupedo_espalda(L, pelo=FUR, sombra=FUR_SH, brillo=FUR_HI, lejos=FUR_FAR, planta=EAR_IN, cola=cola,
                                encima=lomo, ancho=18.5, alto=12.5, r=3.5, salto=1.2, paso=3.6)


def cola_quieta(L, x, y, v):
    part(L.cv, L.Q, ell(x + 0.5, y, 2.2, 2.0), FUR)


def cola_quieta4(L, x, y):
    part(L.cv, L.Q, ell(x, y + 3, 2.2, 2.0), FUR)


def aspecto():
    """Los colores del cuerpo, leídos al pintar (ver `preparar_zonas`)."""
    return dict(pelo=FUR, sombra=FUR_SH, brillo=FUR_HI, lejos=FUR_FAR, barriga=CREAM)


def sentarse(L):
    posturas.sentado(L, cola=cola_quieta, **{**aspecto(), 'rx': 13.5, 'r': 2.8, 'cabeza': (4, 3)})


def olfatear(L):
    posturas.olfateo(L, cola=cola_quieta4, **{**aspecto(), 'ry': 10.4, 'r': 2.8, 'muslo': False})


def desperezarse(L):
    posturas.estiron(L, cola=cola_quieta4, **{**aspecto(), 'ry': 10.2, 'r': 2.8, 'muslo': False})


def acicalarse(L):
    posturas.aseo(L, 'cara', ancho=15, r=3.2, **aspecto())


def cadaver(L):
    """La bola, del revés: la cara abajo y las patitas arriba."""
    Q = L.Q
    alto = 19.5 * (1 + (L.gordura - 1) * 0.25)
    ancho = 23 * (1 + (L.gordura - 1) * 0.6)
    y = 60.5 - alto
    for s in (-1, 1):
        t = 2.4 * L.tic if s > 0 else 0
        part(L.cv, Q, ell(32 + s * 9 + t, y - alto - 1.5, 4.0, 4.2, s * 20), FUR, hi=FUR_HI)
    bola = part(L.cv, Q, posturas.sup(32, y, ancho, alto, 2.1), FUR, shade=FUR_SH)
    L.dentro(Q, bola, ell(32, y - alto * 0.40, ancho * 0.72, alto * 0.56), CREAM)
    L.costillas(bola, 28, y - alto * 0.5, FUR_SH, paso=4)
    for s in (-1, 1):
        part(L.cv, Q, ell(32 + s * (ancho - 5), y - alto * 0.62, 3.4, 4.6, s * 35), FUR, hi=FUR_HI)
    L.cara(0, 23.5, 180, 0.74)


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
        html = open(plantilla, encoding='utf-8').read().replace('Panda — animaciones', 'Hámster — animaciones')
        open(plantilla, 'w', encoding='utf-8').write(html)
    g.preparar_zonas(sys.modules[__name__], ZONAS_COLOR, ['draw_seed', 'cama'])
    g.main(sys.argv[1:])
