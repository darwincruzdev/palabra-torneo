"""Genera las 20 spritesheets del panda (6 frames de 128x128, 768x128 en total).

El panda se dibuja en una rejilla de 64x64 a partir de formas geométricas
(elipses y cápsulas) y se escala x2 con vecino más cercano: píxeles nítidos,
sin antialiasing. Uso:  python generar.py
"""
import math
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import posturas  # noqa: E402

G = 64            # rejilla lógica
UP = 2            # 64 * 2 = 128 px por frame
FRAMES = 6
BASE = 0.85       # escala del personaje dentro del frame (deja aire para saltos)
PIV = (32.0, 62.0)   # pies: pivote para escalar / rotar
NECK = (32.0, 40.0)  # pivote de la cabeza
OUTDIR = os.path.dirname(os.path.abspath(__file__))


def px(n):
    """n píxeles de pantalla expresados en unidades del modelo."""
    return n / BASE


def C(r, g, b):
    return np.array([r, g, b, 255], dtype=np.uint8)


# ---------------------------------------------------------------- paleta
OUT = C(36, 28, 40)
DARK = C(66, 56, 74)
DARK_HI = C(98, 86, 108)
CREAM = C(253, 244, 228)
CREAM_SH = C(234, 216, 196)
EYE = C(14, 10, 18)
WHITE = C(255, 255, 255)
LID = C(206, 190, 198)
BLUSH = C(245, 130, 142)
BLUSH_RED = C(236, 84, 96)
BLUSH_GREEN = C(172, 208, 150)
TONGUE = C(232, 98, 112)
GREEN = C(126, 192, 92)
GREEN_SH = C(86, 152, 72)
GREEN_NODE = C(60, 116, 56)
LEAF = C(162, 216, 104)
TEAR = C(140, 202, 252)
TEAR_OUT = C(70, 128, 210)
HEART = C(250, 110, 140)
HEART_OUT = C(168, 48, 80)
STAR = C(255, 214, 72)
STAR_OUT = C(190, 132, 28)
ANGER = C(232, 60, 60)
ANGER_OUT = C(120, 20, 24)
PUFF = C(238, 230, 220)
PUFF_OUT = C(168, 158, 150)
GLOOM = C(150, 120, 204)
ZC = C(150, 176, 255)
ZC_OUT = C(60, 70, 150)
CONFETTI = [C(250, 110, 140), C(255, 214, 72), C(110, 190, 250), C(130, 210, 110), C(190, 130, 240)]

GCOL = {'K': EYE, 'W': WHITE, 'L': LID, 'R': TONGUE, 'O': OUT, 'B': TEAR, 'P': HEART,
        'Y': STAR, 'V': ANGER, 'G': PUFF, 'v': GLOOM, 'g': GREEN, 'n': GREEN_NODE,
        'f': LEAF, 'Z': ZC, 'w': WHITE, 'S': PUFF_OUT}

# ---------------------------------------------------------------- glifos
EYES = {  # (filas, espejar en el ojo derecho)
    'open':    ([".KKK.", "KWWKK", "KWKKK", "KKKKK", ".KKK."], False),
    'blink':   ([".....", ".....", "LLLLL", ".....", "....."], False),
    'happy':   ([".....", ".LLL.", "L...L", ".....", "....."], False),
    'sleep':   ([".....", ".....", "L...L", ".LLL.", "....."], False),
    'half':    ([".....", "LLLLL", "KKKKK", "KWKKK", ".KKK."], False),
    'squeeze': (["L....", ".LL..", "...L.", ".LL..", "L...."], True),
    'sad':     ([".KKK.", "KWWKK", "KWKKK", "KKKKK", ".BBB."], False),
    'shiny':   ([".KKK.", "KWWKK", "KWWKK", "KKKWK", ".KKK."], False),
    'wide':    ([".WWW.", "WWWWW", "WWKWW", "WWWWW", ".WWW."], False),
    'angry':   (["K....", "KKK..", "KWKKK", "KKKKK", ".KKK."], True),
    'sick':    ([".....", "LLLLL", "KKKKK", ".KKK.", "....."], False),
    'dead':    (["L...L", ".L.L.", "..L..", ".L.L.", "L...L"], False),
}
BROWS = {  # ceja izquierda; la derecha se espeja
    'sad':   ["...OO", "OOO.."],
    'angry': ["OOO..", "...OO"],
}
MOUTHS = {  # la primera fila es la nariz
    'w':       ["..KK..", "K.KK.K", ".K..K."],
    'smile':   ["..KK..", "......", "KKKKKK", ".KRRK.", "..KK.."],
    'pant':    ["..KK..", "K.KK.K", ".KRRK.", "..RR.."],
    'o':       ["..KK..", "......", "..KK..", ".KRRK.", ".KRRK.", "..KK.."],
    'o_small': ["..KK..", "......", "..KK..", ".K..K.", "..KK.."],
    'frown':   ["..KK..", "......", "..KK..", ".K..K.", "K....K"],
    'sob':     ["..KK..", "......", ".KKKK.", "KRRRRK", "K....K"],
    'sick':    ["..KK..", "......", ".K..K.", "K.KK.K"],
    'chew':    ["..KK..", "......", ".KKKK.", ".KRRK.", "..KK.."],
    'bite':    ["..KK..", "......", ".KKKK.", "KRRRRK", ".KKKK."],
    'yawn':    ["..KK..", "......", ".KKKK.", "KRRRRK", "KRRRRK", ".KKKK."],
    'shout':   ["..KK..", "......", "KKKKKK", "KWWWWK", "KRRRRK", ".KKKK."],
    'grr':     ["..KK..", "......", ".KKKK.", "K....K"],
    'meh':     ["..KK..", "......", "..KK..", ".K..K."],
    'dead':    ["..KK..", "......", "KKKKKK", "..KRRK", "...RR.", "...RR."],
}
DROP = [".B.", "BBB", "BBB", ".B."]
TEARDROP = [".B.", "BBB", ".B."]
HEART_S = [".P.P.", "PPPPP", ".PPP.", "..P.."]
HEART_L = [".PP.PP.", "PPPPPPP", "PWPPPPP", ".PPPPP.", "..PPP..", "...P..."]
SPARK_S = [".Y.", "YWY", ".Y."]
SPARK_L = ["..Y..", "..Y..", "YYWYY", "..Y..", "..Y.."]
STAR7 = ["...Y...", "..YYY..", "YYYWYYY", ".YYYYY.", "..YYY..", ".YY.YY.", ".Y...Y."]
ANGER_S = [".V.V.", "VV.VV", ".....", "VV.VV", ".V.V."]
ANGER_L = ["..V.V..", ".VV.VV.", "VV...VV", ".......", "VV...VV", ".VV.VV.", "..V.V.."]
EXCL_S = ["VV", "VV", "VV", "..", "VV"]
EXCL_L = ["VV", "VV", "VV", "VV", "..", "VV"]
Z_S = ["ZZZ", "..Z", ".Z.", "ZZZ"]
Z_L = ["ZZZZ", "...Z", "..Z.", ".Z..", "ZZZZ"]
PUFF_S = [".GG.", "GGGG"]
PUFF_L = [".GGG.", "GGGGG", ".GGG."]
BUBBLE = ["...wwwwwww...", ".wwwwwwwwwww.", ".wwwwwwwffww.", "wwwwwwwggfwww", "wwwwwwggwwwww",
          "wwwwwnnwwwwww", "wwwwggwwwwwww", "wwwggwwwwwwww", ".wwnnwwwwwww.", ".wwwwwwwwwww.",
          "...wwwwwww..."]
