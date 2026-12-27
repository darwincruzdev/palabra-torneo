"""Lo que comparten las mascotas de ojos grandes: perro, pingüino, unicornio,
dinosaurio, zorro, tortuga y ninfa.

Las poses, los efectos, las variantes de peso y el guardado son los del panda
(panda/generar.py). Aquí está el esqueleto con el que se montan estas siete
—en qué orden se pintan cola, piernas, cuerpo, brazos y cabeza, de frente y de
perfil— y las piezas que usan todas: los ojos de 8 píxeles con reflejo, las
cejas, las bocas y los picos. Cada especie pone su paleta y sus dibujos.

Un módulo de especie define:
  OUT, EYE, EYE_HI, LID        colores; los demás son cosa suya
  detras(L)                    lo que va detrás del cuerpo: cola, crin, caparazón
  piernas(L), cuerpo(L), brazo(L, hombro, mano, lado), cabeza(L)
  lado_detras(L), lado_pierna(L, x, pie, lejos), lado_cuerpo(L),
  lado_brazo(L, hombro, mano, lejos), lado_cabeza(L)
  comida(cv, Q, cx, cy)        lo que come, sujeto entre las patitas
  nuca(L)                      la cabeza vista por detrás
  dormir(L), correr(L), correr_frente(L), correr_espalda(L)   ver posturas.py
  ESQ                          medidas: ojos, boca, cráneo… (ver `ESQ_BASE`)
y al final llama a `montar`.
"""
import importlib.util
import math
import os
import shutil

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))


def cargar_panda():
    """Una copia propia del generador del panda: cada especie le cambia cosas."""
    ruta = os.path.join(AQUI, 'panda', 'generar.py')
    spec = importlib.util.spec_from_file_location('panda_generar', ruta)
    g = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(g)
    return g


# ---------------------------------------------------------------- formas
def sup(cx, cy, rx, ry, n=2.4):
    """Superelipse: una elipse con los costados más llenos."""
    def f(qx, qy):
        return np.abs((qx - cx) / rx) ** n + np.abs((qy - cy) / ry) ** n <= 1
    return f


def pol(*pts):
    """Polígono cualquiera (regla par-impar)."""
    def f(qx, qy):
        dentro = np.zeros(np.shape(qx), bool)
        for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
            if ay == by:
                continue
            cruza = (ay > qy) != (by > qy)
            dentro ^= cruza & (qx < (bx - ax) * (qy - ay) / (by - ay) + ax)
        return dentro
    return f


def suave(*pts, veces=2):
    """El mismo polígono con las esquinas limadas (Chaikin)."""
    pts = list(pts)
    for _ in range(veces):
        nuevos = []
        for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
            nuevos += [(ax * .75 + bx * .25, ay * .75 + by * .25),
                       (ax * .25 + bx * .75, ay * .25 + by * .75)]
        pts = nuevos
    return pol(*pts)


def union(*fs):
    def f(qx, qy):
        m = fs[0](qx, qy)
        for h in fs[1:]:
            m = m | h(qx, qy)
        return m
    return f


def corte(a, b):
    return lambda qx, qy: a(qx, qy) & b(qx, qy)


def girar(f, grados, c):
    """La forma girada alrededor de `c`: para mover colas, orejas y alas."""
    if not grados:
        return f
    a = math.radians(grados)
    ca, sa = math.cos(a), math.sin(a)

    def h(qx, qy):
        dx, dy = qx - c[0], qy - c[1]
        return f(c[0] + ca * dx + sa * dy, c[1] - sa * dx + ca * dy)
    return h


def espejo(f, eje=32.0):
    return lambda qx, qy: f(2 * eje - qx, qy)


def gota(ax, ay, bx, by, ra, rb):
    """Cápsula que se estrecha: de radio `ra` en a, a `rb` en b."""
    vx, vy = bx - ax, by - ay
    L2 = vx * vx + vy * vy or 1e-9

    def f(qx, qy):
        t = np.clip(((qx - ax) * vx + (qy - ay) * vy) / L2, 0, 1)
        r = ra + (rb - ra) * t
        return (qx - ax - t * vx) ** 2 + (qy - ay - t * vy) ** 2 <= r * r
    return f


