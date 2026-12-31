"""Lo que se le nota a una mascota según cómo la cuiden.

Tres familias de hojas, sobre el mismo esqueleto que las demás (posturas.py;
el baile, de pie, con el de siempre):

  feliz, juntas        de contenta: una a solas y otra con una amiga al lado
  baile                el suyo: lo bailan dos a la vez, cada una a su manera
  mimo_*               lo que hace al acariciarla: cabeza, barriga y pies
  espera, suspiro, rincon   de abandonada

Las de perfil miran a la derecha; a la izquierda, la app espeja la hoja.

Al ejecutarlo sólo añade estas doce poses: las hojas de la adulta, dentro de los
paquetes de las otras edades y en los dos ficheros de anclajes. Si se rehacen los
paquetes con edades.py, hay que pasar después envidia.py y éste.

Uso:  python emociones.py
"""
import json
import math
import os

import numpy as np

import posturas
from posturas import ell, gota, onda, pol, suave, sup, union

AQUI = os.path.dirname(os.path.abspath(__file__))
ESPECIES = ('conejo', 'dinosaurio', 'gatito', 'hamster', 'ninfa', 'panda', 'perro', 'pinguino', 'rana', 'tortuga',
            'unicornio', 'zorro')
AVES = ('pinguino', 'ninfa')
# El color de la planta del pie de cada una.
PLANTA = dict(conejo='EAR_IN', dinosaurio='CREMA_SH', gatito='EAR_IN', hamster='EAR_IN', ninfa='PATA_SH',
              panda='DARK_HI', perro='DEDO', pinguino='PATA_SH', rana='CREAM_SH', tortuga='PETO', unicornio='DEDO',
              zorro='OREJA')
NOTA = ["..KK", "..K.", "..K.", "KKK.", "KKK."]
NOTA_COL = (120, 96, 200, 255)
# Los ojos de pena: el párpado cae hacia fuera. Los `half` de siempre, con el
# párpado recto, parecen de enfado. Por el ancho del ojo de cada especie.
OJO_PENA = {
    8: ["....LLLL", "..LLWWKK", "LLKKWWKK", "KKKKKKKK", ".KKKKKK.", "..KKKK.."],
    6: ["...LLL", ".LLWWK", "LKWWKK", "KKKKKK", ".KKKK."],
    5: ["...LL", ".LLWK", "LKWKK", "KKKKK", ".KKK."],
}


