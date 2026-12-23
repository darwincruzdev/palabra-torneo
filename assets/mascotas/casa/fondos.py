"""Las habitaciones: 320x156 en la rejilla de las mascotas, con el suelo en y=96.

En un móvil se ve sólo el centro (unos 157 de ancho); en la tienda y en el
escritorio asoma el resto, así que lo importante va en medio y a los lados se
repite. Van sin contorno y con poco contraste: quien manda es la mascota.
"""
import numpy as np
from lienzo import Lienzo, corre, mezcla

W, H, SUELO = 320, 156, 96
CX = W // 2


def tablas(l, colores, junta, luz, alto0=6, largo=46, semilla=1):
    """Suelo de tablas: más altas cuanto más cerca."""
    r = np.random.RandomState(semilla)
    y, alto, n = SUELO, alto0, 0
    while y < H:
        x = -int(r.randint(0, largo))
        while x < W:
            ancho = largo + int(r.randint(-8, 9)) + n * 4
            c = colores[r.randint(len(colores))]
            l.rect(x, y, x + ancho, y + alto, c)
            l.rect(x, y, x + ancho, y + 1, luz)
            for _ in range(2):
                vx, vy = x + int(r.randint(3, max(4, ancho - 12))), y + int(r.randint(2, max(3, alto - 1)))
                l.rect(vx, vy, vx + int(r.randint(4, 11)), vy + 1, junta)
            l.rect(x + ancho - 1, y, x + ancho, y + alto, junta)
            x += ancho
        l.rect(0, y + alto - 1, W, y + alto, junta)
        y += alto
        alto += 2
        n += 1


def losas(l, a, b, junta, luz, n=9, fuga=30):
    """Suelo de baldosas en perspectiva, en damero."""
    filas = [SUELO, 104, 114, 126, 141, 160]
    for j in range(5):
        y0, y1 = filas[j], filas[j + 1]
        for i in range(-n, n):
            def px(k, y):
                return CX + k * 22 * (1 + (y - SUELO) / fuga * 0.55)
            pts = [(px(i, y0), y0), (px(i + 1, y0), y0), (px(i + 1, y1), y1), (px(i, y1), y1)]
            l.poli(pts, a if (i + j) % 2 else b)
            if (i + j) % 2:
                l.linea(px(i, y0) + 2, y0 + 1, px(i + 1, y0) - 4, y0 + 1, luz)
        l.rect(0, y0, W, y0 + 1, junta)


def zocalo(l, c, luz, sombra, alto=6):
    l.rect(0, SUELO - alto, W, SUELO, c)
    l.rect(0, SUELO - alto, W, SUELO - alto + 1, luz)
    l.rect(0, SUELO - 1, W, SUELO, sombra)
    # La sombra que echa la pared en el suelo.
    m = l.rect(0, SUELO, W, SUELO + 2)
    l.a[m, :3] = (l.a[m, :3] * 0.72).astype(np.uint8)


def base():
    """La de todo el mundo: vacía y sin un mueble."""
    l = Lienzo(W, H)
    l.rect(0, 0, W, SUELO, '#2c303c')
    for x in range(-4, W, 32):
        l.rect(x, 0, x + 1, SUELO, '#292d38')
    tablas(l, ['#3a3633', '#3d3936', '#373330'], '#2b2826', '#45403c')
    # Un par de desconchones y la marca de un cuadro que ya no está.
    l.rect(CX - 15, 20, CX + 15, 44, '#313643')
    l.punto(CX, 16, '#1d2029')
    for x, y in [(CX - 62, 30), (CX + 58, 58), (40, 50), (276, 26)]:
        l.elip(x, y, 5, 3, '#262a34')
        l.elip(x + 1, y + 1, 3, 2, '#343947')
    zocalo(l, '#3a3f4d', '#474d5d', '#1f222b')
    return l


