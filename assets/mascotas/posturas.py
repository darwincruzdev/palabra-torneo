"""Dormir, correr y morirse: lo que cada animal hace a su manera.

Las otras poses son el mismo muñeco de pie moviendo brazos y cara. Estas no:
un gato duerme hecho un ovillo y una tortuga, dentro del caparazón; un conejo
corre a brincos y una ninfa echa a volar. Así que cada especie dibuja las
suyas en su generar.py, con lo que hay aquí:

  dormir(L)          una sola postura; `L.b` es la respiración, de 0 a 1, y
                     `L.alza` lo que le falta a la cabeza para bajar del todo
  correr(L)          de perfil, mirando a la derecha; `L.i` es el fotograma
  correr_frente(L)   lo mismo, viniendo hacia nosotros
  correr_espalda(L)  y alejándose: se le ve la nuca, el lomo y la cola
  sentarse(L), olfatear(L), desperezarse(L)   de perfil, a la derecha
  acicalarse(L)      de frente, sentado; cada uno se limpia a su manera
  cadaver(L)         tieso; `L.tic` es el espasmo que le queda, de 0 a 1

`L` es el Lienzo de comun.py con las cosas de colocar la cabeza donde haga
falta: `L.cara(...)` la pinta de frente, `L.perfil(...)`, de lado, y
`L.nuca(...)`, por detrás.

El peso no estira el dibujo entero, que saldrían patas de goma: `L.Qb` son
las coordenadas del cuerpo echado, ya más plano o más abombado, y `L.gordura`
lo que engorda la barriga de los que corren.
"""
import math

import numpy as np

import comun as c

gota, union, corte, suave, pol, girar, sup = c.gota, c.union, c.corte, c.suave, c.pol, c.girar, c.sup


def ell(cx, cy, rx, ry, ang=0):
    return girar(lambda qx, qy: ((qx - cx) / rx) ** 2 + ((qy - cy) / ry) ** 2 <= 1, ang, (cx, cy))


def cap(ax, ay, bx, by, r):
    return gota(ax, ay, bx, by, r, r)


SUELO = 61.0
RESPIRA = (0, 0.45, 0.85, 1, 0.85, 0.45)
ESPASMO = (0, 0, 1, 0.3, 0.8, 0)


# ---------------------------------------------------------------- las poses
def zetas(i):
    camino = [(46, 25), (48, 21), (50, 17), (52, 13), (54, 9), (56, 5)]
    return [(*camino[j], int(j >= 3)) for j in (i % 6, (i + 3) % 6)]


# La voz de cada uno: coge aire, suelta tres notas y se queda tan ancho.
VOZ = [
    dict(),
    dict(sx=1.03, sy=1.04, eyes='happy', lh=(15, 47), rh=(49, 47)),
    dict(hrot=-4, eyes='happy', mouth='shout', lh=(13, 43), rh=(51, 43), fx=[('voz', 0)]),
    dict(hrot=-6, oy=-1, eyes='happy', mouth='shout', lh=(12, 41), rh=(52, 41), fx=[('voz', 1)]),
    dict(hrot=-4, eyes='happy', mouth='shout', lh=(13, 43), rh=(51, 43), fx=[('voz', 2)]),
    dict(mouth='smile', lh=(16, 48), rh=(48, 48)),
]
# Y para los que se estiran a dos patas, con los brazos o las alas en alto.
ESTIRON_DE_PIE = [
    dict(eyes='half', sy=0.97),
    dict(eyes='sleep', sx=0.98, sy=1.02, lh=(12, 40), rh=(52, 40)),
    dict(eyes='squeeze', mouth='yawn', sx=0.95, sy=1.07, lh=(9, 30), rh=(55, 30), hrot=-3),
    dict(eyes='squeeze', mouth='yawn', sx=0.95, sy=1.07, lh=(8, 28), rh=(56, 28), hrot=4),
    dict(eyes='sleep', sx=1.04, sy=0.95, lh=(12, 42), rh=(52, 42)),
    dict(),
]