def montar(g, ns, especie):
    """Le da a la especie las poses de aquí: cada una, una función en `ns`."""
    planta = lambda: ns[PLANTA[especie]]
    ave = especie in AVES
    boca = g.SIDE_MOUTHS['w']  # de perfil, la boca del revés; el pico se queda como está
    g.SIDE_MOUTHS['meh'] = boca if ave else boca[:-2] + [boca[-1], boca[-2]]
    g.EYES['pena'] = (OJO_PENA[len(g.EYES['open'][0][0])], True)

    def cuerpo_de():
        """pelo, sombra, brillo, lejos, barriga, patas, mano; leídos al pintar."""
        if especie == 'pinguino':
            return dict(pelo=ns['PLUMA'], sombra=ns['PLUMA_SH'], brillo=ns['PLUMA_HI'], lejos=ns['PLUMA_FAR'],
                        barriga=ns['BLANCO'], brazo=ns['PLUMA'], pie=ns['PATA'])
        if especie == 'ninfa':
            return dict(pelo=ns['ALA_SH'], sombra=ns['ALA_FAR'], brillo=None, lejos=ns['ALA_FAR'],
                        barriga=ns['CREMA'], brazo=ns['ALA'], pie=ns['PATA'], mano=ns['CREMA'])
        a = dict(ns['aspecto']())
        patas = a.pop('patas', None)
        a['brazo'] = a['pie'] = patas[0] if patas else a['pelo']
        if patas:
            a['lejos'], a['brillo'] = patas[1], None
        if especie == 'tortuga':
            a.update(barriga=ns['PETO'])
        return a

    def nota(L, x, y, col=NOTA_COL):
        px, py = g.fwd(L.Mg, (x, y))
        g.GCOL['q'] = g.C(*col[:3])
        g.glyph(L.cv, [f.replace('K', 'q') for f in NOTA], px, py, outline=g.WHITE)

    def pinta(L, filas, x, y, borde=None):
        px, py = g.fwd(L.Mg, (x, y))
        g.glyph(L.cv, filas, px, py, outline=borde)

    def corazon(L, x, y, grande=0):
        pinta(L, g.HEART_L if grande else g.HEART_S, x, y, g.HEART_OUT)

    def chispa(L, x, y, grande=0):
        pinta(L, g.SPARK_L if grande else g.SPARK_S, x, y, g.STAR_OUT)

    def antes_cara(L):
        """Lo que va detrás de la cabeza de frente: crin, pinchos o copete."""
        if especie == 'dinosaurio':
            ns['pinchos_frente'](L)
        elif especie == 'unicornio':
            ns['crin'](L, L.Qh, L.meneo * 0.5)
        elif especie == 'pinguino':
            L.pieza(L.Qh, posturas.girar(ns['COPETE'], L.meneo, (32, 9)), ns['PLUMA'], shade=ns['PLUMA_SH'])

    def antes_perfil(L):
        if especie == 'dinosaurio':
            ns['pinchos_lado'](L)
        elif especie == 'unicornio':
            ns['con_crin'](L)
        elif especie == 'pinguino':
            ns['copete_lado'](L)

    # ------------------------------------------------------------ sentada de frente
    def sentada(L, cabeza, brazos, plantas=0.0, ancho=13.0, mueve=(0, 0)):
        """Sentada mirándonos. `brazos`, dónde acaba cada mano; `plantas`, de 0
        a 1, cuánto levanta los pies y nos enseña la planta."""
        a, Q = cuerpo_de(), L.Q
        W = ancho * (1 + (L.gordura - 1))
        if especie == 'tortuga':
            ns['concha_detras'](L)
        elif especie in ('pinguino', 'ninfa'):
            pass
        elif ns.get('cola_frente'):
            ns['cola_frente'](L, 32 + W * 0.7, 57, onda(L))
        if especie == 'tortuga':
            a.update(pelo=ns['PIEL_SH'], sombra=ns['PIEL_FAR'])
        m = L.pieza(Q, sup(32, 49, W, 12, 2.2), a['pelo'], shade=a['sombra'])
        if a.get('barriga') is not None:
            L.dentro(Q, m, sup(32, 50.5, W * 0.7, 10.2, 2.2), a['barriga'])
        L.costillas(m, 28, 49, a['sombra'])
        for k, sube in zip((-1, 1), mueve):
            x = 32 + k * (W * 0.84 + 1)
            if plantas:
                y = 56.2 - sube
                pie = L.pieza(Q, ell(x, y, 5.6, 5.4), a['pie'], hi=a.get('brillo') if not ave else None)
                L.dentro(Q, pie, union(ell(x, y + 1.4, 2.9, 2.3), *(ell(x + d, y - 2.6 - (d == 0) * 0.7, 1.1, 1.1) for d in (-2.8, 0, 2.8))),
                         planta())
            else:
                if not ave:
                    L.pieza(Q, ell(32 + k * W * 0.84, 54.6, 6.4, 5.8), a['pie'], hi=a.get('brillo'))
                pie = L.pieza(Q, ell(x - k * 0.6, 59, 5.6, 2.7), a['pie'])
                if a.get('mano') is not None and not ave:
                    L.dentro(Q, pie, ell(x, 59.6, 6, 3.4), a['mano'])

        def brazo(k, punta):
            b = L.pieza(Q, gota(32 + k * W * 0.72, 43.5, *punta, 4.2 if ave else 3.9, 3.0 if ave else 3.6), a['brazo'],
                        hi=a.get('brillo'))
            if a.get('mano') is not None:
                L.dentro(Q, b, ell(*punta, 4.2, 4.0), a['mano'])
        (li, lf), (ri, rf) = brazos
        if not lf:
            brazo(-1, li)
        if not rf:
            brazo(1, ri)
        L.cara(*cabeza, antes=antes_cara)
        if lf:
            brazo(-1, li)
        if rf:
            brazo(1, ri)

    # ------------------------------------------------------------ panza arriba
    def panza(L, cabeza=(-12.5, 13.5, -12), patea=0.0, mano=0.0):
        """Tirada de espaldas y a gusto: la barriga al aire y las patas flojas."""
        a, Q = cuerpo_de(), L.Q
        alto = 11.6 * (1 + (L.gordura - 1) * 0.8)
        cy = 61 - alto
        r = 2.6 if ave else 3.6
        if especie in ('gatito', 'zorro', 'perro', 'unicornio'):
            ns['cola_frente'](L, 53, 59, onda(L))
        elif especie == 'dinosaurio':
            L.pieza(Q, union(gota(54, 57, 60, 58, 4.4, 3.0), gota(60, 58, 67, 54, 3.0, 1.2)), a['pelo'], shade=a['sombra'])
        elif especie == 'conejo':
            L.pieza(Q, ell(62.5, 57, 4.0, 4.0), ns['TAIL_COL'])

        def punta(b, x, y, rr):
            if a.get('mano') is not None:
                L.dentro(Q, b, ell(x, y, rr, rr), a['mano'])
        lejos = a['lejos'] if not ave else ns['PATA_SH']
        x, y = 56.5 - patea, cy - alto + 0.5
        L.pieza(Q, gota(53, cy, x, y, r + 0.8, r), lejos)
        # la mano de allá, que asoma por detrás de la cabeza
        x, y = 40.5 + mano, cy - alto - 2.5
        punta(L.pieza(Q, gota(35, cy - 3, x, y, 3.6, 3.2), a['lejos'] if not ave else a['brazo']), x, y, 3.8)
        m = L.pieza(Q, sup(44, cy, 17.5, alto, 2.2), a['pelo'], shade=a['sombra'])
        if a.get('barriga') is not None:
            L.dentro(Q, m, ell(46, cy - alto * 0.36, 11.5, alto * 0.9), a['barriga'])
        L.costillas(m, 43, cy - 2, a['sombra'])
        # la pata de este lado, doblada, enseñando la planta
        rod, pie = (58, cy + 4.5), (62.5 + patea * 0.5, cy - 4 - patea)
        if not ave:
            L.pieza(Q, gota(54, cy + 6, *rod, 4.8, 4.2), a['pie'], hi=a.get('brillo'))
        L.pieza(Q, gota(*rod, *pie, r + 0.4, r), a['pie'], hi=a.get('brillo') if not ave else None)
        p = L.pieza(Q, ell(*pie, r + 1.0, r + 1.4, 20), a['pie'] if a.get('mano') is None or ave else a['mano'])
        L.dentro(Q, p, ell(pie[0] + 0.6, pie[1] + 0.8, r * 0.55, r * 0.6), planta())
        L.cara(*cabeza, antes=antes_cara)
        x, y = 40.5 + mano, cy + 0.5 - mano
        punta(L.pieza(Q, gota(33, cy + 6.5, x, y, 3.9, 3.4), a['brazo'], hi=a.get('brillo')), x, y, 4.0)

    # ------------------------------------------------------------ los mimos
    def amor(L, *donde):
        """Los corazones que se le escapan. A la que está triste, ninguno."""
        if not L.p.get('apagada'):
            for k, (x, y, b) in enumerate(donde):
                corazon(L, x, y - (L.i + 3 * k) % 6 * 0.8, b)

    def mimo_cabeza(L):
        """Se derrite: empuja la cabeza contra la mano, con los ojos cerrados."""
        s, triste = onda(L), L.p.get('apagada')
        k = 0.35 if triste else 1
        L.meneo = 10 * s * k
        L.p['orejas'] = 58 if triste else 30
        sentada(L, (3.2 * s * k, 5.5 + abs(s) * k + (1 - k) * 2, 9 * s * k), (((25.5, 53), True), ((38.5, 53), True)))
        amor(L, (3, 12, 1), (61, 8, 0))

    def mimo_barriga(L):
        s, k = onda(L), 0.3 if L.p.get('apagada') else 1
        L.p['orejas'] = 40 if k < 1 else 6
        panza(L, cabeza=(-12.5, 13.5 + 0.8 * abs(s) * k, -11.5 + 2.4 * s * k), patea=2.2 * s * k, mano=1.2 * s * k)
        amor(L, (54, 22, 1), (62, 32, 0))

    def mimo_pies(L):
        """Cosquillas: encoge un pie y luego el otro, y no puede parar de reír."""
        s, k = 1 if L.i % 2 else -1, 0.3 if L.p.get('apagada') else 1
        L.meneo = 8 * s * k
        L.p['orejas'] = 50 if k < 1 else 8
        manos = (((13, 40 + 2 * s), False), ((51, 40 - 2 * s), False)) if k == 1 else (((24, 52), True), ((40, 52), True))
        sentada(L, (1.6 * s * k, 3.5 + (1 - k) * 3, 7 * s * k), manos, plantas=1, mueve=(max(0, 3.4 * s * k), max(0, -3.4 * s * k)))
        amor(L, (3, 9, 0), (61, 9, 1))

    # ------------------------------------------------------------ la pena
    def espera(L):
        """Sentada, mirando hacia arriba: hacia ti. Levanta una patita."""
        sube = (0, 1.5, 4, 5, 4, 1)[L.i]
        L.p['orejas'] = 58
        L.meneo = 0
        sentada(L, (0, 3.4, 4 if L.i in (2, 3, 4) else 0), (((24, 55), True), ((41, 54 - sube * 2.2), True)), ancho=11.5)

    def suspiro(L):
        """Tumbada, con la barbilla en el suelo: coge aire y lo suelta."""
        a, Q = cuerpo_de(), L.Q
        b = (0, 0.5, 1, 1, 0.2, 0)[L.i]
        L.p['orejas'], L.meneo = 66, 0
        if especie == 'dinosaurio':
            L.pieza(Q, union(gota(52, 57, 58, 59, 4.4, 2.8), gota(58, 59, 65, 59.4, 2.8, 1.2)), a['pelo'], shade=a['sombra'])
        elif especie in ('gatito', 'perro', 'zorro', 'unicornio'):
            tirada(L)
        elif especie == 'conejo':
            L.pieza(Q, ell(59.5, 55, 4.0, 4.0), ns['TAIL_COL'])
        elif especie == 'ninfa':
            L.pieza(Q, suave((50, 53), (58, 56), (65, 58.6), (64, 61), (54, 61)), a['sombra'])
        alto = (9.6 + b * 1.3) * (1 + (L.gordura - 1) * 0.7)
        m = L.pieza(Q, sup(41, 61 - alto, 18.5, alto, 2.2), a['pelo'], shade=a['sombra'])
        if especie == 'tortuga':
            ns['placas'](L, Q, m, 41, 59 - alto, 18.5, alto)
        elif especie == 'gatito':
            ns['lomo_rayado'](L, m, 46, 61 - alto, 18, alto)
        L.costillas(m, 42, 61 - alto, a['sombra'])
        if not ave:
            L.pieza(Q, ell(51, 55.4, 7.6, 5.6), a['pie'], hi=a.get('brillo'))
        pie = L.pieza(Q, ell(53, 59.4, 6.6, 2.4), a['pie'])
        if a.get('mano') is not None and not ave:
            L.dentro(Q, pie, ell(57, 59.6, 4, 3), a['mano'])
        L.cara(-9, 20.6 - b * 0.8, 0, antes=antes_cara)
        for x in (8, 39):
            pata = L.pieza(Q, ell(x, 59.4, 6.2, 2.5), a['brazo'], hi=a.get('brillo'))
            if a.get('mano') is not None:
                L.dentro(Q, pata, ell(x - 3 if x < 20 else x - 2, 59.6, 5, 3), a['mano'])
        if L.i in (3, 4, 5):  # el suspiro, que se le escapa y se va
            pinta(L, g.PUFF_L if L.i == 4 else g.PUFF_S, 50 + 3 * (L.i - 3), 37 - 5 * (L.i - 3), g.PUFF_OUT)

    def tirada(L):
        """La cola, tirada por el suelo."""
        Q = L.Q
        if especie == 'gatito':
            ns['tail'](L.cv, Q, [(54, 57), (59, 59), (63.5, 58.6)], stripes=((59, 59, 70),))
        elif especie == 'perro':
            f = union(gota(53, 57, 60, 59, 3.4, 2.8), gota(60, 59, 66, 58.4, 2.8, 1.8))
            m = L.pieza(Q, f, ns['PELO'], shade=ns['PELO_SH'])
            L.dentro(Q, m, ell(66, 58.4, 4.4, 4), ns['CREMA'])
        elif especie == 'zorro':
            f = suave((50, 54), (57, 51.5), (64, 53), (68, 58), (63, 61.6), (54, 61.6), (49, 60))
            m = L.pieza(Q, f, ns['PELO'], shade=ns['PELO_SH'])
            L.dentro(Q, m, pol((61, 48), (72, 48), (72, 64), (60, 64), (62, 60), (60, 57), (62.5, 54)), ns['CREMA'])
        else:
            f = suave((51, 52), (58, 51), (64, 55), (67, 60), (62, 61.8), (54, 61.6), (50, 59))
            m = L.pieza(Q, f, ns['ROSA'])
            ns['arcoiris'](L, Q, m, lambda x, y: (y - 51) / 11)

    def rincon(L):
        """De espaldas a todas, encogida, mirando de reojo. Y baja la cabeza."""
        a, Q = cuerpo_de(), L.Q
        baja = (0, 0, 0.6, 1.8, 1.8, 0.8)[L.i]
        L.p['orejas'], L.meneo = 50, 0
        W = 13.5 * (1 + (L.gordura - 1))
        for k in (-1, 1):
            L.pieza(Q, ell(32 + k * (W - 1), 59, 5.2, 2.6), a['pie'])
        m = L.pieza(Q, sup(32, 49.5 + baja * 0.2, W, 11.8, 2.2), a['pelo'], shade=a['sombra'])
        if especie == 'tortuga':
            ns['placas'](L, Q, m, 32, 47, W, 12)
        L.costillas(m, 27, 49, a['sombra'], n=4)
        if ave:
            for k in (-1, 1):
                L.pieza(Q, gota(32 + k * (W - 1.5), 44, 32 + k * (W - 0.5), 54, 4.0, 2.8), a['brazo'], hi=a.get('brillo'))
        L.perfil(1, 8.4 + baja, 4 + baja * 2.5, antes=antes_perfil)
        rabo(L, 32, 57)

    def rabo(L, x, y):
        """La cola vista por detrás, caída."""
        Q = L.Q
        if especie == 'conejo':
            L.pieza(Q, ell(x, y - 1, 5.0, 4.6), ns['TAIL_COL'], shade=ns['FUR_HI'])
        elif especie == 'gatito':
            ns['tail'](L.cv, Q, [(x, y - 2), (x + 5, y + 2), (x + 13, y + 2.4), (x + 20, y + 1)], stripes=((x + 7, y + 2, 80), (x + 13, y + 2.4, 90)))
        elif especie == 'perro':
            m = L.pieza(Q, union(gota(x, y - 2, x + 7, y + 2, 3.4, 3.0), gota(x + 7, y + 2, x + 18, y + 2.4, 3.0, 1.9)), ns['PELO'], shade=ns['PELO_SH'])
            L.dentro(Q, m, ell(x + 18, y + 2, 5, 5), ns['CREMA'])
        elif especie == 'zorro':
            m = L.pieza(Q, suave((x - 3, y - 6), (x + 6, y - 4), (x + 16, y - 6), (x + 25, y - 1), (x + 20, y + 4.4), (x + 6, y + 4.4), (x - 3, y + 3)),
                        ns['PELO'], shade=ns['PELO_SH'])
            L.dentro(Q, m, pol((x + 16, y - 12), (x + 32, y - 12), (x + 32, y + 8), (x + 15, y + 8), (x + 17, y + 3), (x + 14.5, y), (x + 17, y - 3)), ns['CREMA'])
        elif especie == 'dinosaurio':
            L.pieza(Q, union(gota(x, y - 2, x + 9, y + 1, 5.6, 4.0), gota(x + 9, y + 1, x + 22, y + 2.6, 4.0, 1.3)), ns['PIEL'], shade=ns['PIEL_SH'])
            ns['pinchos'](L, Q, ((x, 57.5, x + 0.5, 54), (x + 7, y + 0.5, x + 8, y - 2.6), (x + 14, y + 2, x + 15, y - 0.6)), ns['PINCHO'], ns['PINCHO_SH'])
        elif especie == 'unicornio':
            f = suave((x - 3, y - 7), (x + 5, y - 6), (x + 12, y - 3), (x + 20, y - 1), (x + 22, y + 4.4), (x + 8, y + 4.4), (x - 3, y + 2))
            m = L.pieza(Q, f, ns['ROSA'])
            ns['arcoiris'](L, Q, m, lambda qx, qy: (qy - y + 7 - (qx - x) * 0.2) / 10)
        elif especie == 'panda':
            L.pieza(Q, ell(x, y - 1, 3.6, 3.3), ns['CREAM'], shade=ns['CREAM_SH'])
        elif especie == 'hamster':
            L.pieza(Q, ell(x, y, 2.4, 2.2), ns['FUR_FAR'])
        elif especie == 'tortuga':
            L.pieza(Q, gota(x, y + 2, x + 4, y + 4, 2.4, 1.0), ns['PIEL'])
        elif especie == 'ninfa':
            m = L.pieza(Q, suave((x - 4, y - 8), (x + 4, y - 8), (x + 6, y + 3), (x, y + 4.4), (x - 6, y + 3)), ns['ALA'], shade=ns['ALA_SH'])
        elif especie == 'pinguino':
            L.pieza(Q, suave((x - 4, y - 4), (x + 4, y - 4), (x + 1, y + 4), (x - 1, y + 4)), ns['PLUMA_FAR'])

    # ------------------------------------------------------------ feliz, a solas
    def con_cara(L, f):
        """Un cuerpo de perfil que nos mira: la cabeza, de frente."""
        perfil = L.perfil

        def de_frente(dx=0, dy=0, rot=0, escala=1.0, antes=None):
            L.cara(dx * 0.8, dy, rot * 0.5, escala, antes_cara)
        L.perfil = de_frente
        f()
        L.perfil = perfil

    def cuadru(L, ciclo, **k):
        a = dict(ns['aspecto']())
        if ns.get('cola_quieta4'):
            a['cola'] = ns['cola_quieta4']
        if especie in ('dinosaurio', 'unicornio'):
            a['antes'] = antes_perfil
        posturas.cuadrupedo(L, ciclo, **{**a, **k})

    def feliz_conejo(L):
        """El brinco de conejo contento: arriba y retorciéndose en el aire."""
        L.p['orejas'] = (10, 30, 48, 40, 10, 0)[L.i]
        L.p['meneo'] = 0
        con_cara(L, lambda: cuadru(L, ((0, 0, .9, (2, 0), (4, 0), (3, 0), (5, 0)), (4, -6, 1.04, (4, 4), (7, 4), (-6, 0), (-3, 0)),
                                       (9, -4, 1.1, (5, 5), (9, 6), (-12, 9), (-7, 11)), (10, 6, 1.1, (6, 5), (9, 5), (-12, 10), (-8, 12)),
                                       (4, 8, .98, (3, 1), (6, 1), (0, 5), (2, 5)), (0, 0, .9, (0, 0), (2, 0), (3, 0), (5, 0))),
                                   ry=9.8, r=3.6, cabeza=(9, 4)))
        if L.i in (2, 3):
            posturas.polvo(L, (14, 60), (40, 60.5))
            chispa(L, 61, 8)

    def feliz_gatito(L):
        """Se estira cuan largo es y ronronea, amasando el suelo."""
        a, Q, s = cuerpo_de(), L.Q, onda(L)
        ns['tail'](L.cv, Q, [(57, 53), (62, 47), (60.5, 40), (64 + s, 34)], stripes=((60.5, 48, 60), (61, 41, 90)))
        m = L.pieza(Q, sup(41, 52, 21, 9.0 * L.gordura, 2.2), a['pelo'], shade=a['sombra'])
        ns['lomo_rayado'](L, m, 47, 52, 20, 9)
        L.costillas(m, 40, 51, a['sombra'])
        L.pieza(Q, ell(54, 54, 7.6, 6.6), a['pelo'], hi=a['brillo'])
        L.pieza(Q, ell(58, 59.2, 6.4, 2.5), a['pelo'], hi=a['brillo'])
        L.meneo = 0
        L.cara(-6, 13.5 + 0.5 * s, -8 + 2 * s, antes=antes_cara)
        for x, k in ((9, 1), (21, -1)):
            L.pieza(Q, gota(x + 9, 57, x - 2 - 1.5 * k * s, 58.6 - max(0, 2.4 * k * s), 3.4, 3.4), a['pelo'], hi=a['brillo'])
        for k, x in enumerate((52, 57)):  # el ronroneo
            for dy in range(-3 - k, 4 + k):
                px, py = g.fwd(L.Mg, (x - (abs(dy) > 2 + k) * 1.2, 27 + dy * 1.1))
                L.cv[int(py), int(px)] = g.HEART

    def feliz_hamster(L):
        """Los carrillos, a reventar de pipas."""
        lleno = (0.3, 0.6, 0.85, 1, 1, 0.7)[L.i]
        s = onda(L, 3, 1.5)
        L.meneo = 0
        sentada(L, (0, 4.5 + 0.5 * s, 3 * s), (((26, 49), False), ((38, 49), False)), ancho=14)
        for k in (-1, 1):
            f = ell(32 + k * (13 + 4.6 * lleno), 32.6, 7 + 3 * lleno, 6 + 2.2 * lleno)
            m = L.pieza(L.Qh, f, ns['CREAM'], shade=ns['CREAM_SH'])
            L.dentro(L.Qh, m, ell(32 + k * (15 + 5 * lleno), 32, 2.8, 1.8), g.BLUSH)
        ax, ay = g.fwd(L.Mh, (32, 30.8))
        g.glyph(L.cv, g.MOUTHS['w'], ax, ay, valign='t')
        for k in (-1, 1):
            L.pieza(L.Q, gota(32 + k * 9, 50, 32 + k * 4.4, 47, 3.0, 2.8), ns['FUR'], hi=ns['FUR_HI'])
        ns['draw_seed'](L.cv, L.Q, 32, 45.5)

    def feliz_ninfa(L):
        """Alas en corazón, cresta arriba y a silbar."""
        s = onda(L)
        Q = L.Q
        L.meneo = -18
        qx, qy = Q
        for esp in (False, True):
            ns['pluma'](L, ((64 - qx) if esp else qx, qy), (20.5, 44), 78 + 14 * s, 19, ns['ALA'], ns['ALA_SH'], ns['ALA_HI'], ns['CREMA'])
        L.de_pie(4 * s, 1, 1)
        ns['detras'](L), ns['piernas'](L), ns['cuerpo'](L)
        L.cara(2.4 * s, -0.5, 9 * s)
        nota(L, 7, 12 - 2 * s)
        nota(L, 58, 17 + 2 * s)

    def feliz_panda(L):
        """Se echa a rodar, hace el pino y se queda sentado tan contento."""
        if not L.p['vuelta']:
            b = 1 if L.i else 0
            sentada(L, (0, 4, 0), (((11, 40 - 7 * b), False), ((53, 40 - 7 * b), False)), plantas=1)
            return
        a, Q, s = cuerpo_de(), L.Q, 1 if L.i % 2 else -1
        for k in (-1, 1):
            L.pieza(Q, gota(32 + k * 10, 41, 32 + k * 24, 12, 4.6, 4.4), a['brazo'], hi=ns['DARK_HI'])
        W = 13 * (1 + (L.gordura - 1))
        L.pieza(Q, sup(32, 47, W, 11, 2.2), a['pelo'], shade=a['sombra'])
        for k in (-1, 1):
            x, y = 32 + k * (W - 1 + 2 * s * k), 60 - 2.4 * k * s
            L.pieza(Q, gota(32 + k * 7, 53, x, y, 5.0, 4.8), a['pie'], hi=ns['DARK_HI'])
        L.cara(0, 3, 0)

    def feliz_perro(L):
        """Persiguiéndose la cola, que nunca se deja. Da la vuelta entera."""
        if L.i == 2:
            ns['correr_frente'](L)
            return
        if L.i == 5:
            ns['correr_espalda'](L)
            return
        Q, s = L.Q, onda(L, 3, 1.5)
        a = ns['aspecto']()
        copia, perfil = L.cv, L.perfil
        L.cv = copia * 0
        L.perfil = lambda *x, **k: None
        ciclo = (((1.5, 0, .92, (5, 1), (8, 3), (-2, 0), (1, 3)), (0, 0, .92, (1, 0), (4, 0), (3, 3), (6, 0)))[L.i % 2],) * 6

        def cola(L, x, y):
            f = union(gota(x + 3, y + 1, x - 4, y - 7, 3.6, 3.2), gota(x - 4, y - 7, x + 4, y - 16 + s, 3.2, 2.2))
            m = L.pieza(L.Q, f, a['pelo'], shade=a['sombra'])
            L.dentro(L.Q, m, ell(x + 5, y - 17 + s, 6, 5), ns['CREMA'])
        posturas.cuadrupedo(L, ciclo, **{**a, 'cola': cola, 'cx': 30, 'rx': 16})
        copia[:] = L.cv[:, ::-1]
        L.cv, L.perfil = copia, perfil
        L.meneo = 34
        L.perfil(-11 + s, 7, 12)
        for x, y in ((6, 58), (10, 61), (56, 61), (61, 58)):
            pinta(L, ["SS"], x, y)

    def feliz_pinguino(L):
        """El pico al cielo, las aletas abiertas y a trompetear."""
        s = onda(L)
        L.meneo = 10 * s
        L.de_pie(7 * s, 1, 1.03)
        L.p['ll'], L.p['rl'] = (0, -2.6 * max(0, s)), (0, -2.6 * max(0, -s))
        ns['piernas'](L), ns['cuerpo'](L)
        for k, h in ((0, (21, 42)), (1, (43, 42))):
            ns['brazo'](L, h, (6 + s, 33 - 3 * s) if k == 0 else (58 + s, 33 + 3 * s), k)
        L.cara(4 * s, -1, 13 * s, antes=ns['detras'])
        nota(L, 6, 14 + 2 * s)
        nota(L, 59, 12 - 2 * s)

    def feliz_rana(L):
        """Hincha la garganta, canta y sale dando saltos."""
        b = (0.2, 1, 0.55, 1, 0.4, 0)[L.i]
        sentada(L, (0, 4.2 - b, 0), (((21, 57), True), ((43, 57), True)), ancho=14)
        L.pieza(L.Q, ell(32, 41.5 + 2.5 * b, 7 + 5.5 * b, 4 + 5.0 * b), ns['CREAM'], shade=ns['CREAM_SH'])
        L.dentro(L.Q, ell(32, 41.5 + 2.5 * b, 7 + 5.5 * b, 4 + 5.0 * b)(*L.Q), ell(27, 38.5 + b, 2.4, 1.7), g.WHITE)
        if b > 0.3:
            nota(L, 5, 17 - L.i)
            nota(L, 59, 12 + L.i)

    def feliz_dinosaurio(L):
        """Baile a pisotones: tiembla el suelo."""
        s = 1 if L.i % 6 < 3 else -1
        arriba = (1, 1, 0)[L.i % 3]
        L.meneo = 14 * s
        L.de_pie(-6 * s, 1, 1)
        L.p['ll'], L.p['rl'] = (-2, -8 * arriba * (s > 0)), (2, -8 * arriba * (s < 0))
        L.Qc = L.Qg
        L.colocar(-3 * s, 0, -9 * s, 1)
        ns['detras'](L), ns['piernas'](L), ns['cuerpo'](L)
        ns['brazo'](L, (21.5, 42), (9, 32 + 3 * s), 0)
        ns['brazo'](L, (42.5, 42), (55, 32 - 3 * s), 1)
        L.cara(-3 * s, 0, -9 * s)
        x = 44 if s > 0 else 20
        posturas.polvo(L, (x - 10, 61), (x + 12, 61))

    def feliz_tortuga(L):
        """¡Cucú! Se mete en la concha y sale de golpe."""
        fuera = (0, 0, 1, 1, 1, 0.5)[L.i]
        if not fuera:
            ns['dormir'](L)
            return
        Q = L.Q
        for k in (-1, 1):
            L.pieza(Q, ell(32 + k * 20, 58.8, 6, 2.9), ns['PIEL'], hi=ns['PIEL_HI'])
        casa = L.pieza(Q, sup(32, 49, 25, 12.6, 2.3), ns['CAPARAZON'], shade=ns['CAPARAZON_SH'], hi=ns['CAPARAZON_HI'])
        ns['placas'](L, Q, casa, 32, 47, 25, 12)
        L.pieza(Q, c_corte(sup(32, 49.5, 26.5, 11.6, 2.6), lambda x, y: y > 56), ns['PETO'], shade=ns['PETO_SH'], sh=(0, 1.6))
        for k in (-1, 1):
            L.pieza(Q, gota(32 + k * 17, 46, 32 + k * 27, 34, 4.0, 3.6), ns['PIEL'], hi=ns['PIEL_HI'])
        L.pieza(Q, gota(32, 52, 32, 34, 7.0, 6.4), ns['PIEL_SH'])
        L.cara(0, 2, 4 * onda(L))
        chispa(L, 6, 18, 1)
        chispa(L, 58, 14, 0)

    def feliz_unicornio(L):
        """Se encabrita y le sale un arcoíris del cuerno."""
        g2 = L.Mg
        r = np.hypot(g.X - 30, (g.Y - 44) * 1.05)
        hasta = (0, 26, 46, 62, 62, 62)[L.i]  # se va abriendo de izquierda a derecha
        aire = (g.Y < 40) & (g.X > 2) & (g.X < hasta) & (L.i > 0)
        for i, n in enumerate(('CORAL', 'AMARILLO', 'CELESTE', 'MORADO')):
            L.cv[aire & (r >= 38.4 - 2.2 * i) & (r < 40.6 - 2.2 * i)] = ns[n]
        alza = (16, 30, 38, 38, 28, 14)[L.i]
        L.Mg = g2 @ g.T(5, 3) @ g.R(-alza, (18, 58)) @ g.S(0.94, 0.94, (18, 61))
        L.Q = L.Qb = g.coords(L.Mg)
        cuadru(L, ((0, 0, 1, (8, 10), (12, 5), (1, 0), (5, 0)),) * 6, cx=24, cy=46, ry=8.8, r=3.1, cabeza=(9 - alza * 0.12, 4 - alza * 0.2), gacha=-alza * 0.35)
        L.Mg = g2
        chispa(L, 6, 34, 1)
        chispa(L, 60, 48)

    def feliz_zorro(L):
        """El salto del ratonero: se agacha, vuela y cae de cabeza en la hierba."""
        g2, i = L.Mg, L.i
        sube, giro, gacha, cab = ((0, 0, 10, (12, 9)), (5, -26, -16, (9, 3)), (9, 8, 14, (11, 8)), (6, 34, 30, (11, 11)),
                                  (1, 36, 32, (10, 12)), (0, 0, 0, (12, 7)))[i]
        L.Mg = g2 @ g.T(-2 if giro else 0, -sube) @ g.R(giro, (32, 44))
        L.Q = L.Qb = g.coords(L.Mg)
        L.p['rot'] = 0
        patas = ((2, 0), (5, 0), (3, 0), (6, 0)) if i in (0, 5) else ((6, 1), (9, 3), (-11, 7), (-7, 9)) if i != 4 else ((3, 0), (6, 1), (-8, 9), (-3, 6))
        cuadru(L, ((0, 0, 0.94 if i in (0, 5) else 1.04, *patas),) * 6, cx=24, cy=48.5 if i == 0 else 47, ry=8, r=3.1, cabeza=cab, gacha=gacha)
        L.Mg = g2
        for x in (46, 51, 56, 61):
            L.pieza(g.coords(g2), pol((x - 1.6, 62), (x + (x % 3) - 1.5 + (i % 2), 53), (x + 1.8, 62)), g.LEAF, outline=False)
        if i in (1, 4):
            posturas.polvo(L, (12, 60))

    # ------------------------------------------------------------ feliz, con otra
    def sienta(L, cabeza, gacha=0, **k):
        a = dict(ns['aspecto']())
        if ns.get('cola_quieta'):
            a['cola'] = ns['cola_quieta']
        if especie in ('dinosaurio', 'unicornio'):
            a['antes'] = antes_perfil
        perfil = L.perfil
        L.perfil = lambda dx, dy, rot=0, escala=1.0, antes=None: perfil(cabeza[0], cabeza[1], gacha, escala, antes)
        posturas.sentado(L, **{**a, **k})
        L.perfil = perfil

    def juntas_conejo(L):  # naricitas
        L.p['orejas'] = 30
        sienta(L, (11 + onda(L), 7), 8)
        corazon(L, 60, 12)

    def juntas_dinosaurio(L):  # frente con frente
        sienta(L, (10 + 1.4 * onda(L), 8), 15)
        corazon(L, 60, 12)

    def juntas_gatito(L):  # se le frota, con la cola alta
        cuadru(L, posturas.OLFATEO, encima=ns['lomo_rayado'], cx=21, cy=47, rx=15.5, ry=8.8, r=3.2, cabeza=(13 + onda(L), 6), gacha=10, giro=0)
        corazon(L, 60, 12)

    def juntas_hamster(L):  # le ofrece una pipa
        sienta(L, (3, 3), 0, rx=13.5, r=2.8)
        m = L.pieza(L.Q, gota(37, 48, 53 + onda(L), 45, 3.2, 2.9), ns['FUR'], hi=ns['FUR_HI'])
        ns['draw_seed'](L.cv, L.Q, 56.5 + onda(L), 42)

    def juntas_ninfa(L):  # le atusa las plumas
        L.meneo = 30
        ns['de_lado'](L, 13, 0.04, (9, 4 + onda(L)), 11 + 2.5 * onda(L), (25, 49))
        corazon(L, 60, 10)

    def juntas_panda(L):  # abrazo de oso
        a = ns['aspecto']()
        L.pieza(L.Q, gota(33, 44, 52, 40, 4.0, 3.6), ns['DARK_FAR'])
        sienta(L, (8, 3 + 0.6 * onda(L)), 7, rx=12.5, r=4.2)
        L.pieza(L.Q, gota(31, 47, 55, 44 + onda(L), 4.6, 4.0), ns['DARK'], hi=ns['DARK_HI'])
        corazon(L, 60, 12)

    def juntas_perro(L):  # la reverencia: ¿jugamos?
        def cola(L, x, y):
            ns['rabo'](L, x + 1, y, 26 * onda(L, 3, 1.5))
        a = {**ns['aspecto'](), 'cola': cola}
        L.meneo = 20
        posturas.cuadrupedo(L, ((0, 26, 1.12, (11, 0), (13, 0), (-1, 0), (1, 0)),) * 6, **{**a, 'cx': 21, 'cy': 45, 'rx': 15.5, 'ry': 8.8, 'giro': 0.0, 'cabeza': (12, 16)}, gacha=-14)

    def juntas_pinguino(L):  # le regala una piedrecita
        ns['de_lado'](L, 9, 0.03, (6, 3 + onda(L)), 10, (24, 47))
        m = L.pieza(L.Q, ell(62, 34 + onda(L), 2.8, 2.4), g.C(150, 158, 176), hi=g.C(204, 212, 224))
        corazon(L, 60, 12)

    def juntas_rana(L):  # a la pídola
        cuadru(L, ((0, -4, .86, (1, 0), (3, 0), (5, 0), (7, 0)), (6, -18, 1.06, (5, 6), (7, 6), (-8, 0), (-6, 0)),
                   (13, -8, 1.12, (8, 4), (10, 4), (-13, 2), (-11, 4)), (12, 4, 1.1, (9, 4), (11, 4), (-12, 4), (-10, 5)),
                   (5, 14, .98, (7, 1), (9, 1), (-3, 5), (-1, 5)), (0, 2, .86, (2, 0), (4, 0), (4, 0), (6, 0))),
               rx=15.5, ry=9, r=3.2, cabeza=(10, 6), cx=25)
        if L.i in (1, 5):
            posturas.polvo(L, (8, 60))

    def juntas_tortuga(L):  # estira el cuello y le da un beso
        x = 15 + 2 * onda(L)
        cuadru(L, posturas.OLFATEO, encima=ns['concha_lado'], cx=20, cy=46, rx=16.5, ry=12, r=3.6, muslo=False, cabeza=(x, 5), gacha=4, giro=0)
        corazon(L, 60, 8)

    def juntas_unicornio(L):  # la toca con el cuerno
        sienta(L, (8, 7), 14)
        for x, y, b in ((61, 18, 1), (55, 8, 0), (62, 6, 0)):
            chispa(L, x, y, b)

    def juntas_zorro(L):  # panza arriba, a manotazos
        panza(L, patea=2 * onda(L), mano=3 * onda(L, 2))

    for f in (mimo_cabeza, mimo_barriga, mimo_pies, espera, suspiro, rincon):
        ns[f.__name__] = f
    aqui = locals()
    ns['feliz'] = aqui[f'feliz_{especie}']
    ns['juntas'] = aqui[f'juntas_{especie}']