NOSE_BUBBLES = [[".B.", "BWB", ".B."], [".BB.", "BWBB", "BBBB", ".BB."],
                [".BBB.", "BWBBB", "BBBBB", "BBBBB", ".BBB."],
                [".BBBB.", "BWBBBB", "BWBBBB", "BBBBBB", "BBBBBB", ".BBBB."]]


# ---------------------------------------------------------------- geometría
def T(tx, ty):
    return np.array([[1, 0, tx], [0, 1, ty], [0, 0, 1.0]])


def R(deg, c):
    a = math.radians(deg)
    ca, sa = math.cos(a), math.sin(a)
    return T(*c) @ np.array([[ca, -sa, 0], [sa, ca, 0], [0, 0, 1.0]]) @ T(-c[0], -c[1])


def S(sx, sy, c):
    return T(*c) @ np.array([[sx, 0, 0], [0, sy, 0], [0, 0, 1.0]]) @ T(-c[0], -c[1])


X, Y = np.meshgrid(np.arange(G) + 0.5, np.arange(G) + 0.5)


def coords(M):
    Mi = np.linalg.inv(M)
    return (Mi[0, 0] * X + Mi[0, 1] * Y + Mi[0, 2], Mi[1, 0] * X + Mi[1, 1] * Y + Mi[1, 2])


def fwd(M, p):
    v = M @ np.array([p[0], p[1], 1.0])
    return v[0], v[1]


def ell(cx, cy, rx, ry, ang=0.0):
    a = math.radians(ang)
    ca, sa = math.cos(a), math.sin(a)

    def f(qx, qy):
        dx, dy = qx - cx, qy - cy
        lx = ca * dx + sa * dy
        ly = -sa * dx + ca * dy
        return (lx / rx) ** 2 + (ly / ry) ** 2 <= 1
    return f


def cap(ax, ay, bx, by, r):
    vx, vy = bx - ax, by - ay
    L2 = vx * vx + vy * vy or 1e-9

    def f(qx, qy):
        t = np.clip(((qx - ax) * vx + (qy - ay) * vy) / L2, 0, 1)
        return (qx - ax - t * vx) ** 2 + (qy - ay - t * vy) ** 2 <= r * r
    return f


def dil(m):
    d = m.copy()
    d[1:] |= m[:-1]
    d[:-1] |= m[1:]
    d[:, 1:] |= m[:, :-1]
    d[:, :-1] |= m[:, 1:]
    return d


def part(cv, Q, f, fill, shade=None, hi=None, outline=True, sh=(1.3, 1.9), ho=(1.1, 1.5)):
    m = f(*Q)
    if outline:
        cv[dil(m) & ~m] = OUT
    cv[m] = fill
    if shade is not None:
        cv[m & ~f(Q[0] + sh[0], Q[1] + sh[1])] = shade
    if hi is not None:
        cv[m & ~f(Q[0] - ho[0], Q[1] - ho[1])] = hi
    return m


def glyph(cv, rows, ax, ay, k=0, mirror=False, valign='c', outline=None):
    h, w = len(rows), len(rows[0])
    left = math.floor(ax - w / 2 + 0.5)
    top = math.floor(ay - h / 2 + 0.5) if valign == 'c' else math.floor(ay)
    cells = []
    for i, row in enumerate(rows):
        for j, ch in enumerate(row):
            if ch == '.':
                continue
            jj = w - 1 - j if mirror else j
            vx, vy = left + jj + 0.5 - ax, top + i + 0.5 - ay
            for _ in range(k % 4):
                vx, vy = -vy, vx
            x, y = math.floor(ax + vx), math.floor(ay + vy)
            if 0 <= x < G and 0 <= y < G:
                cells.append((x, y, ch))
    if outline is not None:
        m = np.zeros((G, G), bool)
        for x, y, _ in cells:
            m[y, x] = True
        cv[dil(m) & ~m] = outline
    for x, y, ch in cells:
        cv[y, x] = GCOL[ch]


# ---------------------------------------------------------------- pose
DEF = dict(ox=0, oy=0, rot=0, sx=1, sy=1, hdx=0, hdy=0, hrot=0,
           lh=(17.5, 50), rh=(46.5, 50), front=False, ll=(0, 0), rl=(0, 0),
           eyes='open', mouth='w', brows=None, blush='pink', bamboo=None, fx=(),
           ground=False, centerx=False, look=0)

BLUSHES = {'pink': (BLUSH, 3.0, 1.9), 'big': (BLUSH, 3.6, 2.3),
           'red': (BLUSH_RED, 3.8, 2.4), 'green': (BLUSH_GREEN, 3.4, 2.0)}


def draw_bamboo(cv, Q, ax, ay, bx, by):
    f = cap(ax, ay, bx, by, 2.2)
    m = part(cv, Q, f, GREEN, shade=GREEN_SH, sh=(0.0, 1.2))
    vx, vy = bx - ax, by - ay
    L = math.hypot(vx, vy)
    t = ((Q[0] - ax) * vx + (Q[1] - ay) * vy) / L
    for d in np.arange(4.5, L - 1, 6.0):
        cv[m & (np.abs(t - d) < 0.6)] = GREEN_NODE
    ux, uy = vx / L, vy / L
    part(cv, Q, ell(bx + 1.2 * ux + 1.0, by - 3.4, 1.7, 3.6, 28), LEAF, shade=GREEN, sh=(0.6, 0.9))
    part(cv, Q, ell(bx - 3.0 * ux, by - 3.0, 1.4, 3.0, -22), LEAF, shade=GREEN, sh=(0.6, 0.9))


