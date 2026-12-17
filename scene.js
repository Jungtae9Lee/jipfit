'use strict';
const catalog = {
  sofa: ['3인용 소파', 240, 95, 84],
  coffee: ['원형 소파 테이블', 90, 90, 37],
  armchair: ['라운지 체어', 86, 82, 80],
  rug: ['거실 러그', 260, 190, 1],
  plant: ['대형 화분', 72, 72, 160],
  lamp: ['플로어 램프', 48, 48, 162],
  tv: ['TV 거실장', 180, 42, 138],
  bed: ['퀸 침대', 160, 210, 105],
  wardrobe: ['옷장', 180, 60, 215],
  drawer: ['서랍장', 100, 45, 100],
  desk: ['책상', 140, 65, 124],
  chair: ['의자', 50, 54, 82],
  dining: ['4인 식탁', 150, 80, 78],
  fridge: ['양문형 냉장고', 90, 86, 185],
  crib: ['아기 침대', 130, 72, 95],
  custom: ['기타 가구', 100, 70, 80],
};
const clamp = (v, a, b) => Math.max(a, Math.min(v, b)),
  round = (v) => Math.round(v * 10) / 10;
function footprint(f) {
  return f.rot % 2 ? [f.d, f.w] : [f.w, f.d];
}
function bounds(f) {
  const [w, d] = footprint(f);
  return [f.x - w / 2, f.y - d / 2, f.x + w / 2, f.y + d / 2];
}
function constrain(f, r) {
  const [w, d] = footprint(f);
  f.x = w >= r.w ? r.w / 2 : clamp(f.x, w / 2, r.w - w / 2);
  f.y = d >= r.d ? r.d / 2 : clamp(f.y, d / 2, r.d - d / 2);
  return f;
}
function overlaps(a, b) {
  if (a.type === 'rug' || b.type === 'rug') return false;
  const [l, t, r, d] = bounds(a),
    [L, T, R, D] = bounds(b);
  return l < R - 0.001 && r > L + 0.001 && t < D - 0.001 && d > T + 0.001;
}
function warnings(f, r) {
  const [l, t, right, b] = bounds(f),
    list = [];
  if (l < -0.001 || t < -0.001 || right > r.w + 0.001 || b > r.d + 0.001) list.push('방 경계 초과');
  if (f.h > r.h) list.push('천장 높이 초과');
  for (const a of r.items) if (a.id !== f.id && overlaps(f, a)) list.push(a.name + '와 겹침');
  return list;
}
function autoPosition(f, r) {
  const [w, d] = footprint(f);
  const xs = new Set([r.w / 2, w / 2, r.w - w / 2]),
    ys = new Set([r.d / 2, d / 2, r.d - d / 2]);
  for (let g of r.items) {
    let [l, t, right, b] = bounds(g);
    for (let gap of [10, 0]) {
      xs.add(l - w / 2 - gap);
      xs.add(right + w / 2 + gap);
      ys.add(t - d / 2 - gap);
      ys.add(b + d / 2 + gap);
    }
  }
  let best = Infinity,
    pos;
  for (let x of xs)
    for (let y of ys) {
      if (x < w / 2 || y < d / 2 || x > r.w - w / 2 || y > r.d - d / 2) continue;
      let cost = Math.hypot(x - r.w / 2, y - r.d / 2);
      if (cost >= best || r.items.some((g) => g.id !== f.id && overlaps(g, { ...f, x, y }))) continue;
      best = cost;
      pos = { x, y };
    }
  return constrain(Object.assign(f, pos || { x: r.w / 2, y: r.d / 2 }), r);
}
const artCache = {};
function artwork(k, draw) {
  if (!artCache[k]) {
    const elt = document.createElement('canvas');
    elt.width = 960;
    elt.height = 960;
    const c = elt.getContext('2d');
    c.scale(2, 2);
    let seed = 1977;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    draw(c, random);
    artCache[k] = elt;
  }
  return artCache[k];
}
function wood(c, rand) {
  const shades = ['#e6c6a1', '#e6c4a0', '#dfbc94', '#eacaa7', '#edccaa', '#e3bf98', '#e9c7a0'];
  for (let y = 0; y < 480; y += 16) {
    for (let x = -Math.round(rand() * 110); x < 480; x += 120) {
      c.fillStyle = shades[Math.floor(rand() * shades.length)];
      c.fillRect(x, y, 120, 16);
      c.strokeStyle = '#885c3535';
      c.lineWidth = 0.48;
      c.strokeRect(x, y, 120, 16);
      for (let i = 0; i < 70; i++) {
        c.strokeStyle = i % 2 ? '#a4713430' : '#fff6d740';
        c.lineWidth = 0.2 + rand() * 0.62;
        let xx = x + rand() * 118,
          yy = y + rand() * 15;
        c.beginPath();
        c.moveTo(xx, yy);
        c.lineTo(Math.min(x + 119, xx + rand() * 68), yy + rand() * 0.5);
        c.stroke();
      }
    }
  }
}
function textile(c, rand) {
  c.fillStyle = '#f1e6cf';
  c.fillRect(0, 0, 480, 480);
  for (let i = 0; i < 480; i++) {
    c.fillStyle = i % 4 ? '#fff8e92c' : '#ae896325';
    c.fillRect(i, 0, 0.6, 480);
    c.fillStyle = i % 3 ? '#fff9ec35' : '#967a5824';
    c.fillRect(0, i, 480, 0.8);
  }
  for (let i = 0; i < 42000; i++) {
    c.fillStyle = i % 2 ? '#9f927d40' : '#fff8e980';
    c.fillRect(rand() * 480, rand() * 480, 1.2, 1.5);
  }
}
function landscape(c, rand) {
  const g = c.createLinearGradient(0, 0, 0, 480);
  g.addColorStop(0, '#b2d5e8');
  g.addColorStop(0.56, '#f6fcfb');
  g.addColorStop(1, '#c7d6cc');
  c.fillStyle = g;
  c.fillRect(0, 0, 480, 480);
  for (let i = 0; i < 25; i++) {
    let x = rand() * 500,
      y = 180 + rand() * 140;
    c.fillStyle = rand() > 0.5 ? '#e1ebeb' : '#d7e6e9';
    c.fillRect(x, y, 35, 300);
    c.fillStyle = '#bfd6df77';
    for (let j = 0; j < 12; j++) c.fillRect(x + 5, y + 18 * j + 5, 25, 5);
  }
  for (let i = 0; i < 40; i++) {
    let x = rand() * 480,
      y = 380 + rand() * 150 - 110 * Math.cos(x / 93);
    for (let j = 0; j < 130; j++) {
      c.fillStyle = ['#a1be83', '#dbe7af', '#bed097', '#7caa86', '#e6edcc'][Math.floor(rand() * 5)] + '77';
      c.beginPath();
      c.arc(x + rand() * 70 - 35, y + rand() * 140 - 70, rand() * 19, 0, 7);
      c.fill();
    }
  }
}
function grad(c, x, y, X, Y, ...cols) {
  const g = c.createLinearGradient(x, y, X, Y);
  cols.forEach((v, i) => g.addColorStop(i / (cols.length - 1), v));
  return g;
}
function walls(c, a, b, h, w, d, room) {
  function rect(x, y, w, h, fill) {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
  }
  function base(length, left) {
    c.save();
    c.transform(left ? -a : a, b, 0, 1, 0, -h);
    rect(
      0,
      0,
      length,
      h,
      left
        ? grad(c, 0, 0, length, h, '#dcd7cb', '#f2ecdd', '#fffdf4')
        : grad(c, 0, h, length, 0, '#c6c1b7', '#e8e4db', '#e7e4dc'),
    );
    rect(0, 0, 30, h, grad(c, 0, 0, 30, 0, '#6c5a442b', '#a3927500'));
    rect(0, h - 16, length, 16, grad(c, 0, h - 16, 0, h, '#887b6800', '#6e625521'));
    rect(0, h - 8, length, 8, left ? '#eee9dd' : '#f9f7ef');
    rect(0, h - 9, length, 1, '#bfb7a7');
    rect(0, h - 8, length, 1, '#fff');
    if (left && room.decor !== false && length > 175 && h > 100) {
      const side = Math.min(88, length * 0.25, h * 0.48);
      c.save();
      c.translate(length * 0.53 - side * 0.5, h * 0.16);
      rect(-3, 3, side + 4, side * 1.13, '#82684a50');
      rect(-1, 1, side, side * 1.13, '#785639');
      rect(0, 0, side, side * 1.12, '#ad8155');
      rect(2.4, 2.4, side - 4.8, side * 1.12 - 4.8, '#fffcf5');
      c.translate(side * 0.105, side * 0.11);
      c.scale(side * 0.79, side * 0.9);
      rect(0, 0, 1, 1, '#f4e7d4');
      c.fillStyle = '#cc7843';
      c.beginPath();
      c.arc(0.64, 0.3, 0.175, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#95ac94';
      c.beginPath();
      c.moveTo(0, 0.46);
      c.bezierCurveTo(0.45, 0.25, 0.6, 0.84, 1, 0.62);
      c.lineTo(1, 1);
      c.lineTo(0, 1);
      c.fill();
      c.fillStyle = '#396253';
      c.beginPath();
      c.moveTo(0, 0.78);
      c.bezierCurveTo(0.68, 0.79, 0.6, 0.53, 1, 0.47);
      c.lineTo(1, 1);
      c.lineTo(0, 1);
      c.fill();
      c.restore();
    } else if (!left && room.decor !== false && length > 165 && h > 80) {
      c.save();
      const ww = Math.min(length * 0.73, 365),
        hh = h * 0.79;
      c.translate((length - ww) / 2, h * 0.109);
      rect(-4, -5, ww + 8, hh + 10, '#fdfdfb');
      rect(0, 0, ww, hh, '#888d8a');
      c.drawImage(artwork('outside', landscape), 3, 3, ww - 4, hh - 4);
      rect(2, 2, ww - 3, hh - 3, grad(c, 0, 0, ww, hh, '#ffffff55', '#ffffff24', '#ffffffb5'));
      for (let t of [0, 0.29, 0.71, 1]) {
        let x = t * (ww - 5);
        rect(x, 0, 6, hh, '#ced4d2');
        rect(x + 2, 0, 4, hh, '#fff');
        rect(x + 6, 0, 3, hh, grad(c, x + 6, 0, x + 9, 0, '#7a817e55', '#7a817e00'));
      }
      rect(-4, hh + 2, ww + 8, 4, '#b7b4aa');
      rect(-7, hh - 2, ww + 11, 5, '#fefcf5');
      for (let x of [-8, ww - 31]) {
        rect(x - 2, -10, 42, hh + 25, grad(c, x - 2, 0, x + 40, 0, '#695c4e08', '#695c4e4c', '#695c4e15'));
        for (let i = 0; i < 5; i++) {
          let px = x + i * 7;
          rect(
            px,
            -12,
            8,
            hh + 20 + Math.sin(i) * 2,
            grad(c, px, 0, px + 8, 0, '#d0c9bbc9', '#faf8f1ed', '#f9f6ece5', '#d9d4c7dc'),
          );
        }
      }
      c.restore();
    }
    c.restore();
  }
  base(d, true);
  base(w, false);
}
const picCache = {};
function furniturePic(key, cb) {
  if (picCache[key]) return picCache[key];
  let img = new Image();
  picCache[key] = img;
  img.onload = () => {
    let mask = document.createElement('canvas');
    mask.width = img.width;
    mask.height = img.height;
    const cx = mask.getContext('2d');
    cx.drawImage(img, 0, 0);
    img.mask = cx.getImageData(0, 0, mask.width, mask.height).data;
    cb();
  };
  img.src = 'assets/' + key + '.webp';
  return img;
}
function gapGuides(f, room) {
  const [l, t, r, b] = bounds(f);
  let L = 0,
    T = 0,
    R = room.w,
    B = room.d;
  for (const g of room.items) {
    if (f === g || g.type === 'rug' || f.type === 'rug') continue;
    const [a, u, x, y] = bounds(g);
    if (y > t && u < b) {
      if (x <= l) L = Math.max(L, x);
      if (a >= r) R = Math.min(R, a);
    }
    if (x > l && a < r) {
      if (y <= t) T = Math.max(T, y);
      if (u >= b) B = Math.min(B, u);
    }
  }
  return [
    [L, f.y, l, f.y],
    [r, f.y, R, f.y],
    [f.x, T, f.x, t],
    [f.x, b, f.x, B],
  ];
}
function planRenderer(canvas, room, opt) {
  const c = canvas.getContext('2d');
  let hit = [],
    a,
    b,
    s,
    ox,
    oy,
    W,
    H,
    top;
  function redraw() {
    if (!canvas.isConnected) return;
    const ratio = Math.min(3, devicePixelRatio || 1);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    if (!W || !H) return;
    if (canvas.width !== Math.round(W * ratio) || canvas.height !== Math.round(H * ratio)) {
      canvas.width = Math.round(W * ratio);
      canvas.height = Math.round(H * ratio);
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, W, H);
    const { w, d } = room;
    top = opt.mode === 2;
    a = top ? 1 : 0.707107;
    b = top ? 1 : 0.366;
    const h = top ? 0 : Math.min((w + d) * 0.245, room.h * 0.73);
    const width = top ? w : (w + d) * a,
      height = top ? d : (w + d) * b + h;
    const small = W < 560;
    const pad = top ? (small ? 76 : 112) : small ? 46 : 88;
    const maxH = top ? H - (small ? 143 : 160) : H - (small ? 92 : 104);
    s = Math.max(0.02, Math.min((W - pad) / width, maxH / height)) * opt.zoom;
    ox = (W - width * s) / 2 + (top ? 0 : d * a * s) + opt.tx;
    oy = (H - height * s) / 2 + h * s + opt.ty - (top ? 0 : 5);
    if (top) ox -= 10;
    const point = (x, y, z = 0) => (top ? [x, y] : [a * (x - y), b * (x + y) - z]);
    const floor = () => c.transform(a, top ? 0 : b, top ? 0 : -a, b, 0, 0);
    function poly(pts, fill, line, l = 1) {
      c.beginPath();
      for (let [x, y] of pts) c.lineTo(x, y);
      c.closePath();
      if (fill) {
        c.fillStyle = fill;
        c.fill();
      }
      if (line) {
        c.lineWidth = l;
        c.strokeStyle = line;
        c.stroke();
      }
    }
    function plinth(points, z, fill) {
      poly(
        points.map(([x, y]) => point(x, y, z)),
        fill,
      );
    }
    c.save();
    c.translate(ox, oy);
    c.scale(s, s);
    let lip = Math.min(12, Math.min(w, d) * 0.04),
      p = top ? 0 : 13;
    c.save();
    c.shadowColor = '#2431283d';
    c.shadowBlur = 22 * ratio;
    c.shadowOffsetY = 12 * ratio;
    plinth(
      [
        [-lip, -lip],
        [w, -lip],
        [w, d],
        [-lip, d],
      ],
      -p,
      '#d6d3c9',
    );
    c.restore();
    if (!top) {
      poly(
        [point(-lip, d, h), point(0, d, h), point(0, d), point(w, d), point(w, d, -p), point(-lip, d, -p)],
        '#bba88e',
      );
      poly(
        [point(w, -lip, h), point(w, 0, h), point(w, 0), point(w, d), point(w, d, -p), point(w, -lip, -p)],
        '#ab9273',
      );
      plinth(
        [
          [-lip, -lip],
          [w, -lip],
          [w, 0],
          [0, 0],
          [0, d],
          [-lip, d],
        ],
        h,
        '#fffef8',
      );
      poly([point(-lip, d, h), point(0, d, h), point(0, d, -p), point(-lip, d, -p)], '#d9d4c8');
      poly([point(w, -lip, h), point(w, 0, h), point(w, 0, -p), point(w, -lip, -p)], '#c1bcb0');
      walls(c, a, b, h, w, d, room);
    } else {
      c.fillStyle = '#7f8584';
      c.fillRect(-lip, -lip, w + 2 * lip, d + 2 * lip);
    }
    c.save();
    floor();
    c.beginPath();
    c.rect(0, 0, w, d);
    c.clip();
    c.fillStyle = '#ecd1b1';
    c.fillRect(0, 0, w, d);
    const tile = clamp((w + d) * 0.63, 245, 720);
    for (let x = 0; x < w; x += tile)
      for (let y = 0; y < d; y += tile) c.drawImage(artwork('wood', wood), x, y, tile, tile);
    c.fillStyle = grad(c, 0, 0, w, d, '#3c281744', '#fff3d30e', '#fff6d040');
    c.fillRect(0, 0, w, d);
    for (let j of [12, 45]) {
      c.fillStyle = grad(c, 0, 0, j, 0, '#60412435', '#694c2e00');
      c.fillRect(0, 0, j, d);
      c.fillStyle = grad(c, 0, 0, 0, j, '#60412432', '#694c2e00');
      c.fillRect(0, 0, w, j);
    }
    if (!top && room.decor !== false) {
      for (let [x, y] of [
        [0.19, 0.355],
        [0.38, 0.63],
        [0.65, 0.82],
      ]) {
        poly(
          [
            [x * w, 17],
            [y * w, 17],
            [y * w - 105, d * 0.62],
            [x * w - 105, d * 0.62],
          ],
          grad(c, 0, 0, 0, d * 0.7, '#fffde7a0', '#fffde735'),
        );
      }
    }
    if (top || opt.drag) {
      c.strokeStyle = top ? '#62401b32' : '#916c4130';
      c.lineWidth = 0.8 / s;
      c.beginPath();
      let step = Math.min(w, d) < 250 ? 25 : 50;
      for (let i = step; i < w; i += step) {
        c.moveTo(i, 0);
        c.lineTo(i, d);
      }
      for (let i = step; i < d; i += step) {
        c.moveTo(0, i);
        c.lineTo(w, i);
      }
      c.stroke();
    }
    c.restore();
    hit = [];
    const order = room.items
      .slice()
      .sort(
        (u, v) =>
          (v.type === 'rug') - (u.type === 'rug') ||
          (top ? (u.id === opt.selected ? 1 : v.id === opt.selected ? -1 : 0) : u.x + u.y - v.x - v.y),
      );
    for (let f of order) {
      const [fw, fd] = footprint(f),
        [x, y] = point(f.x, f.y),
        rug = f.type === 'rug',
        sel = f.id === opt.selected,
        warning = warnings(f, room).length;
      const color = warning ? '#d25c34' : '#00826b';
      c.save();
      floor();
      c.translate(f.x, f.y);
      if (rug) {
        c.save();
        c.shadowBlur = 3 * ratio;
        c.shadowColor = '#66431d61';
        c.shadowOffsetY = 1;
        c.drawImage(artwork('rug', textile), -fw / 2, -fd / 2, fw, fd);
        c.restore();
        c.strokeStyle = '#bbab8b84';
        c.lineWidth = 1.9;
        c.strokeRect(-fw / 2 + 5, -fd / 2 + 5, fw - 10, fd - 10);
        c.lineWidth = 0.7;
        c.strokeRect(-fw / 2 + 8, -fd / 2 + 8, fw - 16, fd - 16);
        for (let i = 0; i < fd; i += 1.7)
          for (let dir of [-1, 1]) {
            c.fillStyle = '#e7d8bc';
            c.fillRect((dir * fw) / 2, -fd / 2 + i, dir * 3.3, 1.2);
          }
      } else {
        const round = ['plant', 'lamp', 'coffee'].includes(f.type),
          factor = round ? 0.77 : 1;
        for (let j of [0, 1]) {
          c.save();
          c.scale(factor, factor);
          c.shadowColor = j ? '#52321360' : '#41240949';
          c.shadowBlur = (j ? 6 : 19) * ratio * s;
          c.shadowOffsetY = (j ? 3 : 9) * s * ratio;
          c.shadowOffsetX = -s * ratio * 4;
          c.fillStyle = j ? '#40240039' : '#65411f21';
          c.beginPath();
          if (round) c.ellipse(0, 0, fw * 0.46, fd * 0.46, 0, 0, Math.PI * 2);
          else c.roundRect(-fw * 0.46, -fd * 0.46, fw * 0.92, fd * 0.92, 10);
          c.fill();
          c.restore();
        }
      }
      if (sel || warning) {
        c.fillStyle = color + '29';
        c.fillRect(-fw / 2, -fd / 2, fw, fd);
        c.strokeStyle = color;
        c.lineWidth = 2.4 / s;
        c.strokeRect(-fw / 2, -fd / 2, fw, fd);
      }
      c.restore();
      const item = { f };
      if (!rug) {
        const suffix = top ? 4 : ['plant', 'lamp'].includes(f.type) ? 0 : f.rot,
          key = f.type + suffix;
        const img = furniturePic(key, () => opt.invalidate()),
          sprite = SPRITES[key];
        if (img.naturalWidth && sprite) {
          c.save();
          c.translate(x, y);
          let [lx, ty, iw, ih] = sprite;
          if (top) {
            c.rotate((-f.rot * Math.PI) / 2);
            lx = -f.w / 2;
            ty = -f.d / 2;
            iw = f.w;
            ih = f.d;
          } else {
            const [, bw, bd, bh] = catalog[f.type],
              stretch = (f.w + f.d) / (bw + bd),
              sy = (b * (fw + fd) * 0.5 + 0.73 * f.h) / (0.4215 * (bw + bd) * 0.5 + 0.803 * bh);
            lx *= stretch;
            iw *= stretch;
            ty *= sy;
            ih *= sy;
            if (sel || warning) {
              c.shadowColor = color;
              c.shadowBlur = 5 * ratio;
            }
            Object.assign(item, { img, x: x + lx, y: y + ty, w: iw, h: ih });
          }
          c.drawImage(img, lx, ty, iw, ih);
          c.restore();
        }
      }
      hit.push(item);
      if (top && (sel || warning)) {
        c.strokeStyle = color;
        c.lineWidth = 2 / s;
        c.strokeRect(x - fw / 2, y - fd / 2, fw, fd);
      }
    }
    c.restore();
    function dim(from, to, value, n, sign) {
      const [x, y] = from,
        [X, Y] = to;
      c.save();
      c.translate(ox + x * s, oy + y * s);
      c.rotate(Math.atan2(Y - y, X - x));
      let len = Math.hypot(X - x, Y - y) * s;
      const off = sign * (top ? 24 : small ? 18 : 26);
      c.lineWidth = 1;
      c.strokeStyle = '#81918e';
      c.beginPath();
      for (let a of [0, len]) {
        c.moveTo(a, off - 4.5);
        c.lineTo(a, off + 4.5);
      }
      c.font = '600 ' + (small ? 12 : 14) + 'px Pretendard, sans-serif';
      const str = String(value) + ' cm',
        mw = c.measureText(str).width + 15;
      if (len > mw + 9) {
        c.moveTo(0, off);
        c.lineTo((len - mw) / 2, off);
        c.moveTo((len + mw) / 2, off);
        c.lineTo(len, off);
      }
      c.stroke();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#455650';
      c.shadowColor = '#fff';
      c.shadowBlur = 4;
      c.fillText(str, len / 2, off);
      c.restore();
    }
    if (opt.labels) {
      const active = room.items.find((f) => f.id === opt.selected);
      if (top && active && !warnings(active, room).length) {
        c.save();
        c.font = '650 ' + (small ? 11 : 13) + 'px Pretendard,sans-serif';
        c.textBaseline = 'middle';
        c.textAlign = 'center';
        c.lineWidth = 1.4;
        for (let [x1, y1, x2, y2] of gapGuides(active, room)) {
          let gap = round(Math.hypot(x1 - x2, y1 - y2));
          if (gap <= 0) continue;
          let X = ox + x1 * s,
            Y = oy + y1 * s,
            Q = ox + x2 * s,
            Z = oy + y2 * s;
          let label = gap + ' cm',
            tw = c.measureText(label).width + 10;
          let cx = (X + Q) / 2,
            cy = (Y + Z) / 2;
          c.strokeStyle = '#007b64';
          c.beginPath();
          c.moveTo(X, Y);
          c.lineTo(Q, Z);
          c.stroke();
          c.fillStyle = '#007b64';
          for (let [x, y] of [
            [X, Y],
            [Q, Z],
          ]) {
            c.beginPath();
            c.arc(x, y, 2.1, 0, 7);
            c.fill();
          }
          if (X === Q && gap * s < 21) cx += tw / 2 + 6;
          if (Y === Z && gap * s < tw + 4) cy -= 16;
          c.fillStyle = '#f5fffd';
          c.beginPath();
          c.roundRect(cx - tw / 2, cy - 10, tw, 20, 6);
          c.fill();
          c.fillStyle = '#006151';
          c.fillText(label, cx, cy + 1);
        }
        c.restore();
      }
      if (top && active) dim(point(0, 0), point(w, 0), w, 0, -1);
      else dim(point(0, d), point(w, d), w, 0, 1);
      if (top) dim(point(w, 0), point(w, d), d, 0, -1);
      else dim(point(w, d), point(w, 0), d, 0, 1);
    }
  }
  function coords(x, y) {
    const X = (x - ox) / s,
      Y = (y - oy) / s;
    return top ? [X, Y] : [(X / a + Y / b) / 2, (Y / b - X / a) / 2];
  }
  function pick(x, y) {
    let X = (x - ox) / s,
      Y = (y - oy) / s;
    let [u, v] = coords(x, y);
    for (let i = hit.length - 1; i >= 0; i--) {
      const q = hit[i];
      if (q.img?.mask) {
        let px = Math.floor(((X - q.x) / q.w) * q.img.width),
          py = Math.floor(((Y - q.y) / q.h) * q.img.height);
        if (
          px >= 0 &&
          py >= 0 &&
          px < q.img.width &&
          py < q.img.height &&
          q.img.mask[4 * (py * q.img.width + px) + 3] > 30
        )
          return q.f;
        if (q.f.id !== opt.selected) continue;
      }
      let [l, t, r, b] = bounds(q.f);
      if (u >= l && u <= r && v >= t && v <= b) return q.f;
    }
  }
  return { redraw, coords, pick };
}