def c_corte(a, b):
    return lambda x, y: a(x, y) & b(x, y)



# ---------------------------------------------------------------- las hojas
POSES = ('feliz', 'juntas', 'mimo_cabeza', 'mimo_barriga', 'mimo_pies', 'triste_cabeza', 'triste_barriga', 'triste_pies',
         'espera', 'suspiro', 'rincon', 'baile')
# Hacia dónde miran: las demás, de frente. Lo lee el que coloca los accesorios.
DE_LADO = {('unicornio', 'feliz'), ('zorro', 'feliz')}


def vista_de(especie, pose):
    if (especie, pose) in DE_LADO or pose == 'rincon' or pose == 'juntas' and especie != 'zorro':
        return 'der'
    return 'frente'


def del_reves(p):
    """El mismo paso, hacia el otro lado."""
    q = {**p, **{k: -p[k] for k in ('ox', 'rot', 'hrot', 'hdx') if k in p}}
    for a, b in (('lh', 'rh'), ('rh', 'lh')):
        if b in p:
            q[a] = (64 - p[b][0], p[b][1])
    for a, b in (('ll', 'rl'), ('rl', 'll')):
        q[a] = (-p[b][0], p[b][1]) if b in p else (0, 0)
    if 'fx' in p:
        q['fx'] = [(f[0], 64 - f[1], *f[2:]) for f in p['fx']]
    return q


