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
  },
  "perro": {
    "principal": [
      { nombre: "PELO", rgb: [200, 137, 104] },
      { nombre: "PELO_SH", rgb: [172, 108, 80] },
      { nombre: "PELO_HI", rgb: [217, 160, 128] },
      { nombre: "PELO_FAR", rgb: [158, 98, 74] },
      { nombre: "OREJA", rgb: [146, 88, 70] },
      { nombre: "OUT", rgb: [50, 28, 30] }
    ],
    "secundario": [
      { nombre: "CREMA", rgb: [254, 244, 230] },
      { nombre: "CREMA_SH", rgb: [236, 212, 198] },
      { nombre: "DEDO", rgb: [196, 160, 146] }
    ],
    "ojos": [
      { nombre: "EYE", rgb: [18, 14, 20] },
      { nombre: "EYE_HI", rgb: [82, 62, 86] },
      { nombre: "LID", rgb: [74, 42, 40] }
    ]
  },
  "pinguino": {
    "principal": [
      { nombre: "PLUMA", rgb: [74, 73, 112] },
      { nombre: "PLUMA_SH", rgb: [56, 54, 90] },
      { nombre: "PLUMA_HI", rgb: [98, 100, 146] },
      { nombre: "PLUMA_FAR", rgb: [50, 48, 82] },
      { nombre: "OUT", rgb: [26, 24, 46] }
    ],
    "secundario": [
      { nombre: "BLANCO", rgb: [255, 249, 240] },
      { nombre: "BLANCO_SH", rgb: [226, 220, 232] }
    ],
    "ojos": [
      { nombre: "EYE", rgb: [16, 14, 22] },
      { nombre: "EYE_HI", rgb: [78, 62, 90] },
      { nombre: "LID", rgb: [60, 54, 92] }
    ]
  },
  "unicornio": {
    "principal": [
      { nombre: "PELO", rgb: [255, 250, 246] },
      { nombre: "PELO_SH", rgb: [234, 220, 218] },
      { nombre: "PELO_FAR", rgb: [216, 200, 202] },
      { nombre: "DEDO", rgb: [190, 168, 174] },
      { nombre: "OUT", rgb: [58, 36, 52] }
    ],
    "secundario": [
      { nombre: "ROSA", rgb: [240, 134, 190] },
      { nombre: "CORAL", rgb: [252, 146, 136] },
      { nombre: "AMARILLO", rgb: [252, 226, 120] },
      { nombre: "CELESTE", rgb: [142, 204, 240] },
      { nombre: "MORADO", rgb: [180, 146, 224] },
      { nombre: "OREJA", rgb: [244, 146, 178] }
    ],
    "ojos": [
      { nombre: "EYE", rgb: [16, 14, 20] },
      { nombre: "EYE_HI", rgb: [80, 62, 86] },
      { nombre: "LID", rgb: [92, 60, 84] }
    ]
  },
  "dinosaurio": {
    "principal": [
      { nombre: "PIEL", rgb: [134, 218, 166] },
      { nombre: "PIEL_SH", rgb: [92, 188, 146] },
      { nombre: "PIEL_HI", rgb: [166, 234, 190] },
      { nombre: "PIEL_FAR", rgb: [78, 170, 132] },
      { nombre: "PINCHO", rgb: [42, 146, 90] },
      { nombre: "PINCHO_SH", rgb: [26, 108, 74] },
      { nombre: "OUT", rgb: [18, 46, 42] }
    ],
    "secundario": [
      { nombre: "CREMA", rgb: [255, 242, 206] },
      { nombre: "CREMA_SH", rgb: [238, 218, 174] }
    ],
    "ojos": [
      { nombre: "EYE", rgb: [14, 14, 20] },
      { nombre: "EYE_HI", rgb: [80, 60, 86] },
      { nombre: "LID", rgb: [24, 74, 62] }
    ]
  },
  "zorro": {
    "principal": [
      { nombre: "PELO", rgb: [246, 126, 60] },
      { nombre: "PELO_SH", rgb: [214, 90, 40] },
      { nombre: "PELO_HI", rgb: [255, 160, 98] },
      { nombre: "PELO_FAR", rgb: [196, 80, 36] },
      { nombre: "CALCETIN", rgb: [116, 68, 56] },
      { nombre: "OUT", rgb: [66, 20, 14] }
    ],
    "secundario": [
      { nombre: "CREMA", rgb: [255, 238, 220] },
      { nombre: "CREMA_SH", rgb: [240, 208, 188] },
      { nombre: "OREJA", rgb: [252, 164, 166] }
    ],
    "ojos": [
      { nombre: "EYE", rgb: [18, 14, 20] },
      { nombre: "EYE_HI", rgb: [78, 62, 84] },
      { nombre: "LID", rgb: [92, 38, 26] }
    ]
  },
  "tortuga": {
    "principal": [
      { nombre: "PIEL", rgb: [192, 216, 124] },
      { nombre: "PIEL_SH", rgb: [156, 188, 96] },
      { nombre: "PIEL_HI", rgb: [212, 232, 152] },
      { nombre: "PIEL_FAR", rgb: [134, 166, 82] },
      { nombre: "LUNAR", rgb: [146, 184, 92] },
      { nombre: "OUT", rgb: [26, 34, 20] }
    ],
    "secundario": [
      { nombre: "PETO", rgb: [254, 234, 186] },
      { nombre: "PETO_SH", rgb: [242, 212, 160] },
      { nombre: "PLACA", rgb: [230, 192, 138] }
    ],
    "ojos": [
      { nombre: "EYE", rgb: [18, 16, 22] },
      { nombre: "EYE_HI", rgb: [78, 62, 84] },
      { nombre: "LID", rgb: [60, 80, 40] }
    ]
  },
  "ninfa": {
    "principal": [
      { nombre: "AMARILLO", rgb: [254, 224, 128] },
      { nombre: "AMARILLO_SH", rgb: [244, 196, 96] },
      { nombre: "AMARILLO_HI", rgb: [255, 238, 172] },
      { nombre: "OUT", rgb: [46, 28, 22] }
    ],
    "secundario": [
      { nombre: "ALA", rgb: [160, 158, 188] },
      { nombre: "ALA_SH", rgb: [116, 114, 150] },
      { nombre: "ALA_HI", rgb: [190, 188, 212] },
      { nombre: "ALA_FAR", rgb: [102, 100, 136] }
    ],
    "ojos": [
      { nombre: "EYE", rgb: [18, 14, 20] },
      { nombre: "EYE_HI", rgb: [76, 62, 88] },
      { nombre: "LID", rgb: [96, 66, 40] }
    ]
  }
};