def poner_poses(A):
    """Cambia en ANIMS lo de dormir y lo de correr. Lo de ponerse y quitarse
    de pie (bostezar, frotarse los ojos) se queda como estaba."""
    D = dict(postura='dormir', eyes='sleep', mouth='w')
    A['sleep'] = A['sleep'] + [dict(D, eyes='blink', alza=1), dict(D, alza=0.4), dict(D)]
    A['sleeping'] = [dict(D, b=RESPIRA[i], i=i, fx=[('zzz', zetas(i)), ('nosebubble', (0, 1, 2, 3, 2, 1)[i])])
                     for i in range(6)]
    A['wake'] = [dict(D), dict(D, eyes='half', alza=0.3), dict(D, eyes='half', alza=1)] + A['wake']
    for nombre, extra in (('run_right', dict(postura='correr')), ('run_left', dict(postura='correr', flip=True)),
                          ('run', dict(postura='correr_frente'))):
        A[nombre] = [dict(extra, i=i, eyes='open', mouth='pant', fx=[('speed', i)]) for i in range(6)]
    A['run_up'] = [dict(postura='correr_espalda', i=i, eyes='open', mouth='pant', fx=[('speed', i)]) for i in range(6)]
    # Las de pasar el rato en el parque. Sentarse, olfatear y estirarse van de
    # perfil, mirando a la derecha: a la izquierda, la app espeja la hoja.
    A['sit'] = [dict(postura='sentarse', i=i, eyes='blink' if i == 4 else 'open') for i in range(6)]
    A['sniff'] = [dict(postura='olfatear', i=i, eyes='half' if i in (1, 4) else 'open') for i in range(6)]
    A['groom'] = [dict(postura='acicalarse', i=i, eyes='sleep') for i in range(6)]
    A['stretch'] = [dict(postura='desperezarse', i=i, eyes=e, mouth=b) for i, (e, b) in enumerate((
        ('half', 'w'), ('sleep', 'w'), ('squeeze', 'pant'), ('squeeze', 'pant'), ('sleep', 'w'), ('open', 'w')))]
    A['call'] = VOZ
    A['dead'] = [dict(postura='cadaver', i=i, eyes='dead', mouth='dead') for i in range(6)]


BASE_POSE = dict(ox=0, oy=0, rot=0, i=0, b=0, alza=0, flip=False, eyes='open', mouth='w', brows=None,
                 blush=None, look=0, hrot=0, ll=(0, 0), rl=(0, 0), orejas=0, fx=(), mover=1.0, meneo=0.0, encoge=1.0, vuelta=0)


def variante(q, v):
    """La misma postura con la energía y la cara de cada peso."""
    q = dict(q, mover=v['move'] * 0.6 + 0.4 * (v['move'] > 0.5))
    if q['postura'] != 'dormir':
        if v['side_eyes'] and q['eyes'] == 'open' and not q.get('viva'):
            q['eyes'] = v['side_eyes']
    q['fx'] = [f for f in q.get('fx', ()) if f[0] not in v['drop']]
    return q