ABAJO_L, ABAJO_R = (17.5, 50), (46.5, 50)
# Medio compás de cada baile: el otro medio es lo mismo hacia el otro lado.
PASOS = {
    # Botes de lado a lado, con las manos arriba en lo alto.
    'conejo': [dict(ox=-4, sx=1.06, sy=0.9, rot=-5, lh=(14, 49), rh=(47, 46)),
               dict(ox=-2, oy=-6, sx=0.96, sy=1.05, rot=4, hrot=4, lh=(10, 32), rh=(54, 32), ll=(-1, -2), rl=(2, -2)),
               dict(ox=2, oy=-4, rot=6, hrot=5, lh=(11, 38), rh=(54, 34), ll=(-2, -1), rl=(1, -1))],
    # La discoteca: un dedo al cielo y la otra mano a la cadera.
    'dinosaurio': [dict(front=True, rot=6, hrot=3, lh=(20, 48), rh=(58, 25), rl=(1, 0), ll=(0, -3), fx=[('sparkle', 59, 12, 1)]),
                   dict(front=True, rot=8, hrot=4, oy=-1, lh=(19, 47), rh=(59, 22), ll=(0, -4)),
                   dict(front=True, rot=2, sx=1.03, sy=0.96, lh=(24, 45), rh=(41, 40))],
    # Salsa: la cadera para un lado, las manos para el otro.
    'gatito': [dict(ox=2, oy=-1, rot=-7, hrot=9, lh=(9, 38), rh=(39, 40), rl=(1, -2)),
               dict(ox=3, rot=-9, hrot=12, oy=-1, lh=(8, 34), rh=(38, 37), rl=(2, -4)),
               dict(ox=1, rot=-3, hrot=4, sy=0.96, sx=1.03, lh=(14, 43), rh=(46, 43))],
    # Puñitos: uno arriba y otro abajo, a toda prisa.
    'hamster': [dict(front=True, sx=1.06, sy=0.92, lh=(17, 36), rh=(44, 49), hrot=-6, ll=(0, -2)),
                dict(front=True, oy=-3, lh=(20, 48), rh=(47, 35), hrot=4, rl=(0, -3)),
                dict(front=True, sx=1.05, sy=0.93, lh=(16, 34), rh=(44, 48), hrot=-7, ll=(0, -3))],
    # A cabezazos, que es como llevan el ritmo, y con las alas a medio abrir.
    'ninfa': [dict(hdy=3.5, hrot=-4, sy=0.95, sx=1.03, lh=(9, 42), rh=(55, 42)),
              dict(hdy=-1.5, hrot=7, rot=4, oy=-1, lh=(7, 34), rh=(57, 34), ll=(0, -3)),
              dict(hdy=1, hrot=3, rot=3, lh=(9, 39), rh=(55, 39), ll=(0, -1))],
    # Se mece entero, con los brazos en alto.
    'panda': [dict(ox=-3, oy=-1, rot=6, hrot=3, lh=(12, 27), rh=(54, 30), ll=(0, -3)),
              dict(ox=-5, oy=-1, rot=9, hrot=5, lh=(14, 24), rh=(56, 31), ll=(1, -5)),
              dict(ox=-1, oy=-1, rot=3, sx=1.05, sy=0.94, lh=(11, 31), rh=(53, 31))],
    # A la pata coja, cambiando de pata y con la lengua fuera.
    'perro': [dict(oy=-1, rot=5, lh=(12, 45), rh=(53, 34), ll=(-2, -5)),
              dict(oy=-6, rot=7, hrot=5, lh=(11, 40), rh=(54, 29), ll=(-3, -6), rl=(0, 1)),
              dict(sx=1.06, sy=0.91, rot=2, lh=(14, 48), rh=(50, 48))],
    # Tieso y de lado a lado, con las aletas abiertas.
    'pinguino': [dict(rot=8, hrot=-3, lh=(8, 44), rh=(56, 40), ll=(-1, -4)),
                 dict(rot=13, hrot=-4, ox=2, lh=(7, 40), rh=(57, 43), ll=(-2, -6)),
                 dict(rot=5, lh=(9, 47), rh=(55, 47), ll=(0, -2))],
    # Se agacha y salta abierta de patas.
    'rana': [dict(sx=1.1, sy=0.84, lh=(12, 53), rh=(52, 53), rot=-3),
             dict(oy=-7, sx=0.96, sy=1.05, rot=4, lh=(9, 30), rh=(55, 30), ll=(-4, -2), rl=(4, -2)),
             dict(oy=-3, rot=6, hrot=4, lh=(9, 36), rh=(56, 30), ll=(-3, -1), rl=(3, -1))],
    # El robot, a su ritmo: un brazo a cada esquina.
    'tortuga': [dict(hdy=1.5, rot=3, lh=(10, 34), rh=(54, 51)),
                dict(hdy=-1.5, rot=5, hrot=6, lh=(9, 31), rh=(55, 53), rl=(0, -3)),
                dict(hdy=1, rot=2, hrot=3, lh=(11, 42), rh=(53, 42), rl=(0, -1))],
    # De puntillas, como en el ballet.
    'unicornio': [dict(oy=-1, sy=1.03, sx=0.98, rot=-4, hrot=5, lh=(21, 27), rh=(53, 40), rl=(4, -4), fx=[('sparkle', 7, 14, 0)]),
                  dict(oy=-3, sy=1.05, sx=0.97, rot=-6, hrot=8, lh=(23, 25), rh=(56, 36), rl=(6, -6), fx=[('sparkle', 6, 11, 1)]),
                  dict(sy=0.97, rot=-1, lh=(16, 36), rh=(48, 36), rl=(1, -1))],
    # Se desliza de lado cruzando una pata, con la mano en el pecho.
    'zorro': [dict(ox=-3, rot=6, hrot=-6, lh=(28, 45), rh=(55, 40), ll=(5, -1)),
              dict(ox=0, rot=9, hrot=-9, oy=-1, lh=(29, 44), rh=(57, 35), ll=(8, -3)),
              dict(ox=3, rot=3, hrot=-2, sx=1.03, sy=0.96, lh=(24, 47), rh=(52, 45), ll=(2, 0))],
}