def draw_fx(cv, fx, A):
    kind = fx[0]
    if kind == 'tear':
        _, side, dy = fx
        ax, ay = A['eL' if side == 0 else 'eR']
        glyph(cv, TEARDROP, ax + (-1.5 if side == 0 else 1.5), ay + 4 + dy, outline=TEAR_OUT)
    elif kind == 'sparkle':
        _, x, y, s = fx
        glyph(cv, SPARK_L if s else SPARK_S, x, y, outline=STAR_OUT)
    elif kind == 'star':
        _, x, y = fx
        glyph(cv, STAR7, x, y, outline=STAR_OUT)
    elif kind == 'heart':
        _, x, y, s = fx
        glyph(cv, HEART_L if s else HEART_S, x, y, outline=HEART_OUT)
    elif kind == 'anger':
        ax, ay = A['hrt']
        glyph(cv, ANGER_L if fx[1] else ANGER_S, ax + 1, ay - 1)
    elif kind == 'excl':
        ax, ay = A['hrt']
        glyph(cv, EXCL_L if fx[1] else EXCL_S, ax + 4, ay - 4, outline=ANGER_OUT)
    elif kind == 'sweat':
        ax, ay = A['hl']
        glyph(cv, DROP, ax - 1, ay + fx[1], outline=TEAR_OUT)
    elif kind == 'puff':
        _, x, y, s = fx
        glyph(cv, PUFF_L if s else PUFF_S, x, y, outline=PUFF_OUT)
    elif kind == 'steam':
        s = fx[1]
        for key, dx in (('hl', -2), ('hr', 2)):
            ax, ay = A[key]
            glyph(cv, PUFF_L if s else PUFF_S, ax + dx, ay - 9 - 2 * s, outline=PUFF_OUT)
    elif kind == 'zzz':
        for (x, y, big) in fx[1]:
            glyph(cv, Z_L if big else Z_S, x, y, outline=ZC_OUT)
    elif kind == 'nosebubble':
        ax, ay = A['m']
        glyph(cv, NOSE_BUBBLES[fx[1] if len(fx) > 1 else 1], ax + 1, ay + 4, valign='t', outline=TEAR_OUT)
    elif kind == 'gloom':
        for bx in (27, 32, 37):
            x, y = fwd(A['Mh'], (bx, 10.5 if bx == 32 else 11.5))
            glyph(cv, ["v", "v", "v", "v"], x, y)
    elif kind == 'dizzy':
        cx, cy = A['top']
        for i in range(3):
            a = math.radians(fx[1] * 40 + i * 120)
            glyph(cv, SPARK_S, cx + 8 * math.cos(a), cy - 4 + 2.5 * math.sin(a))
    elif kind == 'crumbs':
        ax, ay = A['m']
        pts = [(-5, 7), (5, 8)] if fx[1] == 0 else [(-4, 9), (6, 6), (1, 10)]
        for dx, dy in pts:
            glyph(cv, ["f"], ax + dx, ay + dy)
    elif kind == 'drool':
        ax, ay = A['m']
        glyph(cv, ["B", "B"] if fx[1] == 0 else ["B", "B", "B"], ax + 2.5, ay + 5, valign='t',
              outline=TEAR_OUT)
    elif kind == 'voz':  # las ondas de la voz, a los dos lados de la cabeza
        for lado in (-1, 1):
            for k in range(fx[1] + 1):
                x0, alto = 57 + 2 * k, 2 + k
                for dy in range(-alto, alto + 1):
                    x, y = x0 - (abs(dy) == alto), 27 + dy
                    x = x if lado == 1 else 63 - x
                    if not cv[y, x, 3]:
                        cv[y, x] = PUFF_OUT
    elif kind == 'speed':
        ph = fx[1]
        for i, y in enumerate((30, 38, 46)):
            ln = 3 + (i + ph) % 3
            for x0, sgn in ((2, 1), (61, -1)):
                for k in range(ln):
                    cv[y + (ph % 2) * 2, x0 + sgn * k] = PUFF_OUT
    elif kind == 'confetti':
        t = fx[1]
        rng = np.random.default_rng(7)
        for i in range(16):
            x = 3 + rng.random() * 58
            y0 = -10 + rng.random() * 22
            vy = 5 + rng.random() * 4
            y = y0 + vy * t
            col = CONFETTI[i % len(CONFETTI)]
            horiz = (i + t) % 2 == 0
            xi, yi = int(x), int(y)
            cells = [(xi, yi), (xi + 1, yi)] if horiz else [(xi, yi), (xi, yi + 1)]
            for cx, cy in cells:
                if 0 <= cx < G and 2 <= cy < 58:
                    cv[cy, cx] = col
    elif kind == 'bubble':
        s = fx[1]
        glyph(cv, ["w"], 60, 21 - s, outline=OUT)
        glyph(cv, ["ww", "ww"], 58, 17 - s, outline=OUT)
        glyph(cv, BUBBLE, 54, 8 - s, outline=OUT)


def cara(cv, Mh, p):
    """La cabeza de frente, con su cara. Devuelve dónde cae cada cosa."""
    Qh = coords(Mh)
    # cabeza
    for cx in (14.5, 49.5):
        part(cv, Qh, ell(cx, 10.5, 6.6, 6.6), DARK, hi=DARK_HI)
    part(cv, Qh, ell(32, 24, 20.5, 16.5), CREAM, shade=CREAM_SH)
    for cx, a in ((23.5, 22), (40.5, -22)):
        part(cv, Qh, ell(cx, 26.3, 5.0, 6.3, a), DARK, outline=False)
    if p['blush']:
        col, rx, ry = BLUSHES[p['blush']]
        for cx in (17.8, 46.2):
            part(cv, Qh, ell(cx, 32.6, rx, ry), col, outline=False)

    # cara
    k = round((p['rot'] + p['hrot']) / 90)
    rows, mir = EYES[p['eyes']]
    for side, bx in ((0, 24), (1, 40)):
        ax, ay = fwd(Mh, (bx, 26.3))
        glyph(cv, rows, ax + p['look'], ay, k, mirror=(side == 1 and mir))
        if p['brows']:
            ax, ay = fwd(Mh, (bx - 0.5 if side == 0 else bx + 0.5, 18.4))
            glyph(cv, BROWS[p['brows']], ax, ay, k, mirror=(side == 1))
    ax, ay = fwd(Mh, (32, 30.3))
    glyph(cv, MOUTHS[p['mouth']], ax, ay, k, valign='t')
    return {'Mh': Mh, 'eL': fwd(Mh, (24, 26.3)), 'eR': fwd(Mh, (40, 26.3)),
         'm': fwd(Mh, (32, 30.3)), 'top': fwd(Mh, (32, 7.5)),
         'hl': fwd(Mh, (12.5, 20)), 'hr': fwd(Mh, (51.5, 20)), 'hrt': fwd(Mh, (50, 5))}


def render(p, with_fx=True):
    cv = np.zeros((G, G, 4), np.uint8)
    Mg = T(p['ox'], p['oy']) @ R(p['rot'], PIV) @ S(p['sx'], p['sy'], PIV) @ S(BASE * CHAR_SCALE, BASE * CHAR_SCALE, PIV)
    Mh = cabeza_M(Mg @ T(p['hdx'], p['hdy']) @ R(p['hrot'], NECK))
    Qg = coords(body_M(Mg))
    if with_fx:  # el confeti va detrás del personaje
        for fx in p['fx']:
            if fx[0] == 'confetti':
                draw_fx(cv, fx, None)

    # piernas y cuerpo
    for cx, (dx, dy) in ((25, p['ll']), (39, p['rl'])):
        part(cv, Qg, ell(cx + dx, 57.6 + dy, 5.6, 4.2), DARK, hi=DARK_HI)
    body = part(cv, Qg, ell(32, 47, 13.5, 11.5), CREAM, shade=CREAM_SH)
    ribs(cv, Qg, body, CREAM_SH)

    def arms():
        for sh, hd in (((21.5, 41.5), p['lh']), ((42.5, 41.5), p['rh'])):
            part(cv, Qg, cap(sh[0], sh[1], hd[0], hd[1], 3.8), DARK, hi=DARK_HI)

    if not p['front']:
        arms()

    A = cara(cv, Mh, p)

    if p['bamboo']:
        draw_bamboo(cv, Qg, *p['bamboo'])
    if p['front']:
        arms()

    if with_fx:
        for fx in p['fx']:
            if fx[0] != 'confetti':
                draw_fx(cv, fx, A)
    return cv


def render_pose(pose):
    if pose.get('postura'):
        return POSTURA(pose)
    if pose.get('side'):
        return render_side(pose)
    p = {**DEF, **pose}
    if p['ground'] or p['centerx']:
        for _ in range(80):  # repetir: lo que queda fuera del frame no se puede medir a la primera
            ys, xs = np.nonzero(render(p, with_fx=False)[..., 3])
            dy = 62 - ys.max() if p['ground'] else 0
            dx = round(31.5 - (xs.min() + xs.max()) / 2) if p['centerx'] else 0
            if dx == 0 and dy == 0:
                break
            p = {**p, 'ox': p['ox'] + dx, 'oy': p['oy'] + dy}
    return render(p)


# ---------------------------------------------------------------- animaciones
def seq(base, frames):
    return [{**base, **f} for f in frames]


