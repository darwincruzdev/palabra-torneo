"""Genera preview.html: las cinco especies con los accesorios puestos.

Lee los anclajes medidos de src/components/anclajesMascota.ts y coloca los
dibujos con la misma cuenta que `colocar()` en accesoriosMascota.ts, así que
lo que se ve aquí es lo que pinta la app. Se abre con un servidor estático
desde la raíz del proyecto, o directamente con el navegador.

Uso:  python preview.py
"""
import json
import os
import re

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(AQUI)))
ANCLAJES = os.path.join(RAIZ, 'src', 'components', 'anclajesMascota.ts')

DIBUJOS_TS = os.path.join(RAIZ, 'src', 'components', 'dibujosAccesorios.ts')
CATALOGO_TS = os.path.join(RAIZ, 'src', 'game', 'accesorios.ts')


def leer_dibujos():
    """Las medidas que escribe dibujar.py, con la ranura de cada uno."""
    ranuras = dict(re.findall(r"^  (\w+): \{ ranura: '(\w+)'", open(CATALOGO_TS, encoding='utf-8').read(), re.M))
    dibujos = {}
    for id_, cuerpo in re.findall(r'^  (\w+): (\{.*\}),$', open(DIBUJOS_TS, encoding='utf-8').read(), re.M):
        d = json.loads(re.sub(r'(\w+):', r'"\1":', cuerpo))
        for vista, nombre in (('frente', f'{id_}.png'), ('perfil', f'{id_}_lado.png')):
            if vista in d:
                d[vista]['png'] = nombre
        d['ranura'] = ranuras[id_]
        dibujos[id_] = d
    return dibujos


COMBOS = [
    ('Gorra, pañuelo', {'cabeza': 'gorra_atras', 'cuello': 'panuelo_rojo'}),
    ('Corona, monóculo, cadena y capa',
     {'cabeza': 'corona', 'ojos': 'monoculo', 'cuello': 'cadena_oro', 'espalda': 'capa_roja'}),
    ('Vikingo, parche, pajarita y alas',
     {'cabeza': 'casco_vikingo', 'ojos': 'parche_pirata', 'cuello': 'pajarita', 'espalda': 'alas_angel'}),
    ('Vaquero, gafas 3D, bufanda y aura',
     {'cabeza': 'sombrero_vaquero', 'ojos': 'gafas_3d', 'cuello': 'bufanda_rayas', 'espalda': 'aura_dorada'}),
    ('Boina', {'cabeza': 'boina'}),
    ('Gafas de sol', {'ojos': 'gafas_sol'}),
    ('Gorro de Navidad', {'cabeza': 'gorro_navidad'}),
    ('Gorro y gafas de sol', {'cabeza': 'gorro_navidad', 'ojos': 'gafas_sol'}),
    ('Gorro y gafas de meme', {'cabeza': 'gorro_navidad', 'ojos': 'gafas_meme'}),
]
ESPECIES = ['conejo', 'gatito', 'hamster', 'panda', 'rana',
            'perro', 'pinguino', 'unicornio', 'dinosaurio', 'zorro', 'tortuga', 'ninfa']
VARIANTES = ['normal', 'flaco', 'obeso', 'enclenque']
POSES = ['idle', 'walk_right', 'walk_left', 'jump', 'happy', 'eat', 'play', 'sleep']