def montar(g, ns):
    """Engancha las posturas de la especie (`ns` es su globals())."""
    T, R, S, PIV = g.T, g.R, g.S, g.PIV

    def pintar(p):
        p = {**BASE_POSE, 'blush': g.DEF['blush'], **p}
        cv = np.zeros((g.G, g.G, 4), np.uint8)
        e = ns.get('BASE', g.BASE) * g.CHAR_SCALE * p['encoge']
        i, dormida = p['i'], p['postura'] == 'dormir'
        # `vuelta`: el bicho entero girado, para volteretas y cabriolas
        Mg = T(p['ox'], p['oy']) @ R(p['vuelta'], (32, 46)) @ S(e, e, PIV)
        p['rot'] = p['rot'] or p['vuelta']
        k = g.BODY_KX - 1
        ax, ay = (1 + k * 0.16, 1 + k * 0.55) if k < 0 else (1 + k * 0.25, 1 + k * 0.6)
        ay *= 1 + 0.05 * p['b']
        Q = g.coords(Mg)
        p['meneo'] = p['meneo'] or (0 if p['postura'] in ('dormir', 'cadaver') else 12 * math.sin(2 * math.pi * i / 6))
        L = c.Lienzo(g, cv, Q, Q, Q, p)
        L.Mg, L.Q, L.Qb = Mg, Q, g.coords(Mg @ S(ax, ay, (32, 61.5)))
        L.i, L.b, L.alza, L.mover, L.e = i, p['b'], p['alza'], p['mover'], e
        L.tic = ESPASMO[i]
        L.gordura = 1 + k * (0.55 if k < 0 else 0.95)
        L.A = None

        def colocar(dx, dy, rot, escala):
            L.Mh = g.cabeza_M(Mg @ T(dx, dy) @ R(rot, (32, 24)) @ S(escala, escala, (32, 40)), 'postura')
            L.Qh = g.coords(L.Mh)
            p['hrot'] = rot

        def cara(dx=0, dy=0, rot=0, escala=1.0, antes=None):
            colocar(dx, dy - 5 * p['alza'], rot, escala)
            if antes:
                antes(L)
            L.A = g.CARA(L)

        def perfil(dx=0, dy=0, rot=0, escala=1.0, antes=None):
            colocar(dx, dy, rot, escala)
            if antes:
                antes(L)
            g.PERFIL(L)

        def nuca(dx=0, dy=0, rot=0, escala=1.0, antes=None):
            colocar(dx, dy, rot, escala)
            if antes:
                antes(L)
            g.NUCA(L)

        def de_pie(rot=0, sx=1.0, sy=1.0, dy=0):
            """El cuerpo de siempre, para las que no se echan."""
            L.Qg = L.Qc = g.coords(g.body_M(Mg @ T(0, dy) @ R(rot, (32, 61.5)) @ S(sx, sy, (32, 61.5))))
        L.cara, L.perfil, L.nuca, L.colocar, L.de_pie = cara, perfil, nuca, colocar, de_pie

        def costillas(m, x, y, col, n=3, paso=3.6, alto=3.2):
            if g.RIBS:
                for j in range(n):
                    L.dentro(L.Q, m, cap(x + j * paso, y - alto, x + j * paso - 1, y + alto, 0.55), col)
        L.costillas = costillas

        ns[p['postura']](L)
        rayas(g, cv, p)
        g.CABEZA = L.Mh  # dónde ha quedado, para colgarle los accesorios
        if p['postura'] == 'cadaver':
            alma(cv, i)
        if L.A:
            mx, my = L.A['m']
            L.A['m'] = (mx, min(my, 50))  # que la burbuja no se salga por abajo
            for fx in p['fx']:
                if fx[0] != 'speed':
                    g.draw_fx(cv, fx, L.A)
        return cv[:, ::-1].copy() if p['flip'] else cv

    cabe = {}  # lo que encoge cada postura en cada peso, si no entra entera

    def bulto(q):
        ys, xs = np.nonzero(pintar({**q, 'fx': ()})[..., 3])
        return xs.min(), g.G - 1 - xs.max(), ys.min(), g.G - 1 - ys.max()

    def apartar(q):
        """Mueve la postura los píxeles que haga falta. ¿Cabe?"""
        for _ in range(12):
            izq, der, arriba, abajo = bulto(q)
            dx, dy = int(izq < 1) - int(der < 1), int(arriba < 1) - int(abajo < 1)
            if not dx and not dy:
                return min(izq, der, arriba, abajo) >= 1
            q['ox'] += -dx if q['flip'] else dx
            q['oy'] += dy
        return False

    def encajada(p):
        """Que no roce el marco. Encoge la postura entera, no el fotograma,
        para que no palpite; y luego aparta el píxel que haga falta."""
        q = {**BASE_POSE, **p}
        clave = (q['postura'], g.BODY_KX, g.CHAR_SCALE)
        if clave not in cabe:
            fotos = ([dict(b=b, alza=a) for b, a in ((0, 0), (1, 0), (0, 1))] if q['postura'] == 'dormir'
                     else [dict(i=i) for i in range(6)])
            e = 1.0
            while e > 0.8 and not all(apartar({**q, **f, 'encoge': e}) for f in fotos):
                e -= 0.02
            cabe[clave] = e
        q['encoge'] = cabe[clave]
        apartar(q)
        return pintar(q)

    g.POSTURA = encajada


def rayas(g, cv, p):
    """Las rayas de velocidad: detrás si va de lado, a los dos si viene."""
    for fx in p['fx']:
        if fx[0] != 'speed':
            continue
        ph = fx[1]
        de_lado = p['postura'] == 'correr'
        for n, y in enumerate((24, 33, 42) if de_lado else (30, 38, 46)):
            y += ph % 2
            for k in range(3 + (n + ph) % 3):
                xs = [1 + k + ph % 3] if de_lado else [2 + k, 61 - k]
                for x in xs:
                    if not cv[y, x, 3]:
                        cv[y, x] = g.PUFF_OUT


