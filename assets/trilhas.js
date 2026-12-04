// Trilhas de placa: o menu do DGA Conversor 1.8.0 (cópia de trilhas.js do app, para a demonstração do site).
// Geometria pura (planejar, abrirSub, hit) recebe largura, altura e medidor de texto de fora,
// para rodar no node --test; o desenho no DOM usa exatamente os mesmos retângulos.
(function (raiz) {
  const CH = 34, GAP = 42, BASE = 18, STEP = 14, MINEV = 112, MARG = 14, DIAG = 84;
  const SH = 30, SUBGAP = 32, SUBX = 44, BUSX = 16;
  const CW_MIN = 168, CW_MAX = 240, SW_MIN = 124, ED = 8, CENTRO = 24;
  const RW = 168, RH = 52, RGAP = 14; // rótulo perto do cursor: espaço reservado por planejar
  const cl = (v, a, b) => Math.min(b, Math.max(a, v));

  const chipW = (g, larg) => cl(Math.ceil(larg(g.label, 13)) + 56 + (g.options.length > 1 ? 16 : 0), CW_MIN, CW_MAX);
  const subW = (g, larg) => cl(Math.max(...g.options.map(o => Math.ceil(larg(o.label, 12)) + 50)), SW_MIN, CW_MAX);
  // folga do hit: até 4 px, sem invadir o vizinho
  const folga = (passo, h) => (passo ? cl((passo - h) / 2, 0, 4) : 4);

  // k itens centrados em yc, dentro da tela; o passo encolhe se não couber
  function coluna(k, yc, passo, h, H) {
    const top = ED + h / 2, bot = H - ED - h / 2;
    const p = k > 1 ? Math.min(passo, (bot - top) / (k - 1)) : 0, span = (k - 1) * p;
    const cy = cl(yc, top + span / 2, Math.max(top + span / 2, bot - span / 2));
    return { p, ys: Array.from({ length: k }, (_, i) => cy + (i - (k - 1) / 2) * p) };
  }

  // rótulo embaixo do cursor (em cima, se não couber)
  function rotulo(O, W, H) {
    const x = cl(O.x - RW / 2, ED, W - ED - RW);
    const y = O.y + RGAP + RH + ED <= H ? O.y + RGAP : O.y - RGAP - RH;
    return { x, y, w: RW, h: RH };
  }

  // Um lado: tronco no cursor; cada grupo desce na vertical, faz o ramo a 45° (até DIAG px) e o trecho final reto.
  // Sem o limite, uma coluna empurrada para longe do cursor (canto da tela) esticava o ramo e saía da tela.
  // base = onde começam os ramos, depois do rótulo, para nenhuma trilha cruzá-lo.
  function ladoGeom(items, ids, s, O, H, larg, base) {
    const gs = ids.map(i => items[i]);
    const cw = Math.max(...gs.map(g => chipW(g, larg)));
    const comSub = gs.filter(g => g.options.length > 1);
    const sw = comSub.length ? Math.max(...comSub.map(g => subW(g, larg))) : 0;
    const { p, ys } = coluna(ids.length, O.y, GAP, CH, H);
    const pos = ids.map((id, i) => ({ id, y: ys[i], d: 0, bv: 0 }));
    pos.filter(q => Math.abs(q.y - O.y) > 1)
      .sort((a, b) => Math.abs(b.y - O.y) - Math.abs(a.y - O.y))
      .forEach((q, j) => { q.d = Math.abs(q.y - O.y); q.a = Math.min(q.d, DIAG); q.bv = base + j * STEP; });
    const eV = Math.max(MINEV, base + 24, ...pos.map(q => (q.bv ? q.bv + q.a + 24 : 0)));
    return { s, pos, eV, cw, sw, passo: p, ext: eV + cw + (sw ? SUBX + sw : 0) };
  }

  function planejar(items, O, W, H, larg) {
    const n = items.length, ids = [...Array(n).keys()], meio = Math.ceil(n / 2);
    const rot = rotulo(O, W, H);
    const plano = { O, W, H, rot, lados: [], chips: [], bus: n > 8 };
    if (!n) return plano;
    const base = s => Math.max(BASE, (s > 0 ? rot.x + rot.w - O.x : O.x - rot.x) + 10);
    const cabe = g => (g.s > 0 ? O.x + g.ext + MARG <= W : O.x - g.ext - MARG >= 0);
    const D = ladoGeom(items, ids.slice(0, meio), 1, O, H, larg, base(1));
    const E = n > meio ? ladoGeom(items, ids.slice(meio), -1, O, H, larg, base(-1)) : null;
    if (E && cabe(D) && cabe(E)) plano.lados = [D, E];
    else {
      // um lado só: o que cabe; se os dois cabem (ou nenhum), o de mais espaço
      const R = ladoGeom(items, ids, 1, O, H, larg, base(1)), L = ladoGeom(items, ids, -1, O, H, larg, base(-1));
      const maisR = W - O.x >= O.x;
      plano.lados = [cabe(R) && (maisR || !cabe(L)) ? R : cabe(L) ? L : maisR ? R : L];
    }
    for (const g of plano.lados) {
      const X = v => O.x + g.s * v;
      g.fim = g.pos.some(q => !q.bv) ? g.eV : Math.max(...g.pos.map(q => q.bv));
      for (const q of g.pos) {
        plano.chips[q.id] = {
          id: q.id, s: g.s, x: g.s > 0 ? X(g.eV) : X(g.eV) - g.cw, y: q.y - CH / 2, w: g.cw, h: CH, cy: q.y,
          folga: folga(g.passo, CH), bv: q.bv,
          pts: q.bv ? [[O.x, O.y], [X(q.bv), O.y], [X(q.bv), q.y + Math.sign(O.y - q.y) * q.a], [X(q.bv + q.a), q.y], [X(g.eV), q.y]]
            : [[O.x, O.y], [X(g.eV), q.y]],
        };
      }
    }
    return plano;
  }

  // sub-ramo do grupo ti, do lado de fora do chip, com corredor entre os dois
  function abrirSub(plano, items, ti, larg) {
    const c = plano.chips[ti], g = items[ti];
    if (!c || !g || g.options.length < 2) return null;
    const m = g.options.length, sw = subW(g, larg), s = c.s;
    const borda = s > 0 ? c.x + c.w : c.x;
    const x = cl(s > 0 ? borda + SUBX : borda - SUBX - sw, ED, plano.W - ED - sw);
    const perto = s > 0 ? x : x + sw, busX = perto - s * BUSX;
    const { p, ys } = coluna(m, c.cy, SUBGAP, SH, plano.H);
    const rects = ys.map((y, oi) => ({ oi, x, y: y - SH / 2, w: sw, h: SH, cy: y }));
    const y0 = Math.min(rects[0].y, c.y), y1 = Math.max(rects[m - 1].y + SH, c.y + c.h);
    return {
      ti, s, x, w: sw, folga: folga(p, SH), rects,
      linhas: [[[borda, c.cy], [busX, c.cy]], [[busX, ys[0]], [busX, ys[m - 1]]], ...ys.map(y => [[busX, y], [perto, y]])],
      corredor: { x: Math.min(borda, perto), y: y0, w: Math.abs(perto - borda), h: y1 - y0 },
    };
  }

  // zonas: center, opt, gomo (chip de grupo), gap ou out
  function hit(plano, sub, x, y) {
    if (!plano) return { zone: 'out' };
    const den = (r, fx, fy) => x >= r.x - fx && x <= r.x + r.w + fx && y >= r.y - fy && y <= r.y + r.h + fy;
    if (Math.hypot(x - plano.O.x, y - plano.O.y) <= CENTRO || den(plano.rot, 0, 0)) return { zone: 'center' };
    if (sub) for (const r of sub.rects) if (den(r, 4, sub.folga)) return { zone: 'opt', ti: sub.ti, oi: r.oi };
    for (const c of plano.chips) if (den(c, 4, c.folga)) return { zone: 'gomo', ti: c.id };
    if (sub && den(sub.corredor, 0, 0)) return { zone: 'gap' };
    return { zone: 'out' };
  }

  // ordem visual (de cima para baixo) para as setas
  const ordem = plano => plano.chips.slice().sort((a, b) => a.cy - b.cy || a.x - b.x).map(c => c.id);

  // ---------- desenho (só no navegador) ----------
  const NS = 'http://www.w3.org/2000/svg';
  const d3 = pts => 'M' + pts.map(q => q[0] + ' ' + q[1]).join(' L');
  const num = i => (i + 1) % 10;
  function svgEl(pai, tag, attrs) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    pai.appendChild(e);
    return e;
  }
  const linha = (svg, pts, cls, atraso) => {
    const p = svgEl(svg, 'path', { d: d3(pts), pathLength: 1, class: cls });
    if (atraso) p.style.transitionDelay = atraso + 'ms';
    return p;
  };
  const via = (svg, x, y) => svgEl(svg, 'rect', { x: x - 3, y: y - 3, width: 6, height: 6, class: 'tr-via' });
  function caixa(pai, cls, r, n, texto, seta, atraso) {
    const b = document.createElement('div');
    b.className = cls;
    Object.assign(b.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
    if (atraso) b.style.transitionDelay = atraso + 'ms';
    b.innerHTML = `<span class="n">${n}</span><span class="t"></span>${seta ? '<span class="seta">›</span>' : ''}`;
    b.querySelector('.t').textContent = texto;
    pai.appendChild(b);
    return b;
  }

  function desenhar(el, plano, items) {
    el.textContent = '';
    const svg = svgEl(el, 'svg', { class: 'tr-svg', 'aria-hidden': 'true' });
    const vis = { el, svg, chips: [], linhas: [], sub: null };
    const { O } = plano, n = plano.chips.length, passo = n > 1 ? Math.min(8, 80 / (n - 1)) : 0;
    if (plano.bus) for (const g of plano.lados) {
      linha(svg, [[O.x, O.y], [O.x + g.s * g.fim, O.y]], 'tr-linha grosso');
      for (const q of g.pos) if (q.bv) via(svg, O.x + g.s * q.bv, O.y);
    }
    plano.chips.forEach((c, k) => {
      const atraso = Math.round(k * passo), g = items[c.id];
      vis.linhas[c.id] = linha(svg, c.pts, 'tr-linha', atraso);
      via(svg, c.s > 0 ? c.x : c.x + c.w, c.cy);
      vis.chips[c.id] = caixa(el, 'tr-chip', c, num(c.id), g.label, g.options.length > 1, atraso);
    });
    const o = document.createElement('div');
    o.className = 'tr-origem';
    Object.assign(o.style, { left: O.x + 'px', top: O.y + 'px' });
    el.appendChild(o);
    return vis;
  }

  function desenharSub(vis, sub, g) {
    fecharSub(vis);
    const nos = sub.linhas.map(pts => linha(vis.svg, pts, 'tr-linha'));
    const els = sub.rects.map(r => caixa(vis.el, 'tr-chip tr-sub', r, num(r.oi), g.options[r.oi].label, false));
    vis.sub = { nos: nos.concat(els), els };
  }

  function fecharSub(vis) {
    if (!vis || !vis.sub) return;
    vis.sub.nos.forEach(n => n.remove());
    vis.sub = null;
  }

  function marcar(vis, ti, oi) {
    if (!vis) return;
    vis.chips.forEach((b, i) => b && b.classList.toggle('on', i === ti));
    vis.linhas.forEach((p, i) => p && p.classList.toggle('on', i === ti));
    if (vis.sub) vis.sub.els.forEach((b, i) => b.classList.toggle('on', i === oi));
  }

  // um pulso só (animation 1x), removido ao terminar
  function pulsar(vis, ti) {
    const p = vis && vis.linhas[ti];
    if (!p || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    const q = svgEl(vis.svg, 'path', { d: p.getAttribute('d'), pathLength: 1, class: 'tr-pulso' });
    q.addEventListener('animationend', () => q.remove(), { once: true });
  }

  const T = { planejar, abrirSub, hit, ordem, rotulo, ladoGeom, chipW, subW, desenhar, desenharSub, fecharSub, marcar, pulsar,
    K: { CH, GAP, SH, SUBGAP, ED, CENTRO } };
  if (typeof module === 'object' && module.exports) module.exports = T;
  else raiz.Trilhas = T;
})(typeof window === 'object' ? window : globalThis);
// Assinatura (não remover): PS-2026-12-04-ada0901986e5