HTML = r"""<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Accesorios de las mascotas</title>
<style>
 body{background:#0A0D12;color:#F2F5F8;font:14px system-ui,sans-serif;margin:20px}
 h2{margin:28px 0 8px;color:#F3C64B}
 table{border-collapse:collapse}
 th{font-weight:600;color:#8D9AAC;padding:4px 6px;text-align:left}
 td{padding:2px}
 canvas{background:#1D2430;border-radius:6px;image-rendering:pixelated;width:96px;height:96px}
 .mandos{position:sticky;top:0;background:#0A0D12;padding:8px 0;z-index:1}
</style></head><body>
<h1>Accesorios de las mascotas</h1>
<div class="mandos">
 <label><input type="checkbox" id="parar"> Parar</label>
 &nbsp; Fotograma <input type="range" id="foto" min="0" max="5" value="0"> <span id="num">0</span>
 &nbsp; <label><input type="checkbox" id="guias"> Marcar anclajes</label>
</div>
<div id="todo"></div>
<script>
const MEDIDAS = __MEDIDAS__;
const DIBUJOS = __DIBUJOS__;
const COMBOS = __COMBOS__;
const ESPECIES = __ESPECIES__, VARIANTES = __VARIANTES__, POSES = __POSES__;
const RUTA = (e, v, p) => `../${e}/${v === 'normal' ? '' : v + '/'}${p}.png`;
const imgs = {};
function img(src) { if (!imgs[src]) { imgs[src] = new Image(); imgs[src].src = src; } return imgs[src]; }

// La misma cuenta que colocar() en src/components/accesoriosMascota.ts.
function colocar(e, v, pose, id) {
  const m = MEDIDAS[e][v], hoja = m.poses[pose], d = DIBUJOS[id];
  const deLado = hoja.vista !== 'frente', conPerfil = deLado && !!d.perfil;
  const dib = conPerfil ? d.perfil : d.frente;
  const espejo = conPerfil ? hoja.vista === 'izq' : deLado && !!d.apuntaDer && hoja.vista === 'der';
  if (d.ranura === 'cuello' && pose === 'eat') return hoja.f.map(() => null);
  const [ex, ey] = d.ranura === 'ojos' ? [m.ojos, m.ojos]
    : d.ranura === 'espalda' ? [Math.max(m.cabeza, m.espalda[0]), m.espalda[1]] : [m.cabeza, m.cabeza];
  const ux = 2 * ex, uy = 2 * ey;
  const ax = (espejo ? dib.tam[0] - dib.ancla[0] : dib.ancla[0]) * ux, ay = dib.ancla[1] * uy;
  // Corriendo de lado, lo de la espalda va al lomo y la capa ondea.
  const lomo = d.ranura === 'espalda' && (pose === 'run_right' || pose === 'run_left');
  const dir = hoja.vista === 'izq' ? -1 : 1, giro = lomo && id === 'capa_roja' ? dir * 90 : 0;
  const [atras, abajo] = !lomo ? [0, 0] : ({ capa_roja: [20, -6], aura_dorada: [24, -4] })[id] || [26, -6];
  const w = dib.tam[0] * ux, h = dib.tam[1] * uy, cx = ax - w / 2, cy = ay - h / 2;
  const [gx, gy] = !giro ? [cx, cy] : giro > 0 ? [-cy, cx] : [cy, -cx];
  const anclaX = w / 2 + gx + dir * atras * m.cabeza, anclaY = h / 2 + gy - abajo * m.cabeza;
  return hoja.f.map(f => {
    if (!f) return null;
    const p = d.ranura === 'ojos' ? (f[2] === null ? null : [f[2], f[3]])
      : d.ranura === 'cabeza' ? [f[0], f[1]] : [f[4], f[5]];
    return p && { x: p[0] - anclaX, y: p[1] - anclaY, w, h, giro, png: dib.png, espejo, punto: p,
                  detras: d.ranura === 'espalda' };
  });
}

const celdas = [];
const todo = document.getElementById('todo');
for (const [titulo, puestos] of COMBOS) {
  const h = document.createElement('h2'); h.textContent = titulo; todo.appendChild(h);
  const t = document.createElement('table');
  t.innerHTML = '<tr><th></th>' + POSES.map(p => `<th>${p}</th>`).join('') + '</tr>';
  for (const e of ESPECIES) for (const v of VARIANTES) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<th>${e}<br><small>${v}</small></th>`;
    for (const p of POSES) {
      const td = document.createElement('td'), c = document.createElement('canvas');
      c.width = 128; c.height = 128; td.appendChild(c); tr.appendChild(td);
      // De atrás adelante: la espalda detrás del bicho, y luego cuello, cabeza y ojos.
      const capas = ['espalda', 'cuello', 'cabeza', 'ojos'].filter(r => puestos[r]).map(r => colocar(e, v, p, puestos[r]));
      celdas.push({ c, hoja: img(RUTA(e, v, p)), capas });
    }
    t.appendChild(tr);
  }
  todo.appendChild(t);
}

const parar = document.getElementById('parar'), foto = document.getElementById('foto');
const num = document.getElementById('num'), guias = document.getElementById('guias');
function pintar(t) {
  const i = parar.checked ? +foto.value : Math.floor(t / (1000 / 6)) % 6;
  num.textContent = i;
  for (const { c, hoja, capas } of celdas) {
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, 128, 128);
    const dibujar = (s) => {
      const im = img(s.png);
      if (!im.complete) return;
      g.save();
      g.translate(s.x + s.w / 2, s.y + s.h / 2);
      g.rotate(s.giro * Math.PI / 180);
      if (s.espejo) g.scale(-1, 1);
      g.drawImage(im, -s.w / 2, -s.h / 2, s.w, s.h);
      g.restore();
      if (guias.checked) { g.fillStyle = '#28C8E0'; g.fillRect(s.punto[0] - 1, s.punto[1] - 1, 2, 2); }
    };
    for (const capa of capas) if (capa[i] && capa[i].detras) dibujar(capa[i]);
    if (hoja.complete) g.drawImage(hoja, i * 128, 0, 128, 128, 0, 0, 128, 128);
    for (const capa of capas) if (capa[i] && !capa[i].detras) dibujar(capa[i]);
  }
  requestAnimationFrame(pintar);
}
requestAnimationFrame(pintar);
</script></body></html>
"""


def main():
    texto = open(ANCLAJES, encoding='utf-8').read()
    medidas = texto[texto.index('MedidasVariante>> = ') + len('MedidasVariante>> = '):].strip().rstrip(';')
    html = (HTML.replace('__MEDIDAS__', medidas)
            .replace('__DIBUJOS__', json.dumps(leer_dibujos()))
            .replace('__COMBOS__', json.dumps(COMBOS, ensure_ascii=False))
            .replace('__ESPECIES__', json.dumps(ESPECIES))
            .replace('__VARIANTES__', json.dumps(VARIANTES))
            .replace('__POSES__', json.dumps(POSES)))
    with open(os.path.join(AQUI, 'preview.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(html)
    print('preview.html')


if __name__ == '__main__':
    main()