def sotano():
    l = Lienzo(W, H)
    r = np.random.RandomState(4)
    l.rect(0, 0, W, SUELO, '#2f2226')
    tonos = ['#5b3a36', '#613f39', '#553532', '#66443c', '#4f3230']
    for j, y in enumerate(range(0, SUELO, 7)):
        for x in range(-14 + (j % 2) * 7, W, 14):
            c = tonos[r.randint(len(tonos))]
            l.rect(x, y, x + 13, y + 6, c)
            l.rect(x, y, x + 13, y + 1, mezcla(c, '#a87868', 0.22))
            l.rect(x + 12, y + 1, x + 13, y + 6, mezcla(c, '#1c1216', 0.35))
    # Ladrillos que faltan y humedad.
    for x, y in [(CX + 35, 63), (CX - 63, 35), (48, 70), (259, 21)]:
        l.rect(x, y, x + 13, y + 6, '#251a1e')
        l.rect(x, y + 5, x + 13, y + 6, '#3b2a2c')
    for x0, an in [(CX - 44, 26), (22, 30), (262, 34)]:
        for x in range(x0, x0 + an):
            alto = int(9 + 5 * np.sin((x - x0) * 0.7) + r.randint(0, 3))
            m = l.rect(x, SUELO - alto, x + 1, SUELO)
            l.a[m, :3] = (l.a[m, :3] * [0.72, 0.86, 0.78]).astype(np.uint8)
    # El ventanuco, a ras de calle.
    for x in (CX - 24, 30, 246):
        l.rect(x - 3, 13, x + 45, 37, '#3f3a40')
        l.rect(x - 3, 13, x + 45, 15, '#5a545b')
        l.rect(x, 16, x + 42, 34, '#3d5876')
        l.rect(x, 16, x + 42, 22, '#4b6b8c')
        l.elip(x + 32, 21, 3, 3, '#f0e2a0')
        l.rect(x, 30, x + 42, 34, '#2a3140')
        for k in (3, 5, 9, 10, 21, 24, 25, 37):
            l.rect(x + k, 28 - k % 3, x + k + 1, 31, '#3f6b46')
        for k in range(6, 42, 9):
            l.rect(x + k, 16, x + k + 2, 34, '#23212a')
            l.rect(x + k, 16, x + k + 1, 34, '#5d5a66')
        l.rect(x - 3, 34, x + 45, 37, '#544e55')
    # La tubería, con su gotera.
    l.rect(0, 4, W, 9, '#6d5a4a')
    l.rect(0, 4, W, 5, '#97816a')
    l.rect(0, 8, W, 9, '#43362f')
    for x in (CX - 58, CX + 46, 24, 288):
        l.rect(x, 3, x + 5, 10, '#85705c')
        l.rect(x + 4, 3, x + 5, 10, '#4a3c33')
    l.puntos([(CX + 48, 12), (CX + 48, 13), (CX + 48, 19)], '#8fb8cc')
    # Cemento.
    l.rect(0, SUELO, W, H, '#4a464b')
    for _ in range(420):
        x, y = r.randint(0, W), r.randint(SUELO, H)
        l.rect(x, y, x + r.randint(1, 4), y + 1, ['#524e53', '#433f44'][r.randint(2)])
    for x, y in [(CX - 52, 118), (CX + 40, 142), (60, 130), (268, 112)]:
        pts = [(x, y), (x + 9, y + 3), (x + 13, y + 9), (x + 24, y + 11)]
        for p, q in zip(pts, pts[1:]):
            l.linea(*p, *q, '#363237')
    l.elip(CX + 48, 104, 11, 3, '#5a6570')
    l.elip(CX + 46, 103, 6, 1.4, '#7d8d9a')
    zocalo(l, '#3a3034', '#4a3e42', '#231b1f', 4)
    return l