DARK_FAR = C(48, 40, 56)
SIDE_MOUTHS = {  # nariz en la punta del hocico y boca hacia dentro
    'w':    ["KK", "KK", "K.", ".K"],
    'pant': ["KK.", "KK.", "K..", "KKK", "RR."],
}


def union(*fs):
    def f(qx, qy):
        m = fs[0](qx, qy)
        for g in fs[1:]:
            m = m | g(qx, qy)
        return m
    return f


def cara_de_lado(cv, Mh, p):
    """La cabeza de perfil."""
    Qh = coords(Mh)
    part(cv, Qh, ell(31.5, 7.8, 5.6, 5.6), DARK_FAR)                           # oreja lejana
    part(cv, Qh, ell(20.5, 11, 6.4, 6.4), DARK, hi=DARK_HI)                    # oreja cercana
    part(cv, Qh, union(ell(32, 24, 18.5, 16.5), ell(47, 29.6, 6.2, 4.9)), CREAM, shade=CREAM_SH)
    part(cv, Qh, ell(40.5, 25.8, 4.6, 6.0, -12), DARK, outline=False)          # mancha del ojo
    if not p.get('palida'):
        part(cv, Qh, ell(41.5, 33.6, 2.8, 1.8), BLUSH, outline=False)
    ax, ay = fwd(Mh, (41.2, 25.8))
    glyph(cv, EYES[p['eyes']][0], ax, ay)
    ax, ay = fwd(Mh, (52.2, 27.6))
    glyph(cv, SIDE_MOUTHS[p['mouth']], ax, ay, valign='t')


def render_side(p):
    """Panda de perfil mirando a la derecha (flip=True lo gira a la izquierda)."""
    cv = np.zeros((G, G, 4), np.uint8)
    Mg = T(p['ox'], p['oy']) @ R(p['rot'], PIV) @ S(BASE * CHAR_SCALE, BASE * CHAR_SCALE, PIV)
    Mh = cabeza_M(Mg @ T(0, p['hdy']) @ R(p['hrot'], NECK), 'lado')
    Qg = coords(body_M(Mg))
    (nfx, nfl), (ffx, ffl) = p['nf'], p['ff']

    part(cv, Qg, cap(29, 42.5, *p['fh'], 3.4), DARK_FAR)                       # brazo lejano
    part(cv, Qg, cap(33, 55, 33 + ffx, 58.3 - ffl, 3.7), DARK_FAR)           # pata lejana
    part(cv, Qg, ell(31, 47.5, 12.5, 10.5), CREAM, shade=CREAM_SH)             # cuerpo
    part(cv, Qg, ell(18.6, 49.5, 2.6, 2.6), CREAM, shade=CREAM_SH, sh=(0.6, 0.9))  # colita
    part(cv, Qg, cap(29, 55, 29 + nfx, 58.3 - nfl, 3.7), DARK, hi=DARK_HI)   # pata cercana
    cara_de_lado(cv, Mh, p)
    part(cv, Qg, cap(33, 42.5, *p['nh'], 3.5), DARK, hi=DARK_HI)             # brazo cercano

    for fx in p['fx']:
        if fx[0] == 'speed':
            ph = fx[1]
            for n, y in enumerate((28, 37, 46)):
                ln = 3 + (n + ph) % 3
                for k in range(ln):
                    cv[y + (ph % 2), 2 + k + (ph % 3)] = PUFF_OUT
        elif fx[0] == 'puff':
            glyph(cv, PUFF_S, fx[1], fx[2], outline=PUFF_OUT)
    return cv[:, ::-1].copy() if p['flip'] else cv


def side_cycle(stride, lift, bob, arm, lean, hand_y, mouth='w', flip=False):
    """Ciclo de 6 frames: las patas se cruzan y la que avanza va levantada."""
    frames = []
    for i in range(FRAMES):
        a = 2 * math.pi * i / FRAMES
        c, sn = math.cos(a), math.sin(a)
        frames.append(dict(
            side=True, flip=flip, ox=0, oy=-round(bob * abs(sn)), rot=lean, hrot=-lean * 0.4,
            hdy=0,
            nf=(stride * c, lift * max(0.0, -sn)), ff=(-stride * c, lift * max(0.0, sn)),
            nh=(33 - arm * c, hand_y - abs(c)), fh=(29 + arm * c, hand_y - abs(c)),
            eyes='open', mouth=mouth, fx=[]))
    return frames


HAPPY = dict(eyes='happy', mouth='smile', blush='big')
UP_L, UP_R = (9, 30), (55, 30)