# ---------------------------------------------------------------- caras
# La pupila, la nariz y la boca: fijas, para que unos ojos claros sigan mirando.
NEGRO = np.array([12, 10, 13, 255], np.uint8)
OJOS = {
    'open':    (["..KKKK..", ".KKXXKK.", "KKXXWWKK", "KKXXWWKK", "KKXXXXKK", "KKUUKKKK", ".KUUUKK.", "..KKKK.."], True),
    'blink':   (["L......L", ".LLLLLL."], False),
    'happy':   (["..LLLL..", ".LL..LL.", "L......L"], False),
    'sleep':   (["L......L", ".LL..LL.", "..LLLL.."], False),
    'half':    (["LLLLLLLL", "KKXXWWKK", "KKXXXXKK", "KKUUKKKK", ".KUUUKK.", "..KKKK.."], True),
    'squeeze': (["LL......", "..LLL...", ".....LL.", "..LLL...", "LL......"], True),
    'sad':     (["..KKKK..", ".KKXXKK.", "KKXXWWKK", "KKXXWWKK", "KKXXXXKK", "KKKKKKKK", ".BBBBBB.", "..BBBB.."], True),
    'shiny':   (["..KKKK..", ".KKKWWK.", "KKKWWWWK", "KKKWWWWK", "KKKKWWKK", "KWWKKKKK", ".WWUUKK.", "..KKKK.."], True),
    'wide':    (["..KKKK..", ".KWWWWK.", "KWWWWWWK", "KWWKKWWK", "KWWKKWWK", "KWWWWWWK", ".KWWWWK.", "..KKKK.."], False),
    'angry':   (["KK......", "KKKKK...", "KKXXWWK.", "KKXXWWKK", "KKUUKKKK", ".KUUUKK.", "..KKKK.."], True),
    'sick':    (["LLLLLLLL", "KKXXXXKK", "KKUUKKKK", ".KUUKKK.", "..KKKK.."], True),
    'dead':    (["LL....LL", ".LL..LL.", "..LLLL..", "...LL...", "..LLLL..", ".LL..LL.", "LL....LL"], False),
}
CEJA = [".OO", "O.."]  # la de siempre, pequeña; la derecha se espeja
CEJAS = {
    'sad':   ["..OO", "OO.."],
    'angry': ["OO..", "..OO"],
}

# Con hocico: la primera fila es la nariz.
BOCAS_HOCICO = {
    'w':       [".XXXX.", "..XX..", "X.XX.X", ".X..X."],
    'smile':   [".XXXX.", "..XX..", "XXXXXX", ".XRRX.", "..XX.."],
    'pant':    [".XXXX.", "..XX..", "XXXXXX", ".XRRX.", ".XRRX.", "..XX.."],
    'o':       [".XXXX.", "..XX..", "..XX..", ".XRRX.", ".XRRX.", "..XX.."],
    'o_small': [".XXXX.", "..XX..", "..XX..", ".X..X.", "..XX.."],
    'frown':   [".XXXX.", "..XX..", "..XX..", ".X..X.", "X....X"],
    'sob':     [".XXXX.", "..XX..", ".XXXX.", "XRRRRX", "X....X"],
    'sick':    [".XXXX.", "..XX..", ".X..X.", "X.XX.X"],
    'chew':    [".XXXX.", "..XX..", ".XXXX.", ".XRRX.", "..XX.."],
    'bite':    [".XXXX.", "..XX..", ".XXXX.", "XRRRRX", ".XXXX."],
    'yawn':    [".XXXX.", "..XX..", ".XXXX.", "XRRRRX", "XRRRRX", ".XXXX."],
    'shout':   [".XXXX.", "..XX..", "XXXXXX", "XWWWWX", "XRRRRX", ".XXXX."],
    'grr':     [".XXXX.", "..XX..", ".XXXX.", "X....X"],
    'meh':     [".XXXX.", "..XX..", "..XX..", ".X..X."],
    'dead':    [".XXXX.", "..XX..", "XXXXXX", "..XRRX", "...RRR", "...RR."],
}
LADO_HOCICO = {
    'w':    ["XXX", "XX.", "X..", ".XX"],
    'pant': ["XXX", "XX.", "XXX", "RR.", "R.."],
}


def bocas_sin_nariz(w):
    """Las mismas bocas sin la nariz; `w` es la de estar tranquila."""
    fuera = {k: v[2:] for k, v in BOCAS_HOCICO.items()}
    fuera['meh'] = [".XXXX.", "X....X"]
    fuera['w'] = w
    return fuera