def buhardilla():
    l = Lienzo(W, H)
    r = np.random.RandomState(7)
    carton, sombra, luz, canto = '#a57f56', '#8f6c48', '#b8926a', '#6f5237'
    l.rect(0, 0, W, SUELO, carton)
    # Planchas de cartón, cada una de una caja distinta.
    cortes = [0, 44, 92, 122, 198, 236, 282, W]
    for i, (x0, x1) in enumerate(zip(cortes, cortes[1:])):
        c = [carton, '#9c774f', '#ab855c'][i % 3]
        l.rect(x0, 0, x1, SUELO, c)
        for x in range(x0 + 3, x1, 4):
            l.rect(x, 0, x + 1, SUELO, mezcla(c, sombra, 0.4))
        l.rect(x1 - 1, 0, x1, SUELO, canto)
        l.rect(x0, 0, x0 + 1, SUELO, luz)
    # El tejado cae a los dos lados.
    for s in (-1, 1):
        def q(x):
            return CX + s * x
        m = l.poli([(q(58), 0), (q(160), 0), (q(160), 66)], '#7d5e40')
        l.linea(q(58), 0, q(160), 66, canto, 2)
        for k in range(70, 160, 12):
            y1 = (k - 58) * 66 / 102
            l.linea(q(k), 0, q(k), max(0, y1 - 2), '#6f5237')
    # La cinta de embalar que lo sujeta todo.
    cinta, brillo = '#cdbf9a', '#e2d7b8'
    for x0, y0, x1, y1 in [(114, 20, 130, 26), (190, 60, 207, 66), (84, 66, 101, 72), (228, 44, 246, 50),
                           (36, 78, 54, 84), (276, 74, 292, 80), (190, 14, 206, 20)]:
        l.rect(x0, y0, x1, y1, cinta)
        l.rect(x0, y0 + 1, x1, y0 + 2, brillo)
        for y in range(y0, y1, 2):
            l.punto(x0, y, carton)
            l.punto(x1 - 1, y + 1, carton)
    # El agujero redondo recortado a mano, con el cielo de noche detrás.
    l.elip(CX, 34, 23, 21, canto)
    l.elip(CX, 34, 21, 19, '#1f2747')
    l.pon(l.elip(CX, 34, 21, 19) & l.rect(0, 38, W, 60), '#2c3862')
    cielo = l.elip(CX, 34, 20, 18)
    l.elip(CX + 8, 27, 5.5, 5.5, '#f3e6b2')
    l.elip(CX + 5.5, 25.5, 4.5, 4.5, '#1f2747')
    l.puntos([(CX - 12, 28), (CX - 5, 22), (CX - 9, 38), (CX + 2, 40), (CX + 13, 40), (CX - 2, 31)], '#f4f0d8')
    l.pon(cielo & (l.Y > 46 - 3 * np.abs(np.sin(l.X * 0.35))), '#151a30')
    l.rect(CX - 1, 14, CX + 1, 54, '#8a6845')
    l.rect(CX - 22, 33, CX + 22, 35, '#8a6845')
    # Garabatos de rotulador y el sello de la caja.
    rot = '#5a3f52'
    l.dibujo(CX - 52, 50, ['..x.x..', '.xxxxx.', '.xxxxx.', '..xxx..', '...x...'], {'x': '#b8504e'})
    l.dibujo(CX + 48, 34, ['x..x..x', '.xxxxx.', '.x...x.', 'xx...xx', '.x...x.', '.xxxxx.', 'x..x..x'], {'x': '#d9973a'})
    for x in (60, 250):
        l.dibujo(x, 52, ['..x....x..', '.xxx..xxx.', 'xxxxxxxxxx', '..x....x..', '..x....x..', '..x....x..', 'xxxxxxxxxx'], {'x': rot})
    tablas(l, ['#6d4f38', '#74553c', '#664a34'], '#4b3527', '#84644a', semilla=3)
    # Un clavo suelto por tabla y la trampilla.
    for x in range(12, W, 37):
        l.punto(x, 110 + x % 5, '#2f2119')
    zocalo(l, '#8a6845', '#a88459', '#4f3928', 5)
    return l


