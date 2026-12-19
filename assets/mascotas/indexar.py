"""Pasa PNG RGBA ya hechos a indexados, sin redibujarlos.

Para las hojas que no salen igual al regenerarlas (las de la rana enfadada y
triste: el generador de ahora mueve un brazo un píxel). Sólo sirve si la hoja
no usa colores de zona fuera del bicho, que es su caso: no tienen comida.
Uso:  python indexar.py rana/angry.png rana/sad.png ...
"""
import importlib.util
import os
import sys

import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('panda_generar', os.path.join(AQUI, 'panda', 'generar.py'))
g = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(g)

for ruta in sys.argv[1:]:
    g.guardar_indexado(np.array(Image.open(ruta).convert('RGBA')), ruta)
    print('ok', ruta)
