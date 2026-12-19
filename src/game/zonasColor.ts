// Generado por assets/mascotas/zonas.py a partir de los generadores de las
// hojas: no tocar a mano.
import type { Especie } from './mascotas';
import type { Zona } from './colores';

/** Un color con el que se dibujó una zona; el primero de cada zona es su base. */
export type ColorDeZona = { nombre: string; rgb: [number, number, number] };

export const ZONAS_COLOR: Record<Especie, Record<Zona, ColorDeZona[]>> = {
  "conejo": {
    "principal": [
      { nombre: "FUR", rgb: [216, 208, 238] },
      { nombre: "FUR_SH", rgb: [190, 180, 222] },
      { nombre: "FUR_HI", rgb: [236, 232, 250] },
      { nombre: "FUR_FAR", rgb: [184, 174, 214] },
      { nombre: "OUT", rgb: [84, 64, 118] }
    ],
    "secundario": [
      { nombre: "BELLY", rgb: [250, 208, 218] },
      { nombre: "BELLY_SH", rgb: [238, 184, 200] },
      { nombre: "EAR_IN", rgb: [246, 156, 174] }
    ],
    "ojos": [
      { nombre: "EYE", rgb: [30, 18, 34] },
      { nombre: "LID", rgb: [84, 58, 112] }
    ]
  },
  "gatito": {
    "principal": [
      { nombre: "FUR", rgb: [248, 168, 72] },
      { nombre: "FUR_SH", rgb: [230, 136, 50] },
      { nombre: "FUR_HI", rgb: [255, 198, 118] },
      { nombre: "FUR_FAR", rgb: [216, 124, 46] },
      { nombre: "STRIPE", rgb: [218, 112, 38] },
      { nombre: "OUT", rgb: [126, 52, 22] }
    ],
    "secundario": [
      { nombre: "CREAM", rgb: [255, 238, 208] },
      { nombre: "CREAM_SH", rgb: [246, 214, 172] },
      { nombre: "EAR_IN", rgb: [246, 152, 150] }
    ],
    "ojos": [
      { nombre: "EYE", rgb: [32, 20, 18] },
      { nombre: "LID", rgb: [110, 46, 20] }
    ]
  },
  "hamster": {
    "principal": [
      { nombre: "FUR", rgb: [246, 172, 80] },
      { nombre: "FUR_SH", rgb: [228, 140, 56] },
      { nombre: "FUR_HI", rgb: [255, 202, 124] },
      { nombre: "FUR_FAR", rgb: [216, 130, 52] },
      { nombre: "STRIPE", rgb: [214, 116, 40] },
      { nombre: "OUT", rgb: [130, 58, 24] }
    ],
    "secundario": [
      { nombre: "CREAM", rgb: [255, 238, 206] },
      { nombre: "CREAM_SH", rgb: [244, 212, 170] },
      { nombre: "EAR_IN", rgb: [244, 150, 150] }
    ],
    "ojos": [
      { nombre: "EYE", rgb: [30, 18, 16] },
      { nombre: "LID", rgb: [116, 50, 20] }
    ]
  },
  "panda": {
    "principal": [
      { nombre: "CREAM", rgb: [253, 244, 228] },
      { nombre: "CREAM_SH", rgb: [234, 216, 196] },
      { nombre: "OUT", rgb: [36, 28, 40] }
    ],
    "secundario": [
      { nombre: "DARK", rgb: [66, 56, 74] },
      { nombre: "DARK_HI", rgb: [98, 86, 108] }
    ],
    "ojos": [
      { nombre: "EYE", rgb: [14, 10, 18] },
      { nombre: "LID", rgb: [206, 190, 198] }
    ]
  },
  "rana": {
    "principal": [
      { nombre: "SKIN", rgb: [166, 216, 96] },
      { nombre: "SKIN_SH", rgb: [132, 190, 72] },
      { nombre: "SKIN_HI", rgb: [196, 234, 136] },
      { nombre: "SKIN_FAR", rgb: [126, 180, 68] },
      { nombre: "SPOT", rgb: [126, 184, 70] },
      { nombre: "OUT", rgb: [46, 104, 38] }
    ],
    "secundario": [
      { nombre: "CREAM", rgb: [252, 240, 186] },
      { nombre: "CREAM_SH", rgb: [238, 220, 156] }
    ],
    "ojos": [
      { nombre: "EYE", rgb: [22, 24, 20] },
      { nombre: "LID", rgb: [40, 90, 32] }
    ]
  }
};