def cabana():
    l = Lienzo(W, H)
    r = np.random.RandomState(9)
    # Troncos tumbados, cada uno con su lomo.
    tonos = ['#7a5236', '#744d33', '#80573a']
    for j, y in enumerate(range(0, SUELO, 12)):
        c = tonos[j % 3]
        l.rect(0, y, W, y + 12, c)
        l.rect(0, y + 1, W, y + 3, mezcla(c, '#c79a6a', 0.35))
        l.rect(0, y + 9, W, y + 12, mezcla(c, '#33201a', 0.35))
        l.rect(0, y + 11, W, y + 12, '#3f2820')
        for _ in range(26):
            x = r.randint(0, W)
            yy = y + r.randint(3, 9)
            l.rect(x, yy, x + r.randint(4, 14), yy + 1, mezcla(c, '#33201a', 0.22))
        for _ in range(3):
            x = r.randint(4, W - 4)
            l.elip(x, y + 6, 3, 2, mezcla(c, '#33201a', 0.4))
            l.punto(x, y + 6, '#3f2820')
    # Las ventanas: pinos nevados al atardecer.
    for x in (CX - 27, 20, 246):
        l.rect(x - 4, 9, x + 58, 60, '#4c3023')
        l.rect(x - 3, 10, x + 57, 58, '#9a6b45')
        l.rect(x - 3, 10, x + 57, 11, '#bd8a5c')
        marco = l.rect(x, 13, x + 54, 55)
        for y0, y1, c in [(13, 24, '#5f7fa8'), (24, 32, '#8697b4'), (32, 40, '#c3a3a4'), (40, 55, '#e6b890')]:
            l.rect(x, y0, x + 54, y1, c)
        l.pon(marco & (l.Y > 41 - 5 * np.sin((l.X - x) * 0.09)), '#b9c8dd')
        l.pon(marco & (l.Y > 48 - 2 * np.sin((l.X - x) * 0.15 + 1)), '#e4ecf5')
        for px, py, t in [(x + 9, 50, 14), (x + 20, 47, 9), (x + 38, 51, 17), (x + 48, 48, 11)]:
            for k in range(3):
                a = t * (0.32 + 0.13 * k)
                yb = py - t + t * (k + 1) / 3 + 1
                l.pon(marco & l.poli([(px - a, yb), (px + a, yb), (px, yb - t * 0.55)]), '#2f5a50')
                l.pon(marco & l.poli([(px - a * 0.5, yb - t * 0.22), (px + a * 0.3, yb - t * 0.22), (px, yb - t * 0.55)]), '#dfe9f2')
            l.rect(px - 1, py, px + 1, py + 2, '#4c3023')
        l.rect(x + 25, 13, x + 28, 55, '#9a6b45')
        l.rect(x, 33, x + 54, 35, '#9a6b45')
        l.rect(x + 25, 13, x + 26, 55, '#bd8a5c')
        l.rect(x - 6, 58, x + 60, 62, '#a97a50')
        l.rect(x - 6, 58, x + 60, 59, '#c99a6b')
        l.rect(x - 6, 61, x + 60, 62, '#4c3023')
    # Farolillos entre ventana y ventana.
    for x in (CX - 52, CX + 52):
        l.rect(x - 1, 0, x + 1, 17, '#2f211c')
        l.poli([(x - 5, 21), (x + 5, 21), (x, 16)], '#3b2b26')
        l.rect(x - 4, 21, x + 4, 30, '#f2b95a')
        l.rect(x - 2, 23, x + 2, 29, '#fff0b8')
        l.rect(x - 5, 30, x + 5, 32, '#3b2b26')
        l.rect(x - 5, 20, x - 4, 31, '#3b2b26')
        l.rect(x + 4, 20, x + 5, 31, '#3b2b26')
    tablas(l, ['#8d6140', '#946745', '#865b3c'], '#5a3b29', '#a97a54', semilla=5)
    zocalo(l, '#5f3f2c', '#835a3d', '#38241b')
    return l