ANIMS = {
    'idle': seq({}, [
        dict(),
        dict(hdy=px(1), sy=0.985, lh=(17.5, 51), rh=(46.5, 51)),
        dict(hdy=px(1), sy=0.975, lh=(17.5, 51.5), rh=(46.5, 51.5), eyes='blink'),
        dict(sy=0.99),
        dict(hrot=-5, lh=(17, 49.5)),
        dict(hrot=-2.5),
    ]),
    'happy': seq(HAPPY, [
        dict(lh=(14, 46), rh=(50, 46)),
        dict(oy=-2, lh=(11, 40), rh=(53, 40), fx=[('sparkle', 8, 14, 0)]),
        dict(oy=-4, hrot=5, lh=(9, 34), rh=(55, 34), fx=[('sparkle', 7, 11, 1), ('sparkle', 57, 17, 0)]),
        dict(oy=-2, lh=(11, 40), rh=(53, 40), fx=[('sparkle', 57, 14, 1)]),
        dict(sx=1.05, sy=0.94, lh=(15, 48), rh=(49, 48)),
        dict(hrot=-5, lh=(13, 44), rh=(51, 44), fx=[('sparkle', 6, 18, 0)]),
    ]),
    'hungry': seq(dict(eyes='shiny', mouth='o_small', front=True), [
        dict(lh=(27, 45), rh=(37, 45), fx=[('bubble', 0)]),
        dict(lh=(27, 43), rh=(37, 43), oy=-1, hrot=3, fx=[('bubble', 1)]),
        dict(lh=(26.5, 42), rh=(37.5, 42), oy=-2, hrot=5, fx=[('bubble', 1), ('drool', 0)]),
        dict(lh=(27, 43), rh=(37, 43), oy=-1, hrot=3, fx=[('bubble', 0), ('drool', 1)]),
        dict(lh=(27, 45), rh=(37, 45), hrot=-3, fx=[('bubble', 0)]),
        dict(lh=(27, 44), rh=(37, 44), hrot=-5, oy=-1, fx=[('bubble', 1)]),
    ]),
    'eat': seq(dict(front=True), [
        dict(bamboo=(20, 41, 44, 40), lh=(21, 42), rh=(43, 41)),
        dict(bamboo=(20, 37, 44, 36), lh=(21, 38), rh=(43, 37), eyes='happy', mouth='bite', hdy=px(1)),
        dict(bamboo=(20, 40, 44, 39), lh=(21, 41), rh=(43, 40), eyes='happy', mouth='chew',
             fx=[('crumbs', 0)]),
        dict(bamboo=(20, 40, 44, 39), lh=(21, 41), rh=(43, 40), eyes='happy', mouth='w', hdy=px(1)),
        dict(bamboo=(20, 40, 44, 39), lh=(21, 41), rh=(43, 40), eyes='happy', mouth='chew',
             fx=[('crumbs', 1)]),
        dict(bamboo=(20, 41, 44, 40), lh=(21, 42), rh=(43, 41), mouth='w', hdy=px(1)),
    ]),
    # Echarse, dormir y levantarse: aquí, sólo lo que se hace de pie. Lo de
    # estar echada, y todo lo de correr, lo pone posturas.poner_poses.
    'sleep': [
        dict(eyes='half'),
        dict(eyes='happy', mouth='yawn', lh=(10, 32), rh=(54, 32), sy=1.03),
        dict(eyes='sleep', sx=1.06, sy=0.9, hdy=px(1), lh=(19, 52), rh=(45, 52)),
    ],
    'sleeping': [],
    'wake': [  # el último frame es el primero de 'idle'
        dict(sx=1.06, sy=0.9, hdy=px(1), front=True, lh=(24, 28.5), rh=(40, 28.5)),
        dict(eyes='happy', mouth='yawn', lh=(10, 32), rh=(54, 32), sy=1.03),
        dict(),
    ],
    'sad': seq(dict(eyes='sad', mouth='frown', brows='sad', hdy=px(1), lh=(19, 52), rh=(45, 52)), [
        dict(fx=[('tear', 0, 0)]),
        dict(hdy=px(2), fx=[('tear', 0, 2), ('tear', 1, 0)]),
        dict(hdy=px(2), sx=1.02, sy=0.98, fx=[('tear', 0, 4), ('tear', 1, 2)]),
        dict(hdy=px(2), hrot=-3, eyes='squeeze', mouth='sob', fx=[('tear', 0, 6), ('tear', 1, 4)]),
        dict(hrot=-2, eyes='squeeze', mouth='sob', fx=[('tear', 0, 1), ('tear', 1, 6)]),
        dict(fx=[('tear', 0, 3), ('tear', 1, 1)]),
    ]),
    'jump': [
        dict(),
        dict(sx=1.08, sy=0.86, eyes='squeeze', lh=(17, 54), rh=(47, 54)),
        dict(oy=-5, sx=0.95, sy=1.06, **HAPPY, lh=(10, 33), rh=(54, 33), ll=(0, 1), rl=(0, 1)),
        dict(oy=-9, **HAPPY, lh=UP_L, rh=UP_R, ll=(1, -1.5), rl=(-1, -1.5),
             fx=[('sparkle', 6, 10, 0), ('sparkle', 58, 12, 0)]),
        dict(sx=1.1, sy=0.86, eyes='squeeze', lh=(12, 47), rh=(52, 47),
             fx=[('puff', 13, 60, 1), ('puff', 51, 60, 1)]),
        dict(mouth='smile', fx=[('puff', 10, 59, 0), ('puff', 54, 59, 0)]),
    ],
    'walk_right': side_cycle(stride=4, lift=2.5, bob=1, arm=4, lean=2, hand_y=50),
    'walk_left': side_cycle(stride=4, lift=2.5, bob=1, arm=4, lean=2, hand_y=50, flip=True),
    'run': seq(dict(mouth='pant', front=True), [
        dict(ll=(0, -2), lh=(17, 53), rh=(40, 43), rot=2, fx=[('speed', 0)]),
        dict(ll=(0, -4), lh=(18, 54), rh=(39, 41), rot=2, oy=-2, hdy=px(1), fx=[('speed', 1)]),
        dict(ll=(0, -1), rl=(0, -1), lh=(17, 50), rh=(47, 50), oy=-1, fx=[('speed', 2), ('puff', 17, 60, 0)]),
        dict(rl=(0, -2), lh=(24, 43), rh=(47, 53), rot=-2, fx=[('speed', 3)]),
        dict(rl=(0, -4), lh=(25, 41), rh=(46, 54), rot=-2, oy=-2, hdy=px(1), fx=[('speed', 4)]),
        dict(ll=(0, -1), rl=(0, -1), lh=(17, 50), rh=(47, 50), oy=-1, fx=[('speed', 5), ('puff', 47, 60, 0)]),
    ]),
    'play': [
        dict(front=True, lh=(24, 27.5), rh=(40, 27.5), rot=-4),
        dict(front=True, lh=(24, 27.5), rh=(40, 27.5), rot=4),
        dict(front=True, lh=(14, 31), rh=(50, 31), oy=-2, **HAPPY),
        dict(lh=UP_L, rh=UP_R, oy=-3, eyes='shiny', mouth='pant', blush='big',
             fx=[('sparkle', 6, 14, 1), ('sparkle', 58, 16, 0)]),
        dict(lh=(12, 38), rh=(52, 38), oy=-1, rot=-3, **HAPPY),
        dict(front=True, lh=(21, 32), rh=(43, 32), rot=-2),
    ],
    'angry': seq(dict(eyes='angry', brows='angry', mouth='grr', blush='red'), [
        dict(lh=(11, 35), rh=(53, 35), fx=[('anger', 0)]),
        dict(lh=(10, 31), rh=(54, 31), oy=-2, fx=[('anger', 1)]),
        dict(lh=(12, 37), rh=(52, 37), sx=1.06, sy=0.93, ll=(0, -2), fx=[('anger', 0), ('steam', 0)]),
        dict(lh=(10, 31), rh=(54, 31), ox=-1, mouth='shout', fx=[('anger', 1), ('steam', 1)]),
        dict(lh=(10, 31), rh=(54, 31), ox=1, mouth='shout', rl=(0, -2), fx=[('anger', 1)]),
        dict(lh=(11, 34), rh=(53, 34), fx=[('anger', 0), ('steam', 0)]),
    ]),
    'surprised': [
        dict(),
        dict(eyes='wide', mouth='o', oy=-3, sx=0.96, sy=1.05, lh=(10, 34), rh=(54, 34), fx=[('excl', 0)]),
        dict(eyes='wide', mouth='o', oy=-4, lh=UP_L, rh=UP_R, fx=[('excl', 1)]),
        dict(eyes='wide', mouth='o', oy=-1, lh=(12, 38), rh=(52, 38), fx=[('excl', 1)]),
        dict(eyes='wide', mouth='o', front=True, lh=(20, 35), rh=(44, 35), fx=[('excl', 0), ('sweat', 0)]),
        dict(mouth='o_small', front=True, lh=(20, 35), rh=(44, 35), fx=[('sweat', 2)]),
    ],
    'sick': seq(dict(eyes='sick', mouth='sick', blush='green', hdy=px(2), sx=1.03, sy=0.96,
                     lh=(19, 53), rh=(45, 53)), [
        dict(hrot=-5, fx=[('gloom',), ('dizzy', 0)]),
        dict(hrot=-6, hdy=px(3), fx=[('gloom',), ('dizzy', 1), ('sweat', 0)]),
        dict(hrot=-4, ox=1, fx=[('gloom',), ('dizzy', 2), ('sweat', 2)]),
        dict(hrot=-5, eyes='blink', fx=[('gloom',), ('dizzy', 3)]),
        dict(hrot=-6, hdy=px(3), ox=-1, fx=[('gloom',), ('dizzy', 4)]),
        dict(hrot=-5, fx=[('gloom',), ('dizzy', 5)]),
    ]),
    'celebrate': seq(HAPPY, [
        dict(sx=1.07, sy=0.88, lh=(16, 53), rh=(48, 53)),
        dict(oy=-6, sx=0.95, sy=1.05, lh=UP_L, rh=UP_R, fx=[('confetti', 0)]),
        dict(oy=-9, lh=(8, 27), rh=(56, 27), hrot=4,
             fx=[('confetti', 1), ('star', 32, 6), ('sparkle', 6, 10, 1), ('sparkle', 58, 14, 0)]),
        dict(oy=-4, lh=(10, 31), rh=(54, 31), hrot=-3,
             fx=[('confetti', 2), ('star', 32, 6), ('sparkle', 57, 10, 1)]),
        dict(sx=1.08, sy=0.9, lh=UP_L, rh=UP_R,
             fx=[('confetti', 3), ('star', 32, 7), ('puff', 13, 60, 0), ('puff', 51, 60, 0)]),
        dict(lh=(8, 28), rh=(56, 28),
             fx=[('confetti', 4), ('star', 32, 6), ('sparkle', 6, 14, 0), ('sparkle', 58, 12, 1)]),
    ]),
    'pet': seq(dict(eyes='happy', blush='big', front=True, lh=(26, 47), rh=(38, 47)), [
        dict(hdy=px(1)),
        dict(hdy=px(1), hrot=6, fx=[('heart', 52, 18, 0)]),
        dict(hdy=px(2), hrot=8, sx=1.03, sy=0.97, fx=[('heart', 53, 13, 1)]),
        dict(hdy=px(1), fx=[('heart', 54, 7, 1), ('heart', 11, 19, 0)]),
        dict(hdy=px(1), hrot=-6, fx=[('heart', 10, 14, 1)]),
        dict(hdy=px(2), hrot=-8, sx=1.03, sy=0.97, fx=[('heart', 9, 8, 1)]),
    ]),
}