def hojas(especie):
    """Los seis fotogramas de cada pose, para `ANIMS`."""
    def tira(postura, eyes, mouth, **k):
        eyes = [eyes] * 6 if isinstance(eyes, str) else eyes
        mouth = [mouth] * 6 if isinstance(mouth, str) else mouth
        return [dict(postura=postura, i=i, eyes=eyes[i], mouth=mouth[i], **k) for i in range(6)]
    alegre, pena = dict(blush='big', viva=True), dict(blush=None, brows='sad')
    feliz = {
        'conejo': tira('feliz', ['open', 'happy', 'happy', 'happy', 'happy', 'open'], ['w', 'smile', 'smile', 'smile', 'smile', 'w'], **alegre),
        'gatito': tira('feliz', 'happy', 'w', **alegre),
        'hamster': tira('feliz', ['open', 'happy', 'happy', 'happy', 'happy', 'open'], 'w', **alegre),
        'panda': [dict(p, vuelta=v, oy=oy) for p, v, oy in zip(tira('feliz', 'happy', 'shout', **alegre), (0, 92, 180, 180, 268, 0),
                                                              (0, -8, -16, -16, -8, 0))],
        'perro': [dict(p, flip=i in (3, 4)) for i, p in enumerate(tira('feliz', 'happy', 'pant', **alegre))],
        'rana': tira('feliz', 'happy', 'w', **alegre),
        'tortuga': tira('feliz', ['sleep', 'sleep', 'happy', 'happy', 'happy', 'open'], ['w', 'w', 'shout', 'shout', 'shout', 'w'], **alegre),
        'unicornio': tira('feliz', 'happy', ['w', 'pant', 'pant', 'pant', 'pant', 'w'], **alegre),
        'zorro': tira('feliz', ['open', 'open', 'open', 'happy', 'happy', 'happy'], ['w', 'w', 'w', 'w', 'w', 'pant'], **alegre),
    }.get(especie) or tira('feliz', 'happy', 'shout', **alegre)
    parpadea = ['open', 'open', 'open', 'open', 'blink', 'open']
    ojos, boca = {'perro': (parpadea, 'pant'), 'rana': ('happy', 'pant'), 'hamster': (parpadea, 'w'), 'pinguino': (parpadea, 'w'),
                  'ninfa': ('sleep', 'w'), 'zorro': ('happy', 'shout')}.get(especie, ('happy', 'w'))
    apagada = dict(apagada=True, **pena)
    medio = [{'ox': 0, 'oy': 0, 'rot': 0, 'hrot': 0, 'lh': ABAJO_L, 'rh': ABAJO_R, **p} for p in PASOS[especie]]
    cante = {'perro': 'pant', 'gatito': 'w', 'conejo': 'w', 'tortuga': 'w'}.get(especie, 'smile')
    # Al cambiar de lado abre los ojos, para no pisar a la otra.
    baile = [{**p, 'eyes': 'open' if i % 3 == 2 else 'happy', 'mouth': cante, 'blush': 'big'}
             for i, p in enumerate(medio + [del_reves(p) for p in medio])]
    return {
        'feliz': feliz,
        'baile': baile,
        'juntas': tira('juntas', ojos, boca, flip=especie == 'zorro', **alegre),
        'mimo_cabeza': tira('mimo_cabeza', 'happy', 'smile', **alegre),
        'mimo_barriga': tira('mimo_barriga', ['happy', 'happy', 'happy', 'happy', 'squeeze', 'happy'], 'shout', **alegre),
        'mimo_pies': tira('mimo_pies', 'squeeze', 'shout', **alegre),
        'triste_cabeza': tira('mimo_cabeza', ['pena', 'sleep', 'sleep', 'sleep', 'sleep', 'pena'], 'w', **apagada),
        'triste_barriga': tira('mimo_barriga', ['pena', 'pena', 'pena', 'sleep', 'sleep', 'pena'], 'w', **apagada),
        'triste_pies': tira('mimo_pies', ['pena', 'pena', 'pena', 'pena', 'sleep', 'pena'], ['w', 'smile', 'smile', 'smile', 'smile', 'w'], **apagada),
        'espera': tira('espera', ['shiny', 'shiny', 'shiny', 'shiny', 'shiny', 'blink'], 'meh', **pena),
        'suspiro': tira('suspiro', ['pena', 'pena', 'sleep', 'sleep', 'pena', 'pena'], ['meh', 'meh', 'meh', 'o_small', 'o_small', 'meh'], **pena),
        'rincon': tira('rincon', ['pena', 'pena', 'pena', 'sleep', 'sleep', 'pena'], 'meh', palida=True, **pena),
    }