# ---------------------------------------------------------------- a cuatro patas
# Por fotograma: lo que sube, lo que cabecea, lo que se estira y, para cada
# pata (delantera cercana y lejana, trasera cercana y lejana), cuánto se
# adelanta y cuánto se levanta del suelo.
GALOPE = (
    (3.0, 0, 1.12, (9, 2.5), (6, 3.5), (-9, 2.5), (-6, 3.5)),    # estirado en el aire
    (1.0, 4, 1.04, (6, 0), (9, 1.5), (-5, 5), (-8, 4.5)),        # caen las de delante
    (0.0, 5, 0.92, (-3, 0), (2, 0), (3, 4), (0, 5)),
    (2.5, 0, 0.84, (-7, 3), (-4, 4), (7, 2.5), (4, 3.5)),        # recogido en el aire
    (1.0, -4, 0.94, (-1, 6), (2, 6), (6, 0), (9, 0)),            # caen las de atrás
    (0.0, -6, 1.06, (6, 6), (4, 7), (-3, 0), (0, 0)),            # empuja
)
TROTE = tuple(  # en diagonal, sin despegar mucho
    (1.2 * abs(math.sin(a)), 2 * math.sin(a), 1.0,
     (6 * math.cos(a), max(0, -4 * math.sin(a))), (-6 * math.cos(a), max(0, 4 * math.sin(a))),
     (-6 * math.cos(a), max(0, 4 * math.sin(a))), (6 * math.cos(a), max(0, -4 * math.sin(a))))
    for a in (2 * math.pi * i / 6 for i in range(6)))
CORRETEO = tuple(  # dos pasos por vuelta: las patitas casi no se ven
    (0.8 * (i % 2), 0, 1 + 0.04 * (i % 2),
     *(((4.5, -4.5, 0)[(i + d) % 3], (0, 0, 3)[(i + d) % 3]) for d in (0, 1, 1, 2)))
    for i in range(6))
BRINCOS = (  # las de atrás van juntas
    (0.0, 0, 0.90, (2, 0), (4, 0), (3, 0), (5, 0)),
    (2.5, -14, 1.06, (5, 5), (7, 5), (-5, 0), (-3, 0)),
    (7.5, -8, 1.14, (8, 3), (10, 3), (-9, 2.5), (-7, 3)),
    (8.5, 2, 1.04, (7, 3.5), (9, 3.5), (-6, 4), (-4, 4.5)),
    (4.0, 12, 0.98, (4, 1.5), (6, 1.5), (0, 5), (2, 5)),
    (0.5, 8, 0.90, (0, 0), (2, 0), (5, 2.5), (7, 2.5)),
)


def cuadrupedo(L, ciclo, *, pelo, sombra, lejos, brillo=None, mano=None, mano_lejos=None, barriga=None,
               cx=23, cy=47, rx=17, ry=9.2, r=3.5, cabeza=(12, 6), cola=None, encima=None, muslo=True,
               patas=None, giro=0.35, zancada=1.0, antes=None, gacha=0.0):
    """Un cuerpo echado hacia delante sobre cuatro patas, con la cabeza de
    perfil. `patas` es el color de las patas si no es el del pelo."""
    g, m = L.g, L.mover
    sube, inclina, estira, dc, dl, tc, tl = ciclo[L.i % 6]
    sube, inclina, estira = sube * m, inclina * m, 1 + (estira - 1) * m
    largo = rx * estira
    alto = ry * L.gordura
    cy = cy - sube - (alto - ry) * 0.25
    pata, pata_lejos = (patas or (pelo, lejos))
    eje = (cx, cy)
    Q = L.Q
    delante, detras = cx + largo * 0.60, cx - largo * 0.60

    def pierna(x, paso, cerca, trasera):
        dx, lift = paso[0] * m * zancada, paso[1] * m
        pie = (x + dx, SUELO - r - lift)
        rod = (x + dx * 0.35 + (-2.2 if trasera else 1.0), (cy + 3 + pie[1]) / 2)
        col = pata if cerca else pata_lejos
        f = union(gota(x, cy + 3, *rod, r + 0.7, r), gota(*rod, *pie, r, r - 0.3), ell(pie[0] + 1, pie[1] + 0.6, r + 0.7, r - 0.6))
        if muslo and trasera and cerca:
            f = union(f, ell(detras, cy + 2.5, r + 2.0, r + 2.2))
        b = L.pieza(Q, f, col, hi=brillo if cerca and patas is None else None)
        punta = mano if cerca else mano_lejos
        if punta is not None:
            L.dentro(Q, b, ell(pie[0] + 0.8, pie[1] + 0.8, r + 1.6, r), punta)

    L.sube, L.cuerpo = sube, (cx, cy, largo, alto)
    pierna(delante + 2, dl, False, False)
    pierna(detras + 2.5, tl, False, True)
    if cola:
        cola(L, cx - largo + 1.5, cy - alto * 0.35)
    f = girar(sup(cx, cy, largo, alto, 2.2), inclina, eje)
    cuerpo = L.pieza(Q, f, pelo, shade=sombra)
    if barriga is not None:
        L.dentro(Q, cuerpo, girar(ell(cx + 3, cy + alto * 0.95, largo * 0.8, alto * 0.42), inclina, eje), barriga)
    L.costillas(cuerpo, cx - 6, cy + 1, sombra)
    if encima:
        encima(L, cuerpo, cx, cy, largo, alto)
    pierna(detras, tc, True, True)
    pierna(delante, dc, True, False)
    L.perfil(cabeza[0] + (estira - 1) * 14, cabeza[1] - sube + inclina * giro, inclina * 0.3 + gacha, antes=antes)