CORRER_DE_PIE = ANIMS['run']  # para quien corre a dos patas
posturas.poner_poses(ANIMS)


# ---------------------------------------------------------------- dormir y correr
def CARA(L):
    return cara(L.cv, L.Mh, L.p)


def PERFIL(L):
    cara_de_lado(L.cv, L.Mh, L.p)


POSTURA = None  # la pone posturas.montar

def dormir(L):
    """Panza arriba, con las patas al aire y una mano en la barriga."""
    Q, b = L.Qb, L.b
    L.pieza(Q, posturas.gota(50, 49, 59, 41, 4.4, 4.8), DARK_FAR)
    cuerpo = L.pieza(Q, posturas.sup(41, 49.5, 18.5, 11.8), CREAM, shade=CREAM_SH)
    L.costillas(cuerpo, 40, 47, CREAM_SH)
    L.pieza(Q, posturas.gota(51, 54, 62, 49, 5.0, 5.2), DARK, hi=DARK_HI)
    L.pieza(Q, ell(63, 48.6, 2.4, 3.0), DARK_HI, outline=False)
    L.cara(-9, 16, -20)
    L.pieza(Q, posturas.gota(35, 56, 44, 47 - b, 4.2, 3.8), DARK, hi=DARK_HI)


def correr(L):
    """Trote pesado a cuatro patas, balanceando la barriga."""
    def paletilla(L, cuerpo, cx, cy, rx, ry):
        L.dentro(L.Q, cuerpo, ell(cx + rx * 0.62, cy, 6, ry + 2), DARK)

    def cola(L, x, y):
        L.pieza(L.Q, ell(x + 0.5, y - 1, 3, 3), CREAM, shade=CREAM_SH)
    posturas.cuadrupedo(L, posturas.TROTE, pelo=CREAM, sombra=CREAM_SH, lejos=DARK_FAR, patas=(DARK, DARK_FAR),
                        ry=11, cy=46, r=4.3, encima=paletilla, cola=cola, cabeza=(12, 7))


def correr_frente(L):
    posturas.cuadrupedo_frente(L, pelo=CREAM, sombra=CREAM_SH, patas=(DARK, DARK_FAR), ancho=17, r=4.8, salto=1.6)



def NUCA(L):
    """La cabeza por detrás."""
    for cx in (14.5, 49.5):
        part(L.cv, L.Qh, ell(cx, 10.5, 6.6, 6.6), DARK, hi=DARK_HI)
    part(L.cv, L.Qh, ell(32, 24, 20.5, 16.5), CREAM, shade=CREAM_SH)


def correr_espalda(L):
    """El culo de un panda con prisa."""
    def cola(L, x, y, v):
        part(L.cv, L.Q, ell(x + v, y, 3.6, 3.3), CREAM, shade=CREAM_SH, sh=(0.6, 0.9))
    posturas.cuadrupedo_espalda(L, pelo=CREAM, sombra=CREAM_SH, patas=(DARK, DARK_FAR), planta=DARK_HI, cola=cola,
                                ancho=17, r=4.6, salto=1.6, paso=4.2)


def paletilla(L, cuerpo, cx, cy, rx, ry):
    L.dentro(L.Q, cuerpo, ell(cx + rx * 0.62, cy, 6, ry + 2), DARK)


def cola_quieta(L, x, y, v):
    L.pieza(L.Q, ell(x + 1, y - 1.5, 3, 3), CREAM, shade=CREAM_SH)


def cola_quieta4(L, x, y):
    L.pieza(L.Q, ell(x + 0.5, y - 1, 3, 3), CREAM, shade=CREAM_SH)


def aspecto():
    """Los colores del cuerpo, leídos al pintar (ver `preparar_zonas`)."""
    return dict(pelo=CREAM, sombra=CREAM_SH, lejos=DARK_FAR, patas=(DARK, DARK_FAR))


def sentarse(L):
    posturas.sentado(L, cola=cola_quieta, **{**aspecto(), 'rx': 12.5, 'r': 4.2, 'cabeza': (4, 2.5)})


def olfatear(L):
    posturas.olfateo(L, cola=cola_quieta4, **{**aspecto(), 'ry': 10, 'r': 4.1, 'encima': paletilla})


def desperezarse(L):
    posturas.estiron(L, cola=cola_quieta4, **{**aspecto(), 'ry': 10, 'r': 4.1, 'encima': paletilla})


def acicalarse(L):
    posturas.aseo(L, 'cara', ancho=13.5, r=4.2, **aspecto())


def cadaver(L):
    """Patas arriba, con el último bambú sin terminar."""
    def bambu(L, x, y):
        m = L.pieza(L.Q, cap(x - 5, y + 1, x + 5, y + 0.4, 1.7), GREEN, shade=GREEN_SH)
        L.dentro(L.Q, m, cap(x + 0.5, y - 2, x + 0.5, y + 4, 0.6), GREEN_NODE)
        part(L.cv, L.Q, ell(x + 3, y - 3, 2.6, 1.3, -30), LEAF)
    posturas.panza_arriba(L, pelo=CREAM, sombra=CREAM_SH, lejos=DARK_FAR, barriga=CREAM, patas=(DARK, DARK_FAR),
                          ry=9.6, r=4.2, largo=7.5, cola=bambu, cabeza=(-11, 14, -40))


# ---------------------------------------------------------------- variantes de peso
# Cada variante cambia el ancho (kx) y alto (ky) del cuerpo y las extremidades
# (la cabeza no cambia) y la energía de las mismas 20 animaciones.
VARIANTS = {
    'flaco': dict(kx=0.78, ky=1.0, move=0.6, hands=0.6, squash=0.5, droop=1, brows='sad',
                  mouths={'w': 'meh', 'smile': 'w', 'pant': 'o_small'}, drop=('sparkle', 'speed'),
                  side_eyes='half', ribs=False, slow=1.5),
    'enclenque': dict(kx=0.58, ky=1.03, move=0.4, hands=0.45, squash=0.4, droop=2, brows='sad',
                      mouths={'w': 'meh', 'smile': 'meh', 'pant': 'o_small', 'shout': 'grr'},
                      drop=('sparkle', 'speed', 'confetti'), side_eyes='half', ribs=True, slow=2.0),
    'obeso': dict(kx=1.4, ky=1.1, move=0.5, hands=0.6, squash=1.5, droop=1, brows=None,
                  mouths={}, drop=('speed',), side_eyes=None, ribs=False, slow=1.4, scale=0.86, max_sx=1.1, side_oy=-1),
}
BODY_KX = 1.0   # se cambian mientras se genera cada variante
BODY_KY = 1.0
RIBS = False
CHAR_SCALE = 1.0  # tamaño de todo el personaje (el obeso se encoge para caber en el frame)
REST_L, REST_R = DEF['lh'], DEF['rh']


