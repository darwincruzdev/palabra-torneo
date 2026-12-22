"""Escribe src/game/zonasColor.ts: los colores clásicos de cada zona pintable.

Los lee de los generadores (`ZONAS_COLOR` y sus constantes), para que la app
busque en la paleta de cada PNG justo los colores con los que se dibujó.
Hay que volver a lanzarlo si cambia la paleta o las zonas de un generador.
Uso:  python zonas.py
"""
import importlib.util
import json
import os
import re

AQUI = os.path.dirname(os.path.abspath(__file__))
SALIDA = os.path.join(AQUI, '..', '..', 'src', 'game', 'zonasColor.ts')
ESPECIES = ['conejo', 'gatito', 'hamster', 'panda', 'rana',
            'perro', 'pinguino', 'unicornio', 'dinosaurio', 'zorro', 'tortuga', 'ninfa']


def cargar(especie):
    spec = importlib.util.spec_from_file_location(f'gen_{especie}', os.path.join(AQUI, especie, 'generar.py'))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


datos = {}
for especie in ESPECIES:
    mod = cargar(especie)
    datos[especie] = {
        zona: [{'nombre': n, 'rgb': [int(v) for v in getattr(mod, n)[:3]]} for n in nombres]
        for zona, nombres in mod.ZONAS_COLOR.items()
    }

texto = (
    '// Generado por assets/mascotas/zonas.py a partir de los generadores de las\n'
    '// hojas: no tocar a mano.\n'
    "import type { Especie } from './mascotas';\n"
    "import type { Zona } from './colores';\n\n"
    '/** Un color con el que se dibujó una zona; el primero de cada zona es su base. */\n'
    'export type ColorDeZona = { nombre: string; rgb: [number, number, number] };\n\n'
    'export const ZONAS_COLOR: Record<Especie, Record<Zona, ColorDeZona[]>> = '
    + re.sub(r'\{\s*"nombre": ("\w+"),\s*"rgb": \[\s*(\d+),\s*(\d+),\s*(\d+)\s*\]\s*\}',
             r'{ nombre: \1, rgb: [\2, \3, \4] }', json.dumps(datos, indent=2)) + ';\n'
)
with open(SALIDA, 'w', encoding='utf-8', newline='\n') as f:
    f.write(texto)
print('ok', os.path.normpath(SALIDA))