def cuadrupedo_frente(L, *, pelo, sombra, brillo=None, mano=None, lejos=None, patas=None, cola=None, salto=2.5,
                      ancho=15, r=4.0, paso=5.0, juntas=False, encima=None, antes=None):
    """Viene de cara: la cabeza baja y adelantada, el lomo asomando detrás y
    las patas pisando por turnos."""
    a = 2 * math.pi * L.i / 6
    m = L.mover
    sube = salto * m * abs(math.sin(a))
    Q = L.Q
    ancho *= (1 + (L.gordura - 1) * 1.1)
    pata, detras = patas or (pelo, lejos)
    if cola:
        cola(L, 32 + 8 * math.sin(a) * m, 34 - sube)
    for s in (-1, 1):
        lift = paso * m * max(0, math.sin(a) * (1 if juntas else -s))
        L.pieza(Q, ell(32 + s * (ancho - 1), 57.4 - lift, r + 0.6, r - 0.6), detras)
    lomo = L.pieza(Q, sup(32, 46 - sube, ancho, 12, 2.2), pelo, shade=sombra)
    if encima:
        encima(L, lomo, sube)
    for s in (-1, 1):
        lift = paso * m * max(0, -math.sin(a) if juntas else s * math.sin(a))
        x = 32 + s * 7.0
        b = L.pieza(Q, union(cap(x, 47 - sube, x, 57 - lift, r - 0.4), ell(x, 57.4 - lift, r + 0.6, r - 0.4)), pata,
                    hi=brillo if patas is None else None)
        if mano is not None:
            L.dentro(Q, b, ell(x, 58 - lift, r + 1.6, r), mano)
    L.cara(0, 8 - sube, 3 * m * math.sin(a), antes=antes)


def cuadrupedo_espalda(L, *, pelo, sombra, brillo=None, mano=None, lejos=None, patas=None, planta=None, cola=None,
                       salto=2.5, ancho=15, r=4.0, paso=5.0, juntas=False, encima=None, antes=None, alto=11.5,
                       cabeza=6.0):
    """Se aleja: la cabeza por detrás, el lomo delante y las patas de atrás
    enseñando la planta (`planta`) cada vez que se levantan."""
    a = 2 * math.pi * L.i / 6
    m, Q = L.mover, L.Q
    sube = salto * m * abs(math.sin(a))
    ancho *= (1 + (L.gordura - 1) * 1.1)
    pata, delante = patas or (pelo, lejos)
    for s in (-1, 1):
        lift = paso * 0.7 * m * max(0, math.sin(a) * (1 if juntas else s))
        L.pieza(Q, ell(32 + s * (ancho - 0.5), 55 - lift, r, r - 0.4), delante)
    L.nuca(0, cabeza - sube, 3 * m * math.sin(a), antes=antes)
    lomo = L.pieza(Q, sup(32, 60 - alto - sube, ancho, alto, 2.2), pelo, shade=sombra)
    L.costillas(lomo, 27, 47 - sube, sombra, n=4, paso=3.6)
    if encima:
        encima(L, lomo, sube)
    for s in (-1, 1):
        lift = paso * m * max(0, -math.sin(a) if juntas else -s * math.sin(a))
        x = 32 + s * ancho * 0.56
        muslo = L.pieza(Q, ell(x, 54 - sube * 0.6 - lift * 0.4, r + 1.5, r + 1.2), pata, hi=brillo if patas is None else None)
        alza = lift > 1.5
        pie = L.pieza(Q, ell(x + s * 0.6, 58 - lift * 0.9, r + 0.8, r if alza else r - 0.9), pata if mano is None else mano)
        if alza and planta is not None:
            y = 58.6 - lift * 0.9
            L.dentro(Q, pie, union(ell(x + s * 0.6, y + 0.4, r * 0.55, r * 0.42),
                                   *(ell(x + s * 0.6 + d, y - r * 0.62, 0.8, 0.8) for d in (-2, 0, 2))), planta)
    if cola:
        cola(L, 32, 49 - sube, math.sin(a) * m)