# ---------------------------------------------------------------- los ficheros
def _dibujar(par):
    """Los cuatro pesos de una especie en una edad (None, la adulta). Guarda las
    hojas y devuelve dónde queda la cabeza en cada fotograma."""
    import edades
    import envidia
    especie, edad = par
    mod, g = edades.cargar(especie)
    montar(g, vars(mod), especie)
    if edad:
        edades.poner_edad(especie, mod, g, edad)
    efectos = {'panda': ['draw_bamboo'], 'gatito': ['draw_fish'], 'conejo': ['draw_carrot'], 'hamster': ['draw_seed'],
               'rana': ['draw_fly', 'cama']}.get(especie, ['comida', 'cama'])
    g.preparar_zonas(mod, mod.ZONAS_COLOR, [n for n in efectos if n in vars(mod)])
    g._ZONA['poner'](g._ZONA['centinelas'])
    poses, donde, avisos = hojas(especie), {}, []
    for nombre in edades.VARIANTES:
        v = edades.variante(g, nombre)
        if edad:
            e = edades.EDADES[edad]
            g.BODY_KX *= e['kx']
            g.BODY_KY *= e['ky']
            g.CHAR_SCALE *= e['escala']
        else:
            for ref in ('idle', 'sit', 'run_up'):
                g.render_pose(edades.pose_de(g, v, ref, g.ANIMS[ref][0]))
                donde[nombre, ref] = [g.CABEZA]
        nuevas = {}
        for pose in POSES:
            tira = []
            for i, p in enumerate(poses[pose]):
                cv = g.render_pose(edades.pose_de(g, v, pose, p))
                ys, xs = np.nonzero(cv[..., 3])
                if min(ys.min(), xs.min()) < 1 or max(ys.max(), xs.max()) > 62:
                    avisos.append(f'{especie}/{edad}/{nombre}/{pose}[{i}] toca el borde')
                donde.setdefault((nombre, pose), []).append(g.CABEZA)
                tira.append(cv)
            hoja = np.concatenate(tira, axis=1).repeat(g.UP, axis=0).repeat(g.UP, axis=1)
            corridos = g.cerrar_zonas(hoja, f'{especie}/{edad}/{nombre}/{pose}')
            if corridos:
                avisos.append(f'{especie}/{edad}/{nombre}/{pose} corridos {corridos}')
            nuevas[pose] = hoja
        if edad:
            # Las demás poses, tal cual están: sólo se rehace la paleta común.
            ruta = os.path.join(edades.SALIDA, f'{especie}_{edad}_{nombre}.png')
            cab, viejas = envidia.abrir_paquete(ruta)
            todas = {n: envidia.rgba_de(cab, d) for n, d in viejas.items() if n not in POSES}
            edades.guardar_paquete(g, {**todas, **nuevas}, ruta)
        else:
            for pose, hoja in nuevas.items():
                g.guardar_indexado(hoja, os.path.join(AQUI, especie, '' if nombre == 'normal' else nombre, f'{pose}.png'))
    return par, donde, avisos