# Picos: N la cara, H el brillo, M la sombra, Q el contorno (no se repintan).
PICO_ANCHO = {  # pingüino
    'cerrado': ["..QQQQ..", ".QHHNNQ.", "QNNNNNNQ", ".QMMMMQ.", "..QQQQ.."],
    'abierto': ["..QQQQ..", ".QHHNNQ.", "QNNNNNNQ", ".QRRRRQ.", ".QMMMMQ.", "..QQQQ.."],
    'grito':   ["..QQQQ..", ".QHHNNQ.", "QNNNNNNQ", ".QRRRRQ.", ".QRRRRQ.", ".QMMMMQ.", "..QQQQ.."],
}
PICO_CURVO = {  # ninfa
    'cerrado': ["..QQ..", ".QHNQ.", "QHNNNQ", "QNNNMQ", ".QNMQ.", "..QQ.."],
    'abierto': ["..QQ..", ".QHNQ.", "QHNNNQ", "QNNNMQ", ".QRRQ.", ".QMMQ.", "..QQ.."],
    'grito':   ["..QQ..", ".QHNQ.", "QHNNNQ", "QNNNMQ", ".QRRQ.", ".QRRQ.", ".QMMQ.", "..QQ.."],
}


def bocas_de_pico(pico):
    c, a, y = pico['cerrado'], pico['abierto'], pico['grito']
    return {'w': c, 'smile': a, 'pant': a, 'o': y, 'o_small': a, 'frown': c, 'sob': a, 'sick': c,
            'chew': a, 'bite': y, 'yawn': y, 'shout': y, 'grr': c, 'meh': c, 'dead': a}


# ---------------------------------------------------------------- medidas
ESQ_BASE = dict(
    ojo_x=10.2,        # del centro de la cara a cada ojo
    ojo_y=26.6,
    ceja_y=19.6,
    boca_y=29.4,
    craneo=7.0,        # lo alto de la cabeza sin orejas, cresta ni cuerno
    barbilla=40.0,
    ancho=43.0,        # lo ancho de la cabeza a la altura de los ojos
    rubor_x=15.5,
    rubor_y=33.0,
    lado_ojo=(41.0, 26.4),
    lado_boca=(52.4, 28.4),
    lado_rubor=(40.0, 34.0),
    come=(28.5, 35.5),  # dónde pone las patitas para sujetar la comida
    hombro=41.5,
)

# Cuánto menea la cola, las orejas o las alas en cada animación (en grados).
MENEO = {'idle': 5, 'happy': 16, 'hungry': 8, 'eat': 8, 'sad': 0, 'jump': 10, 'walk_right': 9,
         'walk_left': 9, 'run_right': 14, 'run_left': 14, 'run': 14, 'play': 18, 'angry': 6,
         'surprised': 4, 'sick': 0, 'celebrate': 18, 'pet': 14}


class Lienzo:
    """Lo que necesita una pieza para pintarse: el lienzo, las coordenadas del
    cuerpo (Qg), de la cabeza (Qh) y de la cola (Qc), la pose y el meneo de
    este fotograma."""

    def __init__(self, g, cv, Qg, Qh, Qc, p):
        self.g, self.cv, self.Qg, self.Qh, self.Qc, self.p = g, cv, Qg, Qh, Qc, p
        self.meneo = p.get('meneo', 0.0)
        self.barriga = None

    def pieza(self, Q, f, col, **k):
        return self.g.part(self.cv, Q, f, col, **k)

    def dentro(self, Q, mascara, f, col):
        """Pinta f sólo dentro de la máscara: manchas y rayas sin salirse."""
        m = mascara & f(*Q)
        self.cv[m] = col
        return m


    def craneo(self, f, col, barbilla, **k):
        """La cabeza. Donde el contorno de la barbilla cae sobre la barriga va
        en sombra y no en negro, como en las imágenes de referencia."""
        m = self.g.part(self.cv, self.Qh, f, col, **k)
        if self.barriga is not None:
            borde = self.g.dil(m) & ~m & self.barriga
            self.cv[borde] = barbilla
        return m

    def tripa(self, forma, barriga, col, sombra, claro, claro_sh):
        """El cuerpo con su barriga (y las costillas de la enclenque)."""
        g, Q = self.g, self.Qg
        m = self.pieza(Q, forma, col, shade=sombra)
        self.dentro(Q, m, barriga, claro)
        self.dentro(Q, m, lambda x, y: barriga(x, y) & ~barriga(x + 0.8, y + 1.5), claro_sh)
        self.barriga = m & barriga(*Q)
        g.ribs(self.cv, Q, self.barriga, claro_sh)
        return m

    def pies(self, col, dedos, rx=5.8, ry=3.9, hi=None):
        for cx, (dx, dy) in ((24.3, self.p['ll']), (39.7, self.p['rl'])):
            m = self.pieza(self.Qg, self.g.ell(cx + dx, 58 + dy, rx, ry), col, hi=hi)
            for d in (-1.8, 1.8):
                self.dentro(self.Qg, m, self.g.cap(cx + dx + d, 60 + dy, cx + dx + d, 62 + dy, 0.6), dedos)