# ---------------------------------------------------------------- pasar el rato
def onda(L, veces=1.0, desde=0.0):
    return math.sin(2 * math.pi * (L.i * veces + desde) / 6)


def sentado(L, *, pelo, sombra, lejos, brillo=None, mano=None, mano_lejos=None, barriga=None, patas=None, cola=None,
            encima=None, antes=None, rx=11.0, alto=13.2, r=3.4, anca=8.0, cabeza=(5, 2.5), echado=17):
    """Sentado de perfil, viendo pasar a los demás: respira, y mueve la cola."""
    Q, b = L.Q, RESPIRA[L.i] * L.mover
    ancho = rx * L.gordura
    pata, pata_lejos = patas or (pelo, lejos)

    def delantera(x, cerca):
        m = L.pieza(Q, union(gota(x, 46, x + 1.4, 57.6, r + 0.5, r - 0.4), ell(x + 2.6, 59, r + 1.2, 2.5)),
                    pata if cerca else pata_lejos, hi=brillo if cerca and patas is None else None)
        punta = mano if cerca else mano_lejos
        if punta is not None:
            L.dentro(Q, m, ell(x + 2.4, 59.4, r + 2.2, 3.4), punta)
    if cola:
        cola(L, 27 - ancho, 57.5, onda(L))
    delantera(38.5, False)
    eje = (27, 52)
    f = girar(sup(27, 60.8 - alto - b * 0.5, ancho, alto + b * 0.5, 2.2), echado, eje)
    m = L.pieza(Q, f, pelo, shade=sombra)
    if barriga is not None:
        L.dentro(Q, m, girar(ell(27 + ancho * 0.75, 48, ancho * 0.62, alto * 0.85), echado, eje), barriga)
    L.costillas(m, 27, 46, sombra)
    if encima:
        encima(L, m, 27, 60.8 - alto, ancho, alto)
    anca_x = 27 - ancho * 0.42
    L.pieza(Q, ell(anca_x, 54.2, anca * (1 + (L.gordura - 1) * 0.5), 6.6), pata, hi=brillo if patas is None else None)
    p = L.pieza(Q, ell(anca_x + 6.6, 59.4, 6.2, 2.4), pata)
    if mano is not None:
        L.dentro(Q, p, ell(anca_x + 9.6, 59.6, 5, 3.4), mano)
    delantera(35, True)
    L.perfil(cabeza[0], cabeza[1] - b, 0, antes=antes)


# Quieto sobre las cuatro patas, con un pasito de tanteo.
OLFATEO = (
    (0, 4, 1.0, (2, 0), (4, 0), (-1, 0), (1, 0)),
    (0, 5, 1.0, (2, 0), (4, 0), (-1, 0), (1, 0)),
    (0, 4, 1.0, (3, 2.4), (4, 0), (-1, 0), (1, 0)),
    (0, 4, 1.0, (4, 0), (4, 0), (-1, 0), (1, 0)),
    (0, 5, 1.0, (4, 0), (4, 0), (-1, 0), (1, 0)),
    (0, 4, 1.0, (3, 0), (4, 0), (-1, 0), (1, 0)),
)
HUSMEA = (0, 1.8, 0.4, 1.8, 0.2, 1.4)


def soplos(L, x, y):
    """Las rayitas del olfateo, delante de la nariz."""
    if L.i % 2 and L.mover > 0.5:
        for k in range(3):
            px, py = L.g.fwd(L.Mg, (x + (k % 2) * 2, y - k * 3))
            px, py = int(px), int(py)
            for a, b in ((px, py), (px + 1, py)):
                if 0 < a < L.g.G - 1 and 0 < b < L.g.G - 1 and not L.cv[b, a, 3]:
                    L.cv[b, a] = L.g.PUFF_OUT