def _anclar(especie, medidas, suyas, nombre):
    """La cabeza, los ojos y el cuello de cada pose, en la adulta: donde en una
    que ya está medida, movidos con la cabeza."""
    fuera = {}
    for pose in POSES:
        vista = vista_de(especie, pose)
        f = []
        for i, M in enumerate(suyas[nombre, pose]):
            ref = 'sit' if vista == 'der' else 'idle'
            ciega = False
            if (especie, pose) == ('perro', 'feliz') and i != 2:  # da la vuelta: sólo se le ve la cara a mitad
                ref, ciega = ('run_up' if i == 5 else 'sit'), True
            M = np.array(M, float)
            if np.linalg.det(M[:2, :2]) < 0:  # espejada: la cara es la misma del revés
                M = M @ np.array([[-1, 0, 64], [0, 1, 0], [0, 0, 1.0]])
                assert ref == 'idle' or ciega
            R0 = np.array(suyas[nombre, ref][0], float)
            torcida = abs(np.degrees(np.arctan2(M[1, 0], M[0, 0])))
            encoge = np.hypot(M[0, 0], M[1, 0]) / np.hypot(R0[0, 0], R0[1, 0])
            if torcida > 15 or encoge < 0.85:  # del revés, o metida en el caparazón
                f.append(None)
                continue
            m = medidas['poses'][ref]['f'][0]
            a = M @ np.linalg.inv(R0)

            def lleva(x, y):
                q = a @ np.array([x / 2, y / 2, 1.0])
                return [round(float(q[0]) * 4) / 2, round(float(q[1]) * 4) / 2]
            ojos = [None, None] if ciega or m[2] is None else lleva(m[2], m[3])
            f.append([*lleva(m[0], m[1]), *ojos, *lleva(m[4], m[5])])
        # Que no se le ponga y se le quite el gorro a mitad de una voltereta.
        f = [None if 0 < i < 5 and f[i - 1] is None and f[i + 1] is None else x for i, x in enumerate(f)]
        fuera[pose] = {'vista': vista, 'f': f}
    return fuera


