"""Genera las 20 spritesheets de la rana (6 frames de 128x128, 768x128 en total).

Reutiliza las poses, efectos y utilidades del generador del panda
(../panda/generar.py) y solo cambia el dibujo del personaje:
piel verde, ojos sobre la cabeza, boca ancha sin nariz, barriga crema y una mosca.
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
OUT = C(46, 104, 38)
SKIN = C(166, 216, 96)
SKIN_SH = C(132, 190, 72)
SKIN_HI = C(196, 234, 136)
SKIN_FAR = C(126, 180, 68)
SPOT = C(126, 184, 70)
CREAM = C(252, 240, 186)
CREAM_SH = C(238, 220, 156)
EYE = C(22, 24, 20)
LID = C(40, 90, 32)
FLY = C(64, 62, 74)
WING = C(208, 228, 250)

g.OUT = OUT
g.EYE = EYE
g.LID = LID
g.GCOL.update({'K': EYE, 'L': LID, 'O': OUT, 'k': EYE, 'D': FLY, 'b': WING,
               'f': C(150, 150, 160)})  # f: migas

g.EYES = {  # ojos grandes (8 de ancho), como en la imagen de referencia
    'open':    (["..KKKK..", ".KKKKKK.", "KWWKKKKK", "KWWKKKKK", "KKKKKKKK", "KKKKKWKK", ".KKKKKK.", "..KKKK.."], False),
    'blink':   ([".LLLLLL."], False),
    'happy':   (["..LLLL..", ".L....L.", "L......L"], False),
    'sleep':   (["L......L", ".L....L.", "..LLLL.."], False),
    'half':    ([".LLLLLL.", "KKKKKKKK", "KWWKKKKK", "KKKKKKKK", ".KKKKKK.", "..KKKK.."], False),
    'squeeze': (["LL......", "..LL....", "....LL..", "..LL....", "LL......"], True),
    'sad':     (["..KKKK..", ".KKKKKK.", "KWWKKKKK", "KWWKKKKK", "KKKKKKKK", "KKKKKKKK", ".BBBBBB.", "..BBBB.."], False),
    'shiny':   (["..KKKK..", ".KKKKKK.", "KWWKKKKK", "KWWKKKKK", "KKKKKKKK", "KKKKWWKK", ".KKKWWK.", "..KKKK.."], False),
    'wide':    (["..KKKK..", ".KWWWWK.", "KWWWWWWK", "KWWKKWWK", "KWWKKWWK", "KWWWWWWK", ".KWWWWK.", "..KKKK.."], False),
    'angry':   (["KK......", "KKKK....", "KKKKKK..", "KWWKKKKK", "KKKKKKKK", ".KKKKKK.", "..KKKK.."], True),
    'sick':    ([".LLLLLL.", "KKKKKKKK", "KKKKKKKK", ".KKKKKK."], False),
    'dead':    (["LL....LL", ".LL..LL.", "..LLLL..", "..LLLL..", ".LL..LL.", "LL....LL"], False),
}
g.BLUSHES['green'] = (C(214, 222, 186), 3.4, 2.0)  # mareada: mofletes pálidos

# la rana no tiene nariz y sonríe con una boca ancha
g.MOUTHS = {k: ["." * len(v[0])] + v[1:] for k, v in g.MOUTHS.items()}
g.MOUTHS['w'] = ["........", "K......K", ".KKKKKK."]
g.MOUTHS['dead'] = ["........", ".KKKKKK.", "K......K"]
g.MOUTHS['chew'] = ["......", ".KKKK.", ".KRRK.", "..KK.."]

# burbuja de hambre con una mosca
g.BUBBLE = ["...wwwwwww...", ".wwwwwwwwwww.", ".wwwwwwwwwww.", "wwwwbbwbbwwww", "wwwbbbwbbbwww",
            "wwwwbbwbbwwww", "wwwwwDDDwwwww", "wwwwDDDDDwwww", ".wwwwDDDwwww.", ".wwwwwwwwwww.",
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


def draw_fly(cv, Q, cx, cy):
    for dx in (-1.9, 1.9):
        part(cv, Q, ell(cx + dx, cy - 2.2, 1.9, 2.5, 20 if dx > 0 else -20), WING)
    part(cv, Q, ell(cx, cy, 2.4, 1.9), FLY)


# ---------------------------------------------------------------- de frente
def cara(cv, Mh, p):
    """La cabeza de frente, con su cara. Devuelve dónde cae cada cosa."""
    Qh = coords(Mh)
    head = union(ell(32, 26.5, 21, 14.5), ell(21.5, 12.5, 8, 7.5), ell(42.5, 12.5, 8, 7.5))
    hm = part(cv, Qh, head, SKIN, shade=SKIN_SH)
    inside(cv, Qh, hm, ell(32, 16.5, 2.8, 1.9), SPOT)
    if p['blush']:
        col, rx, ry = g.BLUSHES[p['blush']]
        for cx in (16.5, 47.5):
            part(cv, Qh, ell(cx, 28.5, rx + 0.4, ry + 0.2), col, outline=False)

    k = round((p['rot'] + p['hrot']) / 90)
    rows, mir = g.EYES[p['eyes']]
    for side, bx in ((0, 21.5), (1, 42.5)):
        ax, ay = fwd(Mh, (bx, 12.5))
        glyph(cv, rows, ax + p['look'], ay, k, mirror=(side == 1 and mir))
        if p['brows']:
            ax, ay = fwd(Mh, (bx + 3 if side == 0 else bx - 3, 21.0))  # bajo los ojos, como en la referencia
            glyph(cv, g.BROWS[p['brows']], ax, ay, k, mirror=(side == 1))
    ax, ay = fwd(Mh, (32, 24.5))
    glyph(cv, g.MOUTHS[p['mouth']], ax, ay, k, valign='t')
    return {'Mh': Mh, 'eL': fwd(Mh, (21.5, 12.5)), 'eR': fwd(Mh, (42.5, 12.5)),
         'm': fwd(Mh, (32, 24.5)), 'top': fwd(Mh, (32, 6.5)),
         'hl': fwd(Mh, (11.5, 22)), 'hr': fwd(Mh, (52.5, 22)), 'hrt': fwd(Mh, (53, 6))}


def render(p, with_fx=True):
    cv = np.zeros((G, G, 4), np.uint8)
    Mg = T(p['ox'], p['oy']) @ R(p['rot'], PIV) @ S(p['sx'], p['sy'], PIV) @ S(BASE * g.CHAR_SCALE, BASE * g.CHAR_SCALE, PIV)
    Mh = g.cabeza_M(Mg @ T(p['hdx'], p['hdy']) @ R(p['hrot'], NECK))
    Qg = coords(g.body_M(Mg))
    if with_fx:
        for fx in p['fx']:
            if fx[0] == 'confetti':
                g.draw_fx(cv, fx, None)

    for cx, (dx, dy) in ((24.5, p['ll']), (39.5, p['rl'])):
        part(cv, Qg, ell(cx + dx, 58.0 + dy, 6.6, 3.8), SKIN, hi=SKIN_HI)
    body = part(cv, Qg, ell(32, 47, 14, 11.5), SKIN, shade=SKIN_SH)
    belly = ell(32, 48.5, 10, 9.6)
    inside(cv, Qg, body, belly, CREAM)
    inside(cv, Qg, body, lambda qx, qy: belly(qx, qy) & ~belly(qx + 1.0, qy + 1.4), CREAM_SH)
    g.ribs(cv, Qg, body & belly(*Qg), CREAM_SH)

    def arms():
        for sh, hd in (((21.5, 41.5), p['lh']), ((42.5, 41.5), p['rh'])):
            part(cv, Qg, cap(sh[0], sh[1], hd[0], hd[1], 3.6), SKIN, hi=SKIN_HI)

    if not p['front']:
        arms()

    A = cara(cv, Mh, p)

    if p['front']:
        arms()
    if p['bamboo']:  # mosca entre las patitas
        ax, ay, bx, by = p['bamboo']
        draw_fly(cv, Qg, (ax + bx) / 2, (ay + by) / 2)

    if with_fx:
        for fx in p['fx']:
            if fx[0] != 'confetti':
                g.draw_fx(cv, fx, A)
    return cv


# ---------------------------------------------------------------- de perfil
g.SIDE_MOUTHS = {
    'w':    [".....K", "KKKKK."],
    'pant': [".....K", "KKKKK.", ".RRR.."],
}


def cara_de_lado(cv, Mh, p):
    """La cabeza de perfil."""
    Qh = coords(Mh)
    part(cv, Qh, ell(30, 12, 6.5, 6.2), SKIN_FAR)                                   # ojo lejano
    hm = part(cv, Qh, union(ell(33, 27, 18.5, 13.5), ell(38.5, 13, 7.8, 7.3)), SKIN, shade=SKIN_SH)
    inside(cv, Qh, hm, ell(46, 34, 6, 3.5), CREAM)
    if not p.get('palida'):
        part(cv, Qh, ell(43, 29.5, 3.0, 1.9), g.BLUSH, outline=False)
    ax, ay = fwd(Mh, (39, 13))
    glyph(cv, g.EYES[p['eyes']][0], ax, ay)
    ax, ay = fwd(Mh, (46.5, 26.0))
    glyph(cv, g.SIDE_MOUTHS[p['mouth']], ax, ay, valign='t')


def render_side(p):
    cv = np.zeros((G, G, 4), np.uint8)
    Mg = T(p['ox'], p['oy']) @ R(p['rot'], PIV) @ S(BASE * g.CHAR_SCALE, BASE * g.CHAR_SCALE, PIV)
    Mh = g.cabeza_M(Mg @ T(0, p['hdy']) @ R(p['hrot'], NECK), 'lado')
    Qg = coords(g.body_M(Mg))
    (nfx, nfl), (ffx, ffl) = p['nf'], p['ff']

    part(cv, Qg, cap(29, 42.5, *p['fh'], 3.3), SKIN_FAR)
    part(cv, Qg, cap(32, 55.5, 34 + ffx, 58.6 - ffl, 3.5), SKIN_FAR)
    body = part(cv, Qg, ell(31, 47.5, 12.5, 10.5), SKIN, shade=SKIN_SH)
    inside(cv, Qg, body, ell(38, 50, 6.5, 7.5), CREAM)
    part(cv, Qg, cap(28, 55.5, 30 + nfx, 58.6 - nfl, 3.5), SKIN, hi=SKIN_HI)

    cara_de_lado(cv, Mh, p)
    part(cv, Qg, cap(33, 42.5, *p['nh'], 3.3), SKIN, hi=SKIN_HI)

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


# sujeta la mosca con las dos patitas juntas
for pose in g.ANIMS['eat']:
    ax, ay, bx, by = pose['bamboo']
    pose['lh'], pose['rh'] = (28.5, ay + 2.5), (35.5, by + 2.5)

# ---------------------------------------------------------------- dormir y correr
HOJA = C(96, 172, 104)
HOJA_SH = C(66, 138, 84)
HOJA_HI = C(136, 202, 128)
HOJA_OUT = C(38, 88, 62)


def cama(cv, Q):
    """El nenúfar, con su muesca."""
    f = ell(32, 59.2, 31.5, 3.8)
    m = f(*Q) & ~posturas.pol((44, 60), (51, 66), (58, 60.5))(*Q)
    cv[g.dil(m) & ~m] = HOJA_OUT
    cv[m] = HOJA
    cv[m & ~f(Q[0], Q[1] + 2.0)] = HOJA_SH
    cv[m & ~f(Q[0], Q[1] - 1.4)] = HOJA_HI


def dormir(L):
    """Aplastada en su nenúfar; al respirar se le hincha la garganta."""
    Q, b = L.Qb, L.b
    cama(L.cv, L.Q)
    part(L.cv, Q, posturas.sup(32, 49, 21, 9.5, 2.2), SKIN, shade=SKIN_SH)
    for s in (-1, 1):
        part(L.cv, Q, ell(32 + s * 19.5, 52.5, 7.4, 6.0, s * 18), SKIN, hi=SKIN_HI)
        part(L.cv, L.Q, ell(32 + s * 22, 57.8, 6.4, 2.2), SKIN, hi=SKIN_HI)
    L.cara(0, 16.5, 0, 0.92)
    part(L.cv, L.Q, ell(32, 53.0 - 5 * L.alza + b, 7.5 + 2.4 * b, 3.6 + 2.0 * b), CREAM, shade=CREAM_SH)
    for s in (-1, 1):
        part(L.cv, L.Q, ell(32 + s * 11.5, 57.6, 4.6, 2.3), SKIN, hi=SKIN_HI)


SALTO = (  # agachada, despega, vuela estirada y cae
    (0.0, -4, 0.86, (1, 0), (3, 0), (5, 0), (7, 0)),
    (3.0, -20, 1.06, (5, 6), (7, 6), (-8, 0), (-6, 0)),
    (9.0, -14, 1.16, (7, 5), (9, 5), (-13, 1), (-11, 2)),
    (10.5, 0, 1.10, (9, 4), (11, 4), (-12, 4), (-10, 5)),
    (5.0, 14, 0.98, (7, 1), (9, 1), (-3, 5), (-1, 5)),
    (0.5, 6, 0.86, (2, 0), (4, 0), (4, 1), (6, 1)),
)


def correr(L):
    """A saltos largos, con las ancas estiradas por detrás."""
    posturas.cuadrupedo(L, SALTO, pelo=SKIN, sombra=SKIN_SH, brillo=SKIN_HI, lejos=SKIN_FAR, barriga=CREAM,
                        rx=15.5, ry=9.0, r=3.2, cabeza=(10, 6), giro=0.25)


def correr_frente(L):
    posturas.cuadrupedo_frente(L, pelo=SKIN, sombra=SKIN_SH, brillo=SKIN_HI, lejos=SKIN_FAR, ancho=19, r=4.4,
                               juntas=True, salto=9)


def nuca(L):
    """La cabeza por detrás: los dos bultos de los ojos y sus lunares."""
    hm = part(L.cv, L.Qh, union(ell(32, 26.5, 21, 14.5), ell(21.5, 12.5, 8, 7.5), ell(42.5, 12.5, 8, 7.5)), SKIN, shade=SKIN_SH)
    for x, y, rx, ry in ((32, 18, 3.0, 2.2), (24, 25, 2.4, 1.9), (40.5, 24, 2.6, 2.0)):
        inside(L.cv, L.Qh, hm, ell(x, y, rx, ry), SPOT)


def correr_espalda(L):
    """Salto a salto, con las ancas abiertas."""
    def lomo(L, m, sube):
        for x, y, r in ((26, 43, 2.2), (38, 41.5, 1.9), (33, 48, 2.5)):
            L.dentro(L.Q, m, ell(x, y - sube, r, r * 0.8), SPOT)
    posturas.cuadrupedo_espalda(L, pelo=SKIN, sombra=SKIN_SH, brillo=SKIN_HI, lejos=SKIN_FAR, planta=CREAM_SH, encima=lomo,
                                ancho=17.5, r=4.8, juntas=True, salto=9)


cola_quieta = cola_quieta4 = None


def aspecto():
    """Los colores del cuerpo, leídos al pintar (ver `preparar_zonas`)."""
    return dict(pelo=SKIN, sombra=SKIN_SH, brillo=SKIN_HI, lejos=SKIN_FAR, barriga=CREAM)


def sentarse(L):
    posturas.sentado(L, cola=cola_quieta, **{**aspecto(), 'rx': 13, 'alto': 12, 'anca': 9.5, 'echado': 24, 'cabeza': (6, 5)})


def olfatear(L):
    posturas.olfateo(L, cola=cola_quieta4, **{**aspecto(), 'cabeza': (9, 13)})


def desperezarse(L):
    posturas.estiron(L, cola=cola_quieta4, **aspecto())


def acicalarse(L):
    posturas.aseo(L, 'cara', ancho=14.5, **aspecto())


def cadaver(L):
    """Espatarrada boca arriba, con toda la lengua fuera."""
    Q = L.Q
    ancho = 16 * (1 + (L.gordura - 1) * 0.8)
    for s in (-1, 1):
        t = 3 * L.tic if s > 0 else 0
        x = 32 + s * (ancho - 3)
        part(L.cv, Q, posturas.union(posturas.gota(x, 34, x + s * 9, 28 - t, 4.6, 3.4), posturas.gota(x + s * 9, 28 - t, x + s * 7, 19 - t, 3.4, 2.4)),
             SKIN, hi=SKIN_HI)
        for d in (-2.6, 0, 2.6):
            part(L.cv, Q, ell(x + s * 7 + d, 17 - t - (d == 0), 1.5, 1.8), SKIN)
        part(L.cv, Q, posturas.gota(32 + s * 12, 44, 32 + s * 24, 55, 3.4, 2.6), SKIN, hi=SKIN_HI)
        part(L.cv, Q, ell(32 + s * 25, 57.6, 3.8, 2.4), SKIN)
    m = part(L.cv, Q, posturas.sup(32, 37, ancho, 15, 2.2), SKIN, shade=SKIN_SH)
    L.dentro(Q, m, ell(32, 35, ancho - 3.4, 12), CREAM)
    L.costillas(m, 28, 30, CREAM_SH, paso=4)
    L.cara(0, 23.5, 180, 0.72)
    lengua = part(L.cv, L.Qh, posturas.union(posturas.gota(34, 25.5, 43, 30, 2.2, 2.0), posturas.gota(43, 30, 52, 22, 2.0, 2.4)), g.TONGUE)
    L.dentro(L.Qh, lengua, posturas.union(cap(35, 26, 43, 30, 0.6), cap(43, 30, 48, 26, 0.6)), g.HEART_OUT)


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
    'principal': ['SKIN', 'SKIN_SH', 'SKIN_HI', 'SKIN_FAR', 'SPOT', 'OUT'],
    'secundario': ['CREAM', 'CREAM_SH'],
    'ojos': ['EYE', 'LID'],
}

if __name__ == '__main__':
    plantilla = os.path.join(AQUI, 'preview.html')
    if not os.path.exists(plantilla):
        shutil.copy(os.path.join(AQUI, '..', 'panda', 'preview.html'), plantilla)
        html = open(plantilla, encoding='utf-8').read().replace('Panda — animaciones', 'Rana — animaciones')
        open(plantilla, 'w', encoding='utf-8').write(html)
    g.preparar_zonas(sys.modules[__name__], ZONAS_COLOR, ['draw_fly', 'cama'])
    g.main(sys.argv[1:])