def olfateo(L, **k):
    """La nariz pegada al suelo, arriba y abajo."""
    baja = HUSMEA[L.i] * L.mover
    k = {**dict(cx=20, cy=48, rx=15.5, ry=8.8, r=3.4, giro=0.0, cabeza=(9, 14.5)), **k}
    x, y = k.pop('cabeza')
    cuadrupedo(L, OLFATEO, cabeza=(x, y + baja), gacha=k.pop('gacha', 9) + baja, **k)
    soplos(L, 62, 58)


# Lo que baja el pecho, y por fotograma cada pata: primero estira las de
# delante con el culo en pompa, y luego echa el cuerpo adelante.
ESTIRON = (
    (0, 0, 1.0, (0, 0), (2, 0), (0, 0), (2, 0)),
    (0, 8, 1.06, (6, 0), (8, 0), (-1, 0), (1, 0)),
    (0, 15, 1.12, (10, 0), (12, 0), (-1, 0), (1, 0)),
    (0, 16, 1.14, (11, 0), (13, 0), (-1, 0), (1, 0)),
    (0, -5, 1.10, (2, 0), (4, 0), (-7, 1.5), (-1, 0)),
    (0, 0, 1.0, (0, 0), (2, 0), (0, 0), (2, 0)),
)
AGACHA = (0, 4, 9, 9.5, -1, 0)


def estiron(L, **k):
    """Desperezarse a cuatro patas, como los gatos."""
    k = {**dict(cx=22, cy=46.5, rx=15.5, ry=8.8, r=3.4, giro=0.0, cabeza=(10, 5)), **k}
    x, y = k.pop('cabeza')
    m = 0.55 + 0.45 * L.mover
    a = AGACHA[L.i] * m
    cuadrupedo(L, ESTIRON, cabeza=(x, y + a), gacha=-a * 0.7, **k)


def aseo(L, como, *, pelo, sombra, lejos, brillo=None, mano=None, mano_lejos=None, barriga=None, patas=None, cola=None,
         encima=None, antes=None, ancho=12.5, r=3.7, detras=None):
    """Sentado de frente, limpiándose: `como` es lamer, cara, oreja o sacudir."""
    Q, m = L.Q, 0.45 + 0.55 * L.mover
    s, rapido = onda(L) * m, (1 if L.i % 2 else -1) * m
    g_ = L.gordura
    W = ancho * (1 + (g_ - 1) * 1.0)
    pata = (patas or (pelo, lejos))[0]
    hi = brillo if patas is None else None

    def pie(f, punta):
        b = L.pieza(Q, f, pata, hi=hi)
        if mano is not None:
            L.dentro(Q, b, ell(*punta, r + 1.2, r + 0.8), mano)
    if cola:
        cola(L, 32 + W * 0.7, 57, onda(L))
    if detras:
        detras(L)
    cuerpo = L.pieza(Q, sup(32, 49, W, 12, 2.2), pelo, shade=sombra)
    if barriga is not None:
        L.dentro(Q, cuerpo, sup(32, 50.5, W * 0.66, 10, 2.2), barriga)
    L.costillas(cuerpo, 28, 49, sombra)
    if encima:
        encima(L, cuerpo)
    for k in (-1, 1):
        if como == 'oreja' and k == 1:
            continue
        L.pieza(Q, ell(32 + k * W * 0.84, 54.6, 6.6, 6.0), pata, hi=hi)
        pie(ell(32 + k * (W * 0.84 + 0.4), 59, 6.0, 2.7), (32 + k * (W * 0.84 + 1), 59.6))
    apoyo = [-1] if como in ('lamer', 'oreja') else ([-1, 1] if como == 'sacudir' else [])
    for k in apoyo:
        pie(union(cap(32 + k * 5, 47, 32 + k * 5, 57.5, r - 0.5), ell(32 + k * 5, 58.8, r + 0.6, 2.7)), (32 + k * 5, 59.4))
    if como == 'lamer':
        L.cara(1.5, 5 + s, 9 + 2 * s, antes=antes)
        pie(gota(42, 50, 39.5, 41.5 + 2.2 * s, r + 0.3, r), (39.5, 41 + 2.2 * s))
    elif como == 'cara':
        L.cara(0, 5, 5 * s, antes=antes)
        for k in (-1, 1):
            y = 41.5 - 3.4 * s * k
            pie(gota(32 + k * 12, 50.5, 32 + k * 10.5, y, r + 0.3, r), (32 + k * 10.5, y - 0.5))
    elif como == 'oreja':
        L.cara(-2.5, 5.5, 11 + 1.5 * rapido, antes=antes)
        pie(union(gota(43, 56, 53.5, 48, r + 2.4, r), gota(53.5, 48, 50.5 + rapido, 34.5 + 2.4 * rapido, r, r - 0.4)),
            (50.5 + rapido, 33.6 + 2.4 * rapido))
    else:
        L.cara(2.4 * rapido, 4, 11 * rapido, antes=antes)


