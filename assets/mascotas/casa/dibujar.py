"""Dibuja la casa de las mascotas y escribe lo que la app necesita saber.

- Los PNG, en esta carpeta: al doble, con paleta y sin perder un color.
- `src/components/imagenesCasa.ts`: los `require`.
- `src/components/medidasCasa.ts`: tamaño y fotogramas de cada pieza, aparte y
  sin imágenes para que se pueda probar en Node.

Añadir un mueble es su función en `muebles.py`, `fondos.py` o `segunda_tanda.py`,
su entrada en `src/game/casa.ts` y su precio en `firestore.rules`.

Uso:  python dibujar.py
"""
import os

from PIL import Image

from fondos import FONDOS
from lienzo import guardar
from muebles import ADORNOS, ALFOMBRAS, CAMAS, CUENCOS
import segunda_tanda as mas

AQUI = os.path.dirname(os.path.abspath(__file__))
COMPONENTES = os.path.join(AQUI, '..', '..', '..', 'src', 'components')
AVISO = ' *\n * GENERADO por assets/mascotas/casa/dibujar.py: no se toca a mano.\n */\n'


def aire(nombre):
    """Las filas de arriba que no pinta nadie, ni lo de detrás ni lo de delante."""
    filas = []
    for fichero in (nombre + '.png', nombre + '_delante.png'):
        ruta = os.path.join(AQUI, fichero)
        if os.path.exists(ruta):
            filas.append(Image.open(ruta).convert('RGBA').getchannel('A').getbbox()[1] // 2)
    return min(filas)


def main():
    piezas = {}  # nombre -> (cuadros, tiene delante)

    def saca(nombre, cuadros):
        guardar(cuadros, os.path.join(AQUI, nombre + '.png'))

    for nombre, f in {**FONDOS, **mas.FONDOS}.items():
        cuadros = [f()]
        saca(nombre, cuadros)
        piezas[nombre] = (cuadros, False)
    for f in ALFOMBRAS + mas.ALFOMBRAS + CUENCOS + mas.CUENCOS + ADORNOS + mas.ADORNOS:
        cuadros = f()
        saca(f.__name__, cuadros)
        piezas[f.__name__] = (cuadros, False)
    for f in CAMAS + mas.CAMAS:
        detras, delante = f()
        saca(f.__name__, detras)
        if delante:
            saca(f.__name__ + '_delante', delante)
        piezas[f.__name__] = (detras, bool(delante))

    with open(os.path.join(COMPONENTES, 'imagenesCasa.ts'), 'w', encoding='utf8', newline='\n') as s:
        s.write('/**\n * Los PNG de la casa, con `require` literal como las hojas.\n' + AVISO)
        s.write("import type { PiezaCasa } from './medidasCasa';\n\n")
        s.write('export const IMAGENES_CASA: Record<PiezaCasa, { detras: number; delante?: number }> = {\n')
        for n, (_, delante) in piezas.items():
            s.write(f"  {n}: {{\n    detras: require('../../assets/mascotas/casa/{n}.png'),\n")
            if delante:
                s.write(f"    delante: require('../../assets/mascotas/casa/{n}_delante.png'),\n")
            s.write('  },\n')
        s.write('};\n')

    with open(os.path.join(COMPONENTES, 'medidasCasa.ts'), 'w', encoding='utf8', newline='\n') as s:
        s.write('/**\n * Lo que mide cada pieza de la casa, en la rejilla de las mascotas (64 por\n'
                ' * fotograma), las filas vacías que lleva encima y cuántos fotogramas trae.\n' + AVISO)
        s.write("import type { IdMueble } from '../game/casa';\n\n")
        s.write("/** Los muebles, y la habitación vacía de todo el mundo. */\nexport type PiezaCasa = IdMueble | 'fondo_base';\n\n")
        s.write('export const MEDIDAS_CASA: Record<PiezaCasa, { ancho: number; alto: number; aire: number; cuadros: number }> = {\n')
        for n, (c, _) in piezas.items():
            s.write(f'  {n}: {{ ancho: {c[0].w}, alto: {c[0].h}, aire: {aire(n)}, cuadros: {len(c)} }},\n')
        s.write('};\n')


if __name__ == '__main__':
    main()