def _json_de(ruta, marca):
    texto = open(ruta, encoding='utf-8').read()
    corte = texto.index(marca) + len(marca)
    return texto[:corte], json.loads(texto[corte:].strip().rstrip(';'))


def main():
    from multiprocessing import Pool
    import edades
    pares = [(e, d) for e in ESPECIES for d in (None, *edades.EDADES)]
    with Pool(min(12, os.cpu_count() or 1)) as pool:
        hecho = {}
        for par, donde, avisos in pool.imap_unordered(_dibujar, pares):
            hecho[par] = donde
            for a in avisos:
                print('aviso:', a)
    comp = os.path.join(edades.RAIZ, 'src', 'components')
    ruta_a, ruta_e = os.path.join(comp, 'anclajesMascota.ts'), os.path.join(comp, 'anclajesEdades.ts')
    cab_a, medidas = _json_de(ruta_a, 'MedidasVariante>> = ')
    cab_e, porEdad = _json_de(ruta_e, 'AnclajesEdad>>> = ')
    for e in ESPECIES:
        for v in edades.VARIANTES:
            suyas = _anclar(e, medidas[e][v], hecho[e, None], v)
            medidas[e][v]['poses'].update(suyas)
            for d in edades.EDADES:
                for pose in POSES:
                    codigo = ''
                    for i, f in enumerate(suyas[pose]['f']):
                        if f is None:
                            codigo += '----'
                            continue
                        a = np.array(hecho[e, d][v, pose][i]) @ np.linalg.inv(np.array(hecho[e, None][v, pose][i]))
                        x, y, _ = a @ np.array([f[4] / 2, f[5] / 2, 1.0])
                        codigo += ''.join(f'{min(255, max(0, round(n * 4))):02x}' for n in (x, y))
                    porEdad[e][d][v]['cuellos'][pose] = codigo
    for ruta, cab, datos in ((ruta_a, cab_a, medidas), (ruta_e, cab_e, porEdad)):
        with open(ruta, 'w', encoding='utf-8', newline='\n') as f:
            f.write(cab + json.dumps(datos, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    main()