def velocidad(g, cv, p, margen):
    for fx in p['fx']:
        if fx[0] == 'speed':
            ph = fx[1]
            for n, y in enumerate((28, 37, 46)):
                for k in range(3 + (n + ph) % 3):
                    cv[y + (ph % 2), 1 + k + (ph % 3)] = g.PUFF_OUT
        elif fx[0] == 'puff':
            g.glyph(cv, g.PUFF_S, fx[1] - margen, fx[2], outline=g.PUFF_OUT)


def montar(g, ns, nombre, zonas, burbuja, glifos):
    """Engancha los dibujos de la especie al generador.

    ns: `globals()` de la especie. Los colores se leen de ahí al pintar, no
    antes: `preparar_zonas` los cambia por centinelas mientras se genera.
    """
    esq = {**ESQ_BASE, **ns.get('ESQ', {})}
    ns['ESQ'] = esq
    g.OUT, g.EYE, g.LID = ns['OUT'], ns['EYE'], ns['LID']
    g.GCOL.update({'K': ns['EYE'], 'k': ns['EYE'], 'X': NEGRO, 'U': ns['EYE_HI'], 'L': ns['LID'], 'O': ns['OUT'], **glifos})
    g.EYES, g.BROWS = dict(OJOS), dict(CEJAS)
    g.MOUTHS = ns['BOCAS']
    g.SIDE_MOUTHS = ns['BOCAS_LADO']
    g.BUBBLE = burbuja
    # En las imágenes de referencia no llevan mofletes: sólo al emocionarse.
    g.DEF['blush'] = None
    g.OUTDIR = os.path.join(AQUI, nombre)

    for anim, poses in g.ANIMS.items():
        for i, pose in enumerate(poses):
            pose['meneo'] = MENEO.get(anim, 0) * math.sin(2 * math.pi * i / g.FRAMES)
            pose['anim'] = anim
    for pose in g.ANIMS['eat']:
        _, ay, _, by = pose['bamboo']
        x1, x2 = esq['come']
        pose['lh'], pose['rh'] = (x1, ay + 2.5), (x2, by + 2.5)

    G, T, R, S = g.G, g.T, g.R, g.S
    PIV, NECK, fwd, coords, glyph = g.PIV, g.NECK, g.fwd, g.coords, g.glyph

    def cola_M(Mg, lado):
        """La cola adelgaza con el cuerpo, pero con la barriga del obeso no se
        ensancha: sólo se aparta, que si no se saldría del marco."""
        if g.BODY_KX <= 1:
            return g.body_M(Mg)
        return Mg @ T(lado * (g.BODY_KX - 1) * 16, 0)

    def cara(L):
        cv, Mh, p = L.cv, L.Mh, L.p
        ns['cabeza'](L)

        if p['blush']:
            col, rx, ry = g.BLUSHES[p['blush']]
            for s in (-1, 1):
                g.part(cv, L.Qh, g.ell(32 + s * esq['rubor_x'], esq['rubor_y'], rx, ry), col, outline=False)

        k = round((p['rot'] + p['hrot']) / 90)
        filas, espejar = g.EYES[p['eyes']]
        for lado, s in ((0, -1), (1, 1)):
            ax, ay = fwd(Mh, (32 + s * esq['ojo_x'], esq['ojo_y']))
            glyph(cv, filas, ax + p['look'], ay, k, mirror=(lado == 1 and espejar))
            ceja = g.BROWS[p['brows']] if p['brows'] else CEJA
            if p['eyes'] != 'dead':
                ax, ay = fwd(Mh, (32 + s * (esq['ojo_x'] - 0.6), esq['ceja_y']))
                glyph(cv, ceja, ax, ay, k, mirror=(lado == 1))
        boca = (32, esq['boca_y'])
        ax, ay = fwd(Mh, boca)
        glyph(cv, g.MOUTHS[p['mouth']], ax, ay, k, valign='t')
        oy = esq['ojo_y']
        return {'Mh': Mh, 'eL': fwd(Mh, (32 - esq['ojo_x'], oy)), 'eR': fwd(Mh, (32 + esq['ojo_x'], oy)),
             'm': fwd(Mh, boca), 'top': fwd(Mh, (32, esq['craneo'])),
             'hl': fwd(Mh, (11.0, 20)), 'hr': fwd(Mh, (53.0, 20)), 'hrt': fwd(Mh, (53, 6.5))}

    def perfil(L):
        cv, Mh, p = L.cv, L.Mh, L.p
        ns['lado_cabeza'](L)
        ax, ay = fwd(Mh, esq['lado_ojo'])
        glyph(cv, g.EYES[p['eyes']][0], ax, ay)
        cx, cy = fwd(Mh, (esq['lado_ojo'][0] + 0.8, esq['ceja_y']))
        glyph(cv, CEJA, cx, cy, mirror=True)
        ax, ay = fwd(Mh, esq['lado_boca'])
        glyph(cv, g.SIDE_MOUTHS[p['mouth']], ax, ay, valign='t')

    def render(p, with_fx=True):
        cv = np.zeros((G, G, 4), np.uint8)
        e = g.BASE * g.CHAR_SCALE
        Mg = T(p['ox'], p['oy']) @ R(p['rot'], PIV) @ S(p['sx'], p['sy'], PIV) @ S(e, e, PIV)
        Mh = g.cabeza_M(Mg @ T(p['hdx'], p['hdy']) @ R(p['hrot'], NECK))
        L = Lienzo(g, cv, coords(g.body_M(Mg)), coords(Mh), coords(cola_M(Mg, 1)), p)
        L.Mh = Mh
        if with_fx:
            for fx in p['fx']:
                if fx[0] == 'confetti':
                    g.draw_fx(cv, fx, None)

        ns['detras'](L)
        ns['piernas'](L)
        ns['cuerpo'](L)

        def brazos():
            y = esq['hombro']
            ns['brazo'](L, (21.5, y), p['lh'], 0)
            ns['brazo'](L, (42.5, y), p['rh'], 1)

        if not p['front']:
            brazos()
        A = cara(L)

        if p['front']:
            brazos()
        if p['bamboo']:
            ax, ay, bx, by = p['bamboo']
            ns['comida'](cv, L.Qg, (ax + bx) / 2, (ay + by) / 2)

        if with_fx:
            for fx in p['fx']:
                if fx[0] != 'confetti':
                    g.draw_fx(cv, fx, A)
        return cv

    def render_side(p):
        cv = np.zeros((G, G, 4), np.uint8)
        e = g.BASE * g.CHAR_SCALE
        Mg = T(p['ox'], p['oy']) @ R(p['rot'], PIV) @ S(e, e, PIV)
        Mh = g.cabeza_M(Mg @ T(0, p['hdy']) @ R(p['hrot'], NECK), 'lado')
        L = Lienzo(g, cv, coords(g.body_M(Mg)), coords(Mh), coords(cola_M(Mg, -1)), p)
        L.Mh = Mh
        (nfx, nfl), (ffx, ffl) = p['nf'], p['ff']

        ns['lado_detras'](L)
        ns['lado_brazo'](L, (29, 42.5), p['fh'], True)
        ns['lado_pierna'](L, 33, (33 + ffx, 58.4 - ffl), True)
        ns['lado_cuerpo'](L)
        ns['lado_pierna'](L, 29, (29 + nfx, 58.4 - nfl), False)
        perfil(L)
        ns['lado_brazo'](L, (33, 42.5), p['nh'], False)
        velocidad(g, cv, p, 3)
        return cv[:, ::-1].copy() if p['flip'] else cv

    def encajada(pintar):
        """Si la figura roza el marco (un salto, una cola en plena vuelta), la
        aparta el píxel que haga falta."""
        def f(p, **mas):
            q = dict(p)
            for _ in range(4):
                a = pintar({**q, 'fx': []})[..., 3] > 0
                dx = int(a[:, 0].any()) - int(a[:, -1].any())
                dy = int(a[0].any()) - int(a[-1].any())
                if not dx and not dy:
                    break
                q['ox'] += -dx if q.get('flip') and pintar is render_side else dx
                q['oy'] += dy
            return pintar(q, **mas)
        return f

    g.render, g.render_side = encajada(render), encajada(render_side)
    g.CARA, g.PERFIL, g.NUCA = cara, perfil, ns['nuca']
    import posturas  # aquí, que posturas usa este módulo
    posturas.montar(g, ns)
    ns['ZONAS_COLOR'] = zonas


def principal(g, ns, nombre, titulo, argv):
    """El `python generar.py [variantes]` de cada especie."""
    import sys
    plantilla = os.path.join(AQUI, nombre, 'preview.html')
    if not os.path.exists(plantilla):
        shutil.copy(os.path.join(AQUI, 'panda', 'preview.html'), plantilla)
        html = open(plantilla, encoding='utf-8').read().replace('Panda — animaciones', f'{titulo} — animaciones')
        open(plantilla, 'w', encoding='utf-8').write(html)
    g.preparar_zonas(sys.modules[ns['__name__']], ns['ZONAS_COLOR'], [n for n in ('comida', 'cama') if n in ns])
    g.main(argv)