def body_M(M):
    """Escala cuerpo, brazos, piernas y lo que sujeta; la cabeza va aparte.
    El alto se escala desde los pies para que sigan en el suelo."""
    if BODY_KX == 1.0 and BODY_KY == 1.0:
        return M
    return M @ S(BODY_KX, BODY_KY, (32.0, 61.5))


AJUSTE_CABEZA = None  # lo pone ../edades.py: el tamaño y el porte de la cabeza en cada edad
CABEZA = None         # dónde ha quedado la cabeza en lo último que se ha pintado


def cabeza_M(M, vista='frente'):
    """Dónde va la cabeza. La adulta, donde siempre."""
    global CABEZA
    CABEZA = AJUSTE_CABEZA(M, vista) if AJUSTE_CABEZA else M
    return CABEZA


def ribs(cv, Q, mask, col):
    """Costillas marcadas en la barriga (solo enclenque)."""
    if not RIBS:
        return
    qx, qy = Q
    dx = qx - 32
    for y in (45.0, 48.5, 52.0):
        line = (np.abs(qy - (y + 0.02 * dx * dx)) < 0.6) & (np.abs(dx) > 1.4) & (np.abs(dx) < 8.0)
        cv[mask & line] = col


def _toward(v, rest, k):
    return (rest[0] + (v[0] - rest[0]) * k, rest[1] + (v[1] - rest[1]) * k)


def variant_pose(pose, v):
    """La misma pose con la energía y la cara de la variante."""
    q = dict(pose)
    if q.get('postura'):
        return posturas.variante(q, v)
    if q.get('side'):
        k = v['move']
        q['nf'] = (q['nf'][0] * (k + 0.05), q['nf'][1] * k)
        q['ff'] = (q['ff'][0] * (k + 0.05), q['ff'][1] * k)
        q['nh'] = (33 + (q['nh'][0] - 33) * v['hands'], q['nh'][1] + 1)
        q['fh'] = (29 + (q['fh'][0] - 29) * v['hands'], q['fh'][1] + 1)
        q['rot'] *= 0.5
        q['hrot'] *= 0.5
        q['oy'] = int(round(q['oy'] * k)) + v.get('side_oy', 0)
        q['hdy'] = q.get('hdy', 0) + px(v['droop'])
        if v['side_eyes'] and q['eyes'] == 'open':
            q['eyes'] = v['side_eyes']
        q['fx'] = [f for f in q['fx'] if f[0] not in v['drop']]
        return q
    q = {**DEF, **q}
    if abs(q['rot']) < 30:  # las poses tumbadas no se tocan
        q['rot'] *= v['move']
        q['hrot'] *= v['move']
    q['oy'] = int(round(q['oy'] * v['move']))
    q['sx'] = 1 + (q['sx'] - 1) * v['squash']
    q['sy'] = 1 + (q['sy'] - 1) * v['squash']
    q['sx'] = min(q['sx'], v.get('max_sx', 9))
    q['hdy'] += px(v['droop'])
    if not q['front']:  # brazos que se levantan menos (si sujetan algo, se quedan)
        q['lh'] = _toward(q['lh'], REST_L, v['hands'])
        q['rh'] = _toward(q['rh'], REST_R, v['hands'])
    q['ll'] = (q['ll'][0] * v['move'], q['ll'][1] * v['move'])
    q['rl'] = (q['rl'][0] * v['move'], q['rl'][1] * v['move'])
    if q['brows'] is None and v['brows']:
        q['brows'] = v['brows']
    q['mouth'] = v['mouths'].get(q['mouth'], q['mouth'])
    q['fx'] = [f for f in q['fx'] if f[0] not in v['drop']]
    return q


def flaco_pose(pose):
    return variant_pose(pose, VARIANTS['flaco'])


# ---------------------------------------------------------------- zonas de color
# La app deja pintar cada mascota con sus colores (src/components/hojaPintada.ts):
# cambia en la paleta del PNG los colores de tres zonas —principal, secundario
# y ojos— y lo demás se queda. Para eso hacen falta dos cosas:
#
# - Que el PNG sea indexado (PLTE + tRNS): cambiar un color es cambiar tres
#   bytes de la paleta, sin descomprimir nada.
# - Que el RGB de cada color de zona salga sólo en el bicho. El contorno o el
#   negro de los ojos también se usan en la comida y en los efectos (el borde
#   del pescado, el ojo del pez de la burbuja): si compartieran color con el
#   bicho, pintarlo pintaría también la comida. Por eso el bicho se dibuja con
#   colores centinela, lo que no es el bicho con los de verdad, y lo que no es
#   el bicho y coincide con un color de zona se corre una unidad (`gemelo`),
#   que a la vista es el mismo.
#
# La app busca los colores de zona por su RGB, no por su posición en la
# paleta: así da igual que al empaquetar la APK se reordene.
ZONAS = {}         # zona -> nombres de las constantes; la primera es la base
_ZONA = None       # lo preparado por `preparar_zonas`


def preparar_zonas(mod, zonas, efectos):
    """Las zonas de color de una especie.

    mod: el módulo de la especie (el de las constantes de color).
    zonas: {'principal': [...], 'secundario': [...], 'ojos': [...]}, nombres de
      constantes de `mod`; la primera de cada lista es la base de la zona.
    efectos: nombres de las funciones que pintan lo que no es el bicho (la
      comida); `draw_fx` se añade sola.
    """
    global _ZONA
    ZONAS.clear()
    ZONAS.update(zonas)
    ns_mod, ns_g = vars(mod), globals()
    nombres = [n for lista in zonas.values() for n in lista]
    reales = {n: ns_mod[n] for n in nombres}
    rgbs = [tuple(int(v) for v in reales[n][:3]) for n in nombres]
    assert len(set(rgbs)) == len(rgbs), f'colores de zona repetidos: {rgbs}'
    centinelas = {n: C(1, 2, 3 + i) for i, n in enumerate(nombres)}

    # Todos los sitios donde está cada color, por identidad: las constantes de
    # los dos módulos, los glifos y los valores por defecto de las funciones.
    sitios = []
    for n, arr in reales.items():
        for ns in (ns_mod, ns_g, GCOL):
            for k, v in list(ns.items()):
                if v is arr:
                    sitios.append((ns, k, n))
        for ns in (ns_mod, ns_g):
            for f in list(ns.values()):
                if callable(f) and getattr(f, '__defaults__', None):
                    for i, d in enumerate(f.__defaults__):
                        if d is arr:
                            sitios.append((f, i, n))

    def poner(cuales):
        for donde, k, n in sitios:
            v = cuales[n]
            if callable(donde):
                d = list(donde.__defaults__)
                d[k] = v
                donde.__defaults__ = tuple(d)
            else:
                donde[k] = v

    # Lo que no es el bicho se pinta con los colores de verdad.
    def envolver(ns, nombre):
        f = ns[nombre]
        if getattr(f, '_efecto', False):
            return

        def envuelta(*a, **k):
            poner(reales)
            try:
                return f(*a, **k)
            finally:
                poner(centinelas)
        envuelta._efecto = True
        ns[nombre] = envuelta

    envolver(ns_g, 'draw_fx')
    for nombre in efectos:
        envolver(ns_mod, nombre)

    # El gemelo de cada color: una unidad al lado, sin chocar con ningún otro
    # color de los dos módulos.
    usados = {tuple(int(x) for x in v[:3]) for ns in (ns_mod, ns_g) for v in ns.values()
              if isinstance(v, np.ndarray) and v.shape == (4,)}
    gemelos = {}
    for n, rgb in zip(nombres, rgbs):
        for d in ((0, 0, 1), (0, 0, -1), (0, 1, 0), (0, -1, 0), (1, 0, 0), (-1, 0, 0)):
            g2 = tuple(min(255, max(0, a + b)) for a, b in zip(rgb, d))
            if g2 != rgb and g2 not in usados and g2 not in gemelos.values():
                gemelos[n] = g2
                break
    _ZONA = dict(reales=reales, centinelas=centinelas, rgbs=dict(zip(nombres, rgbs)),
                 gemelos=gemelos, poner=poner)