def estudio():
    l = Lienzo(W, H)
    pared, raya = '#6f8f8c', '#688785'
    l.rect(0, 0, W, SUELO, pared)
    for x in range(0, W, 12):
        l.rect(x, 0, x + 6, SUELO, raya)
    for j, y in enumerate(range(6, 70, 12)):
        for x in range(3 + (j % 2) * 12, W, 24):
            l.dibujo(x - 1, y, ['.x.', 'xxx', '.x.'], {'x': '#7c9c98'})
    # Friso de madera blanca.
    l.rect(0, 70, W, SUELO, '#cfc8b6')
    l.rect(0, 70, W, 72, '#ebe5d6')
    l.rect(0, 72, W, 73, '#a59d8a')
    for x in range(4, W, 26):
        l.rect(x, 76, x + 20, 88, '#c4bca8')
        l.rect(x, 76, x + 20, 77, '#a59d8a')
        l.rect(x, 76, x + 1, 88, '#a59d8a')
        l.rect(x, 87, x + 20, 88, '#e2dccb')
    # El ventanal del jardín.
    for x in (CX - 33, 4, 250):
        l.rect(x - 2, 8, x + 68, 64, '#8b8370')
        l.rect(x - 1, 9, x + 67, 63, '#f0ebdd')
        v = l.rect(x + 2, 12, x + 64, 60)
        for y0, y1, c in [(12, 24, '#7fb9dc'), (24, 36, '#9ccbe4'), (36, 60, '#c2e0ea')]:
            l.rect(x + 2, y0, x + 64, y1, c)
        for cx, cy in [(x + 17, 20), (x + 47, 26)]:
            l.pon(v & (l.elip(cx, cy, 7, 2.6) | l.elip(cx + 2, cy - 2, 4, 2.6)), '#f3f9fb')
        l.pon(v & (l.Y > 42 - 4 * np.sin((l.X - x) * 0.07 + 0.6)), '#79ad62')
        for cx, cy, t in [(x + 12, 36, 9), (x + 55, 34, 10)]:
            l.pon(v & l.rect(cx - 1, cy, cx + 2, cy + 14), '#7a5640')
            l.pon(v & (l.elip(cx, cy, t, t * 0.9)), '#4f8a4d')
            l.pon(v & (l.elip(cx - 2, cy - 2, t * 0.6, t * 0.5)), '#6aa65b')
        l.pon(v & (l.Y > 51 + 1.5 * np.sin((l.X - x) * 0.5)), '#5b9450')
        for i, k in enumerate(range(5, 62, 6)):
            c = ['#f08a9c', '#f6d365', '#ffffff', '#b98ae0'][i % 4]
            y = 53 + (k * 7) % 5
            l.dibujo(x + k, y, ['.c.', 'cyc', '.c.'], {'c': c, 'y': '#f2b84b'})
            l.punto(x + k + 1, y + 3, '#3d6b3a')
        l.rect(x + 32, 12, x + 34, 60, '#f0ebdd')
        l.rect(x + 2, 34, x + 64, 36, '#f0ebdd')
        l.rect(x + 34, 12, x + 35, 60, '#c9c2b0')
        # Cortinas recogidas.
        for s in (0, 1):
            for k in range(11):
                an = 11 - abs(k - 2) * 0.2
                xx = x - 4 + k if s == 0 else x + 69 - k
                alto = 62 - (k * k) * 0.36
                l.rect(xx, 8, xx + 1, alto, ['#d9a07a', '#c98d68', '#e0ac88'][k % 3])
        l.rect(x - 7, 5, x + 73, 8, '#9a6b45')
        l.rect(x - 7, 5, x + 73, 6, '#c08d60')
        l.rect(x - 4, 63, x + 70, 66, '#e2dccb')
        l.rect(x - 4, 65, x + 70, 66, '#8b8370')
    # Cuadritos.
    for x, y, c in [(CX + 46, 18, '#d9725f'), (CX + 52, 40, '#6a7fc0'), (CX - 62, 30, '#e0b04c')]:
        l.rect(x, y, x + 15, y + 15, '#5a4334')
        l.rect(x + 2, y + 2, x + 13, y + 13, '#f0ebdd')
        l.elip(x + 7.5, y + 8, 3.6, 3.6, c)
        l.punto(x + 7, y + 4, c)
    # Parqué en espiga.
    a, b, j = '#b5875a', '#a87a4f', '#7f5938'
    l.rect(0, SUELO, W, H, a)
    y, alto = SUELO, 6
    fila = 0
    while y < H:
        paso = 16 + fila * 2
        for i, x in enumerate(range(-paso, W + paso, paso)):
            s = 1 if fila % 2 else -1
            l.poli([(x, y), (x + paso, y), (x + paso + s * 5, y + alto), (x + s * 5, y + alto)], b if (i + fila) % 2 else a)
            l.linea(x, y, x + s * 5, y + alto, j)
        l.rect(0, y, W, y + 1, '#c79a6c')
        l.rect(0, y + alto - 1, W, y + alto, j)
        y += alto
        alto += 2
        fila += 1
    zocalo(l, '#ddd6c5', '#f0ebdd', '#8b8370', 5)
    return l