# ---------------------------------------------------------------- cadáveres
ALMA = {'A': (236, 246, 255, 255), 'a': (188, 212, 240, 255), 'o': (104, 128, 176, 255), 'h': (255, 226, 120, 255)}
FANTASMA = (  # nace como una voluta, sube con su aureola y se deshace
    ["..o..", ".oAo.", ".ooo."],
    ["..ooo..", ".oAAAo.", "oAoAoAo", "oAAAAAo", ".oAaao.", "..ooo.."],
    ["..hhh..", ".......", "..ooo..", ".oAAAo.", "oAoAoAo", "oAAAAAo", "oAAAAao", ".oAao..", "..oo..."],
    ["..hhh..", ".......", "..ooo..", ".oAAAo.", "oAoAoAo", "oAAAAAo", "oAAAAao", "..oAao.", "...oo.."],
    ["..hhh..", ".......", "..ooo..", ".oAAAo.", "oAoAoAo", "oAAAAAo", "oaAaAao", ".o.o.o."],
    [".a...a.", "...A...", ".......", "a..a..a"],
)
SUBE = ((49, 27), (50, 22), (52, 17), (50, 13), (52, 9), (51, 5))


def alma(cv, i):
    """El alma, que se va. En su sitio del fotograma, no con el cuerpo."""
    filas, (cx, cy) = FANTASMA[i], SUBE[i]
    x0, y0 = cx - len(filas[0]) // 2, max(1, cy - len(filas) // 2)
    for y, fila in enumerate(filas):
        for x, letra in enumerate(fila):
            if letra != '.':
                cv[y0 + y, x0 + x] = ALMA[letra]


def panza_arriba(L, *, pelo, sombra, lejos, barriga, brillo=None, mano=None, mano_lejos=None, patas=None,
                 cx=42, rx=16.5, ry=8.8, r=3.3, largo=9.0, cabeza=(-11, 15, -72), escala=1.0, cola=None,
                 antes=None, encima=None, abre=1.0):
    """Tieso, boca arriba y con las patas al aire. En el espasmo, una de
    atrás da una sacudida. `cabeza` es cuánto se mueve y cuánto se gira."""
    g, Q = L.g, L.Q
    alto = ry * L.gordura
    cy = SUELO - alto
    alza = cy - alto  # el lomo está en el suelo; esto es la barriga
    pata, pata_lejos = patas or (pelo, lejos)

    def tiesa(x, dx, cerca, giro=0.0):
        base = (x, alza + 5)
        punta = (x + dx * abre + giro, alza + 2 - largo + abs(giro) * 0.3)
        b = L.pieza(Q, union(gota(*base, *punta, r + 0.5, r - 0.3), ell(*punta, r + 0.4, r)), pata if cerca else pata_lejos,
                    hi=brillo if cerca and patas is None else None)
        m = mano if cerca else mano_lejos
        if m is not None:
            L.dentro(Q, b, lambda x, y: y < punta[1] + 0.6, m)
    if cola:
        cola(L, cx + rx - 1, SUELO - 2.5)
    tiesa(cx + rx * 0.16, -0.6, False)
    tiesa(cx + rx * 0.80, 3.6, False)
    m = L.pieza(Q, sup(cx, cy, rx, alto, 2.3), pelo, shade=sombra)
    L.dentro(Q, m, ell(cx, cy - alto * 0.75, rx * 0.82, alto * 0.8), barriga)
    L.costillas(m, cx - 4, cy - alto * 0.35, sombra)
    if encima:
        encima(L, m, cx, cy, rx, alto)
    tiesa(cx - rx * 0.06, -2.4, True)
    tiesa(cx + rx * 0.60, 1.8, True, 3.5 * L.tic)
    L.cara(*cabeza, escala, antes=antes)


def polvo(L, *puntos):
    """Nubecitas a ras de suelo, si le queda energía para levantarlas."""
    if L.mover > 0.5:
        for x, y in puntos:
            px, py = L.g.fwd(L.Mg, (x, y))
            L.g.glyph(L.cv, L.g.PUFF_S, px, py, outline=L.g.PUFF_OUT)