def _empaquetar(valor):
    a = np.asarray(valor, np.int64)
    return (a[..., 0] << 16) | (a[..., 1] << 8) | a[..., 2]


def cerrar_zonas(rgba, quien=''):
    """Pasa una hoja pintada con centinelas a sus colores de verdad.

    Lo que no es el bicho y tiene un color de zona se corre a su gemelo; los
    centinelas vuelven a su color. Devuelve cuántos píxeles se han corrido.
    """
    z = _ZONA
    opaco = rgba[..., 3] == 255
    clave = _empaquetar(rgba[..., :3])
    corridos = {}
    for n, rgb in z['rgbs'].items():
        m = opaco & (clave == _empaquetar(rgb))
        if m.any():
            rgba[m, :3] = z['gemelos'][n]
            corridos[n] = int(m.sum())
    for n, cent in z['centinelas'].items():
        m = opaco & (clave == _empaquetar(cent[:3]))
        rgba[m, :3] = z['rgbs'][n]
    # Ni un centinela suelto: si algo mezclara colores, aquí se vería.
    resto = opaco & (rgba[..., 0] == 1) & (rgba[..., 1] == 2)
    assert not resto.any(), f'{quien}: quedan centinelas'
    return corridos


def guardar_indexado(rgba, ruta):
    """Un PNG indexado de 8 bits: el 0 es el transparente y el resto, opacos."""
    alfa = rgba[..., 3]
    assert np.isin(alfa, (0, 255)).all(), f'{ruta}: alfa a medias'
    clave = _empaquetar(rgba[..., :3])
    colores = np.unique(clave[alfa == 255])
    assert len(colores) <= 255, f'{ruta}: {len(colores)} colores'
    indices = np.zeros(alfa.shape, np.uint8)
    indices[alfa == 255] = 1 + np.searchsorted(colores, clave[alfa == 255])
    paleta = [0, 0, 0]
    for c in colores.tolist():
        paleta += [(c >> 16) & 255, (c >> 8) & 255, c & 255]
    im = Image.fromarray(indices, 'P')
    im.putpalette(paleta)
    im.save(ruta, transparency=0, bits=8, compress_level=9)


def build(outdir, anims, slow=1.0, title_suffix=''):
    os.makedirs(outdir, exist_ok=True)
    if _ZONA:
        _ZONA['poner'](_ZONA['centinelas'])
    try:
        for name, poses in anims.items():
            assert len(poses) == FRAMES, name
            sheet = Image.new('RGBA', (G * UP * FRAMES, G * UP), (0, 0, 0, 0))
            for i, pose in enumerate(poses):
                cv = render_pose(pose)
                ys, xs = np.nonzero(cv[..., 3])
                if ys.min() < 1 or xs.min() < 1 or ys.max() > G - 2 or xs.max() > G - 2:
                    print(f'  aviso: {os.path.basename(outdir)}/{name}[{i}] toca el borde',
                          ys.min(), ys.max(), xs.min(), xs.max())
                img = Image.fromarray(cv, 'RGBA').resize((G * UP, G * UP), Image.NEAREST)
                sheet.paste(img, (i * G * UP, 0))
            rgba = np.array(sheet)
            quien = f'{os.path.basename(outdir)}/{name}'
            if _ZONA:
                corridos = cerrar_zonas(rgba, quien)
                if corridos:
                    print(f'  {quien}: corridos a su gemelo', corridos)
            guardar_indexado(rgba, os.path.join(outdir, f'{name}.png'))
    finally:
        if _ZONA:
            _ZONA['poner'](_ZONA['reales'])
    write_preview(outdir, anims, slow, title_suffix)
    print('ok', outdir, len(anims), 'animaciones')


def main(only=None):
    """Normal en la carpeta del personaje y cada variante en su subcarpeta.
    only: lista de variantes a generar (por defecto, todas)."""
    global BODY_KX, BODY_KY, RIBS, CHAR_SCALE
    if not only:
        build(OUTDIR, ANIMS)
    for name, v in VARIANTS.items():
        if only and name not in only:
            continue
        BODY_KX, BODY_KY, RIBS, CHAR_SCALE = v['kx'], v['ky'], v['ribs'], v.get('scale', 1.0)
        try:
            build(os.path.join(OUTDIR, name),
                  {n: [variant_pose(p, v) for p in poses] for n, poses in ANIMS.items()},
                  slow=v['slow'], title_suffix=f' ({name})')
        finally:
            BODY_KX, BODY_KY, RIBS, CHAR_SCALE = 1.0, 1.0, False, 1.0


def write_preview(outdir, anims, slow=1.0, title_suffix=''):
    """preview.html con las hojas incrustadas en base64 (funciona sin servidor).
    La plantilla es el preview.html del personaje."""
    import base64
    import json
    import re
    html = open(os.path.join(OUTDIR, 'preview.html'), encoding='utf-8').read()
    data = {n: 'data:image/png;base64,' + base64.b64encode(
        open(os.path.join(outdir, f'{n}.png'), 'rb').read()).decode() for n in anims}
    line = 'const sheets = ' + json.dumps(data) + ';'
    # quita cualquier versión anterior (una o varias líneas) y la vuelve a meter
    a = html.find('<script>') + len('<script>')
    b = html.index('const anims')
    html = html[:a] + '\n  ' + line + '\n  ' + html[b:]
    html = html.replace('url(${name}.png)', 'url(${sheets[name]})')
    if slow != 1.0:
        a = html.index('const anims')
        b = html.index('};', a)
        block = re.sub(r'(\w+): ([\d.]+)', lambda m: f'{m.group(1)}: {float(m.group(2)) * slow:g}', html[a:b])
        html = html[:a] + block + html[b:]
    if title_suffix:
        html = html.replace(' — animaciones</title>', f' — animaciones{title_suffix}</title>')
    open(os.path.join(outdir, 'preview.html'), 'w', encoding='utf-8').write(html)


# Las zonas que se pueden pintar desde la app (ver `preparar_zonas`): la
# primera de cada una es su base. Las lee también ../zonas.py.
ZONAS_COLOR = {
    'principal': ['CREAM', 'CREAM_SH', 'OUT'],
    'secundario': ['DARK', 'DARK_HI'],
    'ojos': ['EYE', 'LID'],
}

if __name__ == '__main__':
    posturas.montar(sys.modules[__name__], globals())
    preparar_zonas(sys.modules[__name__], ZONAS_COLOR, ['draw_bamboo'])
    main(sys.argv[1:])
