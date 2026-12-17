"""Genera preview.html: las cinco especies con los accesorios puestos.

Lee los anclajes medidos de src/components/anclajesMascota.ts y coloca los
dibujos con la misma cuenta que `colocar()` en accesoriosMascota.ts, así que
lo que se ve aquí es lo que pinta la app. Se abre con un servidor estático
desde la raíz del proyecto, o directamente con el navegador.

Uso:  python preview.py
"""
import json
import os

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(AQUI)))
ANCLAJES = os.path.join(RAIZ, 'src', 'components', 'anclajesMascota.ts')

# Las mismas que DIBUJOS en accesoriosMascota.ts (un test comprueba que
# cuadran con los PNG).
DIBUJOS = {
    'gafas_sol': {'ranura': 'ojos', 'frente': {'png': 'gafas_sol.png', 'tam': [28, 9], 'ancla': [14, 4.5]},
                  'perfil': {'png': 'gafas_sol_lado.png', 'tam': [16, 9], 'ancla': [12, 4.5]}},
    'gafas_meme': {'ranura': 'ojos', 'frente': {'png': 'gafas_meme.png', 'tam': [28, 7], 'ancla': [14, 3.5]},
                   'perfil': {'png': 'gafas_meme_lado.png', 'tam': [16, 7], 'ancla': [12, 3.5]}},
    'gorro_navidad': {'ranura': 'cabeza', 'apuntaDer': True,
                      'frente': {'png': 'gorro_navidad.png', 'tam': [32, 26], 'ancla': [15.5, 22]}},
}

COMBOS = [
    ('Gafas de sol', {'ojos': 'gafas_sol'}),
    ('Gorro de Navidad', {'cabeza': 'gorro_navidad'}),
    ('Gorro y gafas de sol', {'cabeza': 'gorro_navidad', 'ojos': 'gafas_sol'}),
    ('Gorro y gafas de meme', {'cabeza': 'gorro_navidad', 'ojos': 'gafas_meme'}),
]
ESPECIES = ['conejo', 'gatito', 'hamster', 'panda', 'rana']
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
  const u = 2 * (d.ranura === 'ojos' ? m.ojos : m.cabeza);
  const ax = (espejo ? dib.tam[0] - dib.ancla[0] : dib.ancla[0]) * u, ay = dib.ancla[1] * u;
  return hoja.f.map(f => {
    if (!f) return null;
    const p = d.ranura === 'ojos' ? (f[2] === null ? null : [f[2], f[3]]) : [f[0], f[1]];
    return p && { x: p[0] - ax, y: p[1] - ay, w: dib.tam[0] * u, h: dib.tam[1] * u, png: dib.png, espejo, punto: p };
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
      const capas = ['cabeza', 'ojos'].filter(r => puestos[r]).map(r => colocar(e, v, p, puestos[r]));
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
    if (hoja.complete) g.drawImage(hoja, i * 128, 0, 128, 128, 0, 0, 128, 128);
    for (const capa of capas) {
      const s = capa[i];
      if (!s) continue;
      const im = img(s.png);
      if (!im.complete) continue;
      g.save();
      if (s.espejo) { g.translate(s.x + s.w, s.y); g.scale(-1, 1); g.drawImage(im, 0, 0, s.w, s.h); }
      else g.drawImage(im, s.x, s.y, s.w, s.h);
      g.restore();
      if (guias.checked) { g.fillStyle = '#28C8E0'; g.fillRect(s.punto[0] - 1, s.punto[1] - 1, 2, 2); }
    }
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
            .replace('__DIBUJOS__', json.dumps(DIBUJOS))
            .replace('__COMBOS__', json.dumps(COMBOS, ensure_ascii=False))
            .replace('__ESPECIES__', json.dumps(ESPECIES))
            .replace('__VARIANTES__', json.dumps(VARIANTES))
            .replace('__POSES__', json.dumps(POSES)))
    with open(os.path.join(AQUI, 'preview.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(html)
    print('preview.html')


if __name__ == '__main__':
    main()