def atico():
    l = Lienzo(W, H)
    r = np.random.RandomState(12)
    # El cielo, de noche arriba y con el último rojo en el horizonte.
    bandas = ['#141a38', '#1b2247', '#262b58', '#383466', '#523f73', '#74507a', '#9a647c', '#c07d7c']
    altos = [0, 14, 25, 35, 44, 52, 59, 65, 96]
    for c, y0, y1 in zip(bandas, altos, altos[1:]):
        l.rect(0, y0, W, y1, c)
    for y, (a, b) in zip(altos[1:], zip(bandas, bandas[1:])):
        for x in range(0, W, 2):
            l.punto(x, y - 1, b)
            l.punto(x + 1, y, a)
    for _ in range(60):
        l.punto(r.randint(0, W), r.randint(8, 40), ['#8f97c8', '#e8ecff', '#5e659a'][r.randint(3)])
    l.elip(CX + 28, 22, 7, 7, '#f6ecc4')
    l.elip(CX + 26, 20, 2, 2, '#e2d49c')
    l.elip(CX + 30, 25, 1.5, 1.5, '#e2d49c')
    # Dos filas de rascacielos con luces.
    for color, alto0, var, luces, sem in [('#3a3560', 28, 18, ['#7a6a90'], 1), ('#1d1f3b', 18, 26, ['#f5cf73', '#f5cf73', '#8fc7e8', '#e89a5e'], 2)]:
        rr = np.random.RandomState(sem)
        x = -3
        while x < W:
            an = int(rr.randint(9, 19))
            alto = alto0 + int(rr.randint(0, var))
            l.rect(x, SUELO - alto, x + an, SUELO, color)
            if rr.rand() < 0.35:
                l.rect(x + an // 2, SUELO - alto - 7, x + an // 2 + 1, SUELO - alto, color)
                l.punto(x + an // 2, SUELO - alto - 8, '#e8605a')
            for yy in range(SUELO - alto + 3, SUELO - 6, 4):
                for xx in range(x + 2, x + an - 2, 3):
                    if rr.rand() < 0.42:
                        l.rect(xx, yy, xx + 1, yy + 2, luces[rr.randint(len(luces))])
            x += an + int(rr.randint(0, 3))
    # Los cristales, del suelo al techo.
    for x in range(CX - 160, W, 40):
        l.rect(x - 1, 6, x + 2, SUELO, '#12141f')
        l.rect(x - 1, 6, x, SUELO, '#4a5170')
    for x in range(CX - 160, W, 80):
        for k in range(3):
            d = x + 8 + k * 5
            for y in range(12, 60):
                xx = int(d + (60 - y) * 0.45)
                if 0 <= xx < W and k != 1:
                    l.a[y, xx, :3] = np.minimum(255, l.a[y, xx, :3].astype(int) + 14)
    # Techo con su línea de luz.
    l.rect(0, 0, W, 6, '#23263a')
    l.rect(0, 5, W, 6, '#ffdf9e')
    m = l.rect(0, 6, W, 8)
    l.a[m, :3] = np.minimum(255, l.a[m, :3].astype(int) + [46, 36, 18]).astype(np.uint8)
    # Mármol oscuro que refleja la ciudad.
    l.rect(0, SUELO, W, H, '#2b2e45')
    for _ in range(170):
        x, y = r.randint(0, W), r.randint(SUELO + 3, H)
        l.rect(x, y, x + r.randint(4, 18), y + 1, ['#31354f', '#262940', '#343957'][r.randint(3)])
    for x in range(CX - 160, W, 40):
        l.rect(x, SUELO, x + 1, H, '#1f2235')
        for y in range(SUELO + 3, 122, 3):
            for k in (9, 17, 28):
                if (x + y * k) % 5 < 2:
                    l.rect(x + k, y, x + k + 3, y + 1, ['#7a6258', '#4e5a80'][k % 2])
    for y in (108, 128, 150):
        l.rect(0, y, W, y + 1, '#1f2235')
        l.rect(0, y + 1, W, y + 2, '#3a3f60')
    zocalo(l, '#171926', '#d9b25e', '#0f111b', 3)
    return l


def palacio():
    l = Lienzo(W, H)
    l.rect(0, 0, W, SUELO, '#5a2438')
    # Damasco.
    for j, y in enumerate(range(8, 78, 14)):
        for x in range(6 + (j % 2) * 9, W, 18):
            l.dibujo(x - 4, y, ['....x....', '..x.x.x..', '.xx.x.xx.', '..xxxxx..', '.x..x..x.', '...xxx...', '....x....'], {'x': '#682c42'})
    # Cenefa y friso de oro.
    oro, luz, som = '#c9993c', '#f3d782', '#7d5522'
    l.rect(0, 0, W, 7, '#3f1828')
    l.rect(0, 5, W, 8, oro)
    l.rect(0, 5, W, 6, luz)
    l.rect(0, 7, W, 8, som)
    for x in range(4, W, 12):
        l.pon(l.elip(x, 8, 5.4, 4) & (l.Y > 8) & ~l.elip(x, 7.4, 4.2, 3), oro)
        l.punto(x, 12, luz)
    l.rect(0, 74, W, SUELO, '#43202f')
    l.rect(0, 74, W, 76, oro)
    l.rect(0, 74, W, 75, luz)
    for x in range(6, W, 28):
        l.rect(x, 79, x + 22, 90, som)
        l.rect(x + 1, 80, x + 21, 89, '#54283a')
        l.rect(x, 79, x + 22, 80, oro)
    # Vidriera en el centro, sobre el trono.
    for x in (CX, CX - 112, CX + 112):
        arco = l.rect(x - 17, 26, x + 17, 66) | l.elip(x, 27, 17, 15)
        borde = arco | corre(arco, 2, 0) | corre(arco, -2, 0) | corre(arco, 0, -2) | corre(arco, 0, 2)
        l.pon(borde, oro)
        l.pon(borde & ~corre(borde, 1, 1), luz)
        l.pon(borde & ~corre(borde, -1, -1), som)
        l.pon(arco, '#22304f')
        ang = np.arctan2(l.Y - 34, l.X - x)
        d = np.hypot(l.X - x, l.Y - 34)
        vidrios = ['#3f7fb8', '#c0493f', '#4f9c66', '#e0b04c', '#7d5ab8', '#3f7fb8', '#c0493f', '#4f9c66']
        for k in range(8):
            g = (np.floor((ang + np.pi) / (2 * np.pi) * 8) % 8 == k)
            l.pon(arco & g & (d > 5.5) & (d < 13), vidrios[k])
            l.pon(arco & g & (d >= 14) & (d < 40), mezcla(vidrios[(k + 3) % 8], '#22304f', 0.35))
        for k in range(8):
            a = k * np.pi / 4
            l.pon(arco & (np.abs(np.sin(ang - a)) * d < 0.6) & (d > 5), '#22182a')
        l.elip(x, 34, 5, 5, '#22182a')
        l.elip(x, 34, 4, 4, '#ffe9a8')
    # Columnas.
    for x in (CX - 74, CX - 38, CX + 38, CX + 74, 8, 312):
        l.rect(x - 6, 14, x + 6, SUELO - 4, '#d8cfc4')
        l.rect(x - 6, 14, x - 4, SUELO - 4, '#f1ebe2')
        l.rect(x + 2, 14, x + 6, SUELO - 4, '#b3a69b')
        l.rect(x - 1, 14, x, SUELO - 4, '#bdb1a6')
        l.rect(x + 4, 14, x + 5, SUELO - 4, '#95887f')
        for y0, an in [(8, 9), (11, 8), (SUELO - 9, 8), (SUELO - 5, 9)]:
            l.rect(x - an, y0, x + an, y0 + 4, oro)
            l.rect(x - an, y0, x + an, y0 + 1, luz)
            l.rect(x - an, y0 + 3, x + an, y0 + 4, som)
    losas(l, '#cdbfae', '#8d5a5e', '#6b4448', '#e6dbcb')
    zocalo(l, '#8a6128', '#f3d782', '#3f1828', 3)
    # El trono, sobre su tarima, asomando por detrás de la mascota.
    for k, (an, y) in enumerate([(27, 98), (31, 102)]):
        l.rect(CX - an, y, CX + an, y + 4, '#b3a69b')
        l.rect(CX - an, y, CX + an, y + 1, '#f1ebe2')
        l.rect(CX - an, y + 3, CX + an, y + 4, '#7d6f68')
    t = Lienzo(W, H)
    t.volumen(t.caja(CX - 17, 54, CX + 17, 99, 6), oro, som, luz)
    t.volumen(t.caja(CX - 13, 59, CX + 13, 86, 5), '#a8283c', '#7d1c30', '#c8445a')
    for x in range(CX - 9, CX + 12, 6):
        for y in (65, 73, 81):
            t.punto(x, y, '#f3d782')
    for s in (-1, 1):
        t.volumen(t.elip(CX + s * 16, 54, 3, 3), oro, som, luz)
        t.volumen(t.caja(CX + s * 18 - 3, 78, CX + s * 18 + 3, 99, 2), oro, som, luz)
    t.volumen(t.caja(CX - 16, 85, CX + 16, 93, 3), '#a8283c', '#7d1c30', '#c8445a')
    t.dibujo(CX - 5, 48, ['x...x...x', 'xx.xxx.xx', 'xxxxxxxxx', 'xrxxbxxrx', 'xxxxxxxxx'], {'x': luz, 'r': '#c0493f', 'b': '#3f7fb8'})
    t.contorno()
    l.pega(t)
    return l


FONDOS = {
    'fondo_base': base,
    'fondo_sotano': sotano,
    'fondo_buhardilla': buhardilla,
    'fondo_cabana': cabana,
    'fondo_estudio': estudio,
    'fondo_atico': atico,
    'fondo_palacio': palacio,
}
