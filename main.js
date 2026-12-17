'use strict';
const $ = (s) => document.querySelector(s),
  app = $('#app'),
  modal = $('#modal');
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const uid = () => crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now();
const num = (n) => Number(n).toLocaleString('ko-KR', { maximumFractionDigits: 1 });
const actions = (act, label, ic = '', cls = 'btn', attr = '') =>
  `<button type="button" class="${cls}" data-a="${act}" ${attr}>${ic ? ico(ic, 18) : ''}${label}</button>`;
const iconBtn = (act, ic, label, attr = '') =>
  `<button class="ib" type="button" data-a="${act}" aria-label="${label}" title="${label}" ${attr}>${ico(ic, 19)}</button>`;
const labelTag = (txt, cls = '') => `<span class="tag ${cls}">${esc(txt)}</span>`;
const dims = (f, all = true) => [f.w, f.d, ...(all ? [f.h] : [])].map(num).join(' × ') + ' cm';
const navigation = [
  ['plan', '공간 배치', 'box'],
  ['note', '실측 기록', 'ruler'],
  ['check', '임장 체크', 'clipboard-check'],
  ['compare', '매물 비교', 'columns-2'],
];
let data,
  db,
  nav = 'plan',
  r,
  p,
  renderer,
  ro,
  historyBack = [],
  historyFwd = [],
  deferredInstall,
  toastTimer;
let view = {
  mode: 3,
  zoom: 1,
  tx: 0,
  ty: 0,
  labels: true,
  selected: null,
  drag: false,
  invalidate: () => renderer?.redraw(),
};
function piece(type, x, y, rot = 0) {
  const [name, w, d, h] = catalog[type];
  return { type, x, y, rot, name, w, d, h, id: uid() };
}
function room(name, w, d, items = [], h = 240) {
  return { id: uid(), name, w, d, h, items, decor: true };
}
function sample() {
  let rooms = [
    room('거실', 480, 380, [
      piece('sofa', 60, 193, 1),
      piece('coffee', 208, 195),
      piece('armchair', 368, 133, 3),
      piece('rug', 199, 196, 1),
      piece('plant', 401, 308),
      piece('lamp', 45, 41),
    ]),
    room('안방', 380, 350, [
      piece('bed', 216, 126),
      piece('wardrobe', 34, 157, 1),
      piece('lamp', 335, 48),
      piece('rug', 217, 206),
    ]),
    room('주방', 370, 320, [
      piece('dining', 140, 160),
      piece('chair', 96, 87, 2),
      piece('chair', 180, 87, 2),
      piece('chair', 96, 235),
      piece('chair', 180, 235),
      piece('fridge', 310, 53),
    ]),
    room('작은방', 320, 300, [
      piece('desk', 96, 46),
      piece('chair', 98, 117, 2),
      piece('drawer', 285, 98, 3),
      piece('plant', 272, 246),
    ]),
  ];
  let home = {
    id: uid(),
    name: '한강뷰 아파트',
    example: true,
    area: 84.9,
    price: 92000,
    floor: '12층',
    memo: '',
    rooms,
    rid: rooms[0].id,
    notes: [
      ['거실 창가 폭', 325, 0],
      ['안방 붙박이장 옆 폭', 105, 1],
      ['냉장고 자리 폭', 96, 2],
    ].map(([name, cm, n]) => ({
      id: uid(),
      name,
      cm,
      rid: rooms[n].id,
      method: '직접 입력',
      memo: '',
      date: '',
    })),
  };
  return { version: 1, id: home.id, homes: [home] };
}
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
function connect() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('jipfit-pages-v1', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('data');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      db = req.result;
      let q = db.transaction('data').objectStore('data').get('state');
      q.onerror = () => reject(q.error);
      q.onsuccess = () => resolve(q.result);
    };
  });
}
let failed = false;
function save() {
  const error = () => {
    failed = true;
    toast('저장 공간을 확인하고 설정에서 기록을 백업해 주세요.');
    if ($('#saved')) $('#saved').innerHTML = '저장 실패';
  };
  try {
    if (db) {
      const tx = db.transaction('data', 'readwrite');
      tx.objectStore('data').put(data, 'state');
      tx.onabort = error;
    } else localStorage.setItem('jipfit-pages-local', JSON.stringify(data));
  } catch {
    error();
  }
}
async function photoURL(file) {
  if (!file) return '';
  let img = new Image(),
    url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    let scale = Math.min(1440 / Math.max(img.width, img.height), 1);
    let c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}
function sync() {
  p = data.homes.find((h) => h.id === data.id) || data.homes[0];
  data.id = p.id;
  r = p.rooms.find((t) => t.id === p.rid) || p.rooms[0];
  p.rid = r.id;
}
function resetView(clear = true) {
  Object.assign(view, { zoom: 1, tx: 0, ty: 0, selected: null, drag: false });
  if (clear) {
    historyBack = [];
    historyFwd = [];
  }
}
function swapPage(a) {
  if (nav !== a) {
    nav = a;
    resetView(false);
  }
  render();
  window.scrollTo(0, 0);
}
function header() {
  $('#navigation').innerHTML = navigation
    .map(
      ([id, label, icon]) =>
        `<button type="button" data-a="nav:${id}" ${nav === id ? 'class="active" aria-current="page"' : ''}>${ico(icon, 20)}${label}</button>`,
    )
    .join('');
  $('#tools').innerHTML =
    actions('ruler', 'AR 줄자', 'scan-line', 'btn primary ar') +
    iconBtn('settings', 'settings', '설정 및 백업');
}
function roomIcon(name) {
  return /거실|라운지/.test(name)
    ? 'sofa'
    : /주방|식당/.test(name)
      ? 'cooking-pot'
      : /안방|침실/.test(name)
        ? 'bed-double'
        : /아기|아이/.test(name)
          ? 'baby'
          : /욕실/.test(name)
            ? 'bath'
            : /서재|작은방/.test(name)
              ? 'lamp-desk'
              : 'door-open';
}
function rooms() {
  return `<div class="roomline"><div class="scrollrooms">${p.rooms.map((rm, i) => actions('room:' + i, esc(rm.name), roomIcon(rm.name), 'roomtab ' + (r === rm ? 'active' : ''))).join('')}${actions('addRoom', '공간 추가', 'plus', 'roomtab addroom')}</div>
 ${actions('editRoom', '공간 편집', 'pencil', 'editroom')}</div>`;
}
function render() {
  sync();
  ro?.disconnect();
  renderer = null;
  header();
  let left = `<div class="home-label"><button class="home-name" type="button" data-a="properties"><span>${esc(p.name)}</span>${ico('chevron-down', 22)}</button>${p.example ? labelTag('예시') : ''}</div>`;
  if (nav === 'compare') left = '<h1>매물 비교</h1>';
  else if (nav !== 'plan') left = `<h1>${nav === 'check' ? '임장 체크리스트' : '실측 기록'}</h1>${left}`;
  const tools =
    nav === 'compare'
      ? actions('addHome', '매물 추가', 'plus', 'btn primary')
      : nav === 'note'
        ? actions('newNote', '기록 추가', 'plus', 'btn primary')
        : nav === 'plan'
          ? `<span id="saved">${ico('check', 16)}${failed ? '저장 실패' : '자동 저장'}</span>${actions('download', '<span>배치도 저장</span>', 'download', 'btn save-plan', 'aria-label="배치도 저장"')}`
          : '';
  app.innerHTML = `<div class="pagehead ${nav}"><div class="titles">${left}</div><div class="pagebuttons row">${tools}</div></div><div id="content"></div>`;
  document.body.classList.remove('full-mode');
  if (nav === 'plan') plan();
  if (nav === 'check') renderChecklist($('#content'), p, save);
  if (nav === 'note') notes();
  if (nav === 'compare') compare();
  const tab = $('.roomtab.active');
  if (tab && tab.offsetLeft + tab.offsetWidth > tab.parentNode.clientWidth)
    tab.parentNode.scrollLeft = tab.offsetLeft - 18;
}
function plan() {
  $('#content').innerHTML =
    rooms() +
    `<div class="workspace"><section class="board card">
 <div id="stage">
 <canvas id="room" aria-label="${esc(r.name)} 가구 배치도. 가구를 누르고 드래그해 이동하세요."></canvas>
 <div class="view-controls controls"><div class="segment">${[3, 2].map((n) => actions('mode:' + n, n + 'D', n === 3 ? 'box' : 'grid-2x2', view.mode === n ? 'active' : '')).join('')}</div></div>
 <div class="edit-controls controls"><div class="floatbar" id="timeline"></div><div class="floatbar" id="enlarge">${iconBtn('full', 'maximize', '크게 보기')}</div></div>
 <div class="zoom-controls floatbar">${iconBtn('zoomOut', 'minus', '축소')}<button type="button" id="pct" data-a="reset" title="보기 초기화">100%</button>${iconBtn('zoomIn', 'plus', '확대')}</div>
 <div class="dim-controls floatbar"><button data-a="labels" type="button" class="dimtoggle">${ico('ruler', 17)} 치수 <span class="switch"></span></button></div>
 <div id="warning"></div><div id="selection"></div></div>
 <div class="underboard"><div class="spaced"><strong>${esc(r.name)}</strong><span class="sqm">${((r.w * r.d) / 10000).toFixed(1)}㎡</span></div>
 <span class="roomsize">${dims(r)}</span>${iconBtn('editRoom', 'pencil', '공간 치수 편집')}</div>
 </section>
 <aside class="card inventory"><div class="inv-title"><h2>배치한 가구 <span id="fcount"></span></h2>${actions('addPiece', '가구 추가', 'plus', 'btn primary compact')}</div><div id="inventory"></div><div id="result"></div></aside></div>`;
  const canvas = $('#room');
  renderer = planRenderer(canvas, r, view);
  ro = new ResizeObserver(renderer.redraw);
  ro.observe(canvas);
  hookDrag(canvas);
  updateBoard();
}
function getSelected() {
  return r.items.find((f) => f.id === view.selected);
}
function thumb(type) {
  return type === 'rug'
    ? '<span class="itempic"><span class="rugmini"></span></span>'
    : `<span class="itempic"><img draggable="false" alt="" src="assets/${type}${type === 'sofa' ? 1 : 0}.webp"></span>`;
}
function updateBoard() {
  if (!renderer) return;
  renderer.redraw();
  $('#pct').textContent = Math.round(view.zoom * 100) + '%';
  $('.dimtoggle').setAttribute('aria-pressed', view.labels);
  $('#timeline').innerHTML =
    iconBtn('undo', 'undo-2', '실행 취소', historyBack.length ? '' : 'disabled') +
    iconBtn('redo', 'redo-2', '다시 실행', historyFwd.length ? '' : 'disabled');
  $('#fcount').textContent = r.items.length;
  const selected = getSelected();
  let problem = 0;
  $('#inventory').innerHTML =
    r.items
      .map((f, i) => {
        const problems = warnings(f, r);
        if (problems.length) problem++;
        return `<div class="frow ${selected === f ? 'selected' : ''}"><button type="button" data-a="pick:${i}" class="fselect">${thumb(f.type)}<span class="fdata"><strong>${esc(f.name)}</strong><span>${dims(f)}</span></span>
  ${problems.length ? '<span class="bad" title="' + esc(problems.join(', ')) + '">' + ico('circle-alert', 19) + '</span>' : ''}</button>${iconBtn('options:' + i, 'ellipsis-vertical', esc(f.name) + ' 메뉴')}</div>`;
      })
      .join('') ||
    `<div class="empty">${ico('armchair', 40)}<b>가구를 배치해 보세요</b><p>가구를 추가하면 여기에 표시돼요.</p></div>`;
  $('#result').innerHTML = r.items.length
    ? `<button type="button" data-a="fit" class="fit ${problem ? 'error' : ''}">${ico(problem ? 'triangle-alert' : 'circle-check', 21)}<span>${problem ? problem + '개 가구의 배치를 확인하세요' : '모든 가구가 공간에 맞아요'}</span>${ico('chevron-right', 17)}</button>`
    : '';
  $('#warning').innerHTML = problem
    ? actions('fit', problem + '개 가구 배치 확인', 'circle-alert', 'warn-chip')
    : '';
  $('#selection').innerHTML = selected
    ? `<div class="selbar"><button data-a="editPiece" class="sel-text"><b>${esc(selected.name)}</b><small>${dims(selected, false)}</small></button>${iconBtn('rotate', 'rotate-cw', '90도 회전')}${iconBtn('editPiece', 'pencil', '가구 편집')}${iconBtn('deletePiece', 'trash-2', '가구 삭제')}${iconBtn('dismiss', 'x', '선택 해제')}</div>`
    : '';
  $('#stage').classList.toggle('selected', !!selected);
}
function snapshot() {
  return JSON.stringify(r.items);
}
function push(before = snapshot()) {
  if (historyBack.length > 39) historyBack.shift();
  historyBack.push(before);
  historyFwd = [];
}
function undo(reverse = false) {
  const from = reverse ? historyFwd : historyBack,
    to = reverse ? historyBack : historyFwd;
  if (!from.length) return;
  to.push(snapshot());
  r.items = JSON.parse(from.pop());
  view.selected = null;
  save();
  updateBoard();
}
function zoom(value) {
  const z = clamp(value, 0.55, 2.5);
  view.tx *= z / view.zoom;
  view.ty *= z / view.zoom;
  view.zoom = z;
  updateBoard();
}
function hookDrag(canvas) {
  const pointers = new Map();
  let active, dist, z, dragged;
  const loc = (e) => {
    let rc = canvas.getBoundingClientRect();
    return [e.clientX - rc.left, e.clientY - rc.top];
  };
  const gap = () => {
    let [u, v] = [...pointers.values()];
    return Math.hypot(u[0] - v[0], u[1] - v[1]);
  };
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, loc(e));
    if (pointers.size > 1) {
      if (active?.f && dragged) {
        push(active.before);
        save();
      }
      active = null;
      dist = gap();
      z = view.zoom;
      view.drag = false;
      return;
    }
    let [x, y] = loc(e),
      f = renderer.pick(x, y);
    let [u, v] = renderer.coords(x, y);
    active = { f, x, y, u, v, fx: f?.x, fy: f?.y, tx: view.tx, ty: view.ty, before: snapshot() };
    dragged = false;
    if (f) {
      view.selected = f.id;
      updateBoard();
    }
  };
  canvas.onpointermove = (e) => {
    const pos = loc(e);
    if (!pointers.has(e.pointerId)) {
      canvas.style.cursor = renderer.pick(...pos) ? 'grab' : view.zoom > 1 ? 'move' : 'default';
      return;
    }
    pointers.set(e.pointerId, pos);
    if (pointers.size > 1) {
      zoom((z * gap()) / Math.max(dist, 1));
      return;
    }
    if (!active) return;
    const [x, y] = pos,
      [u, v] = renderer.coords(x, y),
      d = active;
    if (!dragged && Math.hypot(x - d.x, y - d.y) < 4) return;
    dragged = true;
    if (d.f) {
      view.drag = true;
      d.f.x = Math.round(d.fx + u - d.u);
      d.f.y = Math.round(d.fy + v - d.v);
      constrain(d.f, r);
      canvas.style.cursor = 'grabbing';
    } else {
      view.tx = clamp(d.tx + x - d.x, -canvas.width * 0.21, canvas.width * 0.21);
      view.ty = clamp(d.ty + y - d.y, -canvas.height * 0.21, canvas.height * 0.21);
    }
    renderer.redraw();
  };
  const stop = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (active?.f && dragged && snapshot() !== active.before) {
      push(active.before);
      save();
    }
    if (active && !active.f && !dragged) view.selected = null;
    active = null;
    view.drag = false;
    updateBoard();
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = stop;
  canvas.onwheel = (e) => {
    if (Math.abs(e.deltaY) > 1 && (e.ctrlKey || $('#stage').classList.contains('full'))) {
      e.preventDefault();
      zoom(view.zoom * (e.deltaY > 0 ? 0.9 : 1.1));
    }
  };
}
function toggleFull() {
  const isFull = $('#stage').classList.toggle('full');
  document.body.classList.toggle('full-mode', isFull);
  $('#enlarge').innerHTML = iconBtn(
    'full',
    isFull ? 'minimize' : 'maximize',
    isFull ? '원래 크기로' : '크게 보기',
  );
}
function rotate() {
  let f = getSelected();
  if (!f) return;
  push();
  f.rot = (f.rot + 3) % 4;
  constrain(f, r);
  save();
  updateBoard();
}
function show(title, body, submit = '', handler, extra = '', wide = false) {
  modal.className = wide ? 'wide' : '';
  modal.innerHTML = `<form id="editor"><div class="modhead"><h2 id="modTitle">${title}</h2>${iconBtn('cancel', 'x', '닫기')}</div>
 <div id="fields">${body}<div role="alert" id="formError" hidden></div></div>
 ${submit ? `<div class="formactions">${extra}<button type="submit" class="btn primary">${submit}</button></div>` : ''}</form>`;
  $('#editor').onsubmit = (e) => {
    e.preventDefault();
    if (handler) handler(Object.fromEntries(new FormData(e.currentTarget)));
  };
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function formError(text) {
  $('#formError').hidden = false;
  $('#formError').textContent = text;
  $('#formError').scrollIntoView({ block: 'nearest' });
}
const field = (label, name, value = '', placeholder = '', attrs = '') =>
  `<label class="field">${label}<input name="${name}" value="${esc(value)}" placeholder="${esc(placeholder)}" maxlength="64" ${attrs}></label>`;
const areaField = (name, val, hint = '특이사항을 기록해 주세요') =>
  `<label class="field">메모<textarea maxlength="2400" name="${name}" rows="3" placeholder="${hint}">${esc(val)}</textarea></label>`;
const numberField = (label, key, val, min = 1, max = 3000, req = true) =>
  field(
    label,
    key,
    val,
    '',
    `type="number" min="${min}" max="${max}" step="0.1" inputmode="decimal" ${req ? 'required' : ''}`,
  );
const dimFields = (f, room = false) =>
  `<div class="inputs">${numberField('가로 (cm)', 'w', f.w, room ? 30 : 0.1)}${numberField(room ? '세로 (cm)' : '깊이 (cm)', 'd', f.d, room ? 30 : 0.1)}${numberField('높이 (cm)', 'h', f.h, room ? 30 : 0.1)}</div>`;
const hint = (s, cls = '') => `<div class="hint ${cls}">${ico('info', 17)}<div>${s}</div></div>`;
const menu = (key, icon, label, caption = '', extra = '', danger = '') =>
  `<button data-a="${key}" type="button" class="optrow ${danger}">${ico(icon, 21)}<span><b>${esc(label)}</b>${caption ? `<small>${esc(caption)}</small>` : ''}</span>${extra}</button>`;
function confirmAction(title, msg, ok, cb) {
  show(
    title,
    `<p class="confirm">${esc(msg)}</p>`,
    ok,
    () => {
      modal.close();
      cb();
    },
    actions('cancel', '취소'),
  );
  $('#editor [type="submit"]').className = 'btn deletebtn';
}
function selectHome(h) {
  data.id = h.id;
  sync();
  resetView();
  save();
  modal.close();
  if (nav === 'compare') nav = 'plan';
  render();
  window.scrollTo(0, 0);
}
function properties() {
  show(
    '내 매물',
    `<div class="home-list">${data.homes.map((h, i) => `<div class="row">${menu('switch:' + i, 'building-2', h.name + (h.example ? ' (예시)' : ''), [h.area ? h.area + '㎡' : '', h.floor, h.rooms.length + '개 공간'].filter(Boolean).join(' · '), h === p ? ico('check') : '')}${iconBtn('editHome:' + i, 'pencil', '매물 편집')}</div>`).join('')}</div>${actions('addHome', '매물 추가', 'plus', 'btn primary stretch')}`,
  );
}
function homeForm(h) {
  show(
    h ? '매물 편집' : '매물 추가',
    field('매물 이름', 'name', h?.name, '예) 신촌 한마음 102동', 'required') +
      `<div class="inputs pair">${numberField('희망 매매가 (만원)', 'price', h?.price || '', 0, 1e9, false)}${numberField('전용 면적 (㎡)', 'area', h?.area || '', 0.1, 1e5, false)}</div>` +
      field('층수', 'floor', h?.floor, '예) 12층 / 총 22층') +
      areaField('memo', h?.memo, '위치, 관리비, 입주 가능일 등') +
      (h
        ? ''
        : `<div class="divider"></div><h3>첫 공간</h3>${field('공간 이름', 'room', '거실', '', 'required')}${dimFields({ w: 400, d: 350, h: 240 }, true)}<p class="subtext">기본 치수는 실측 후에 바꿀 수 있어요.</p>`),
    h ? '저장' : '매물 만들기',
    (v) => {
      if (!v.name.trim() || (!h && !v.room.trim())) return formError('이름을 입력해 주세요.');
      const updates = {
        name: v.name.trim(),
        price: v.price === '' ? '' : +v.price,
        area: v.area === '' ? '' : +v.area,
        floor: v.floor.trim(),
        memo: v.memo,
      };
      if (h) {
        Object.assign(h, updates);
        modal.close();
        save();
        render();
        toast('매물 정보를 저장했어요');
      } else {
        let rm = room(v.room.trim(), +v.w, +v.d, [], +v.h);
        let home = { id: uid(), rooms: [rm], notes: [], rid: rm.id, ...updates };
        data.homes.unshift(home);
        nav = 'plan';
        selectHome(home);
        toast('새 매물을 만들었어요');
      }
    },
    h && data.homes.length > 1
      ? actions('deleteHome:' + data.homes.indexOf(h), '매물 삭제', 'trash-2', 'danger')
      : '',
  );
}
function roomForm(edit) {
  show(
    edit ? '공간 편집' : '공간 추가',
    field('공간 이름', 'name', edit ? r.name : '', '예) 아기방', 'required') +
      dimFields(edit ? r : { w: 350, d: 300, h: 240 }, true) +
      `<label class="tick"><input type="checkbox" name="decor" ${!edit || r.decor ? 'checked' : ''}>3D 배경에 창문과 액자 표시</label>` +
      hint('입력한 치수로 직사각형 공간을 만들어요. 창문과 액자는 장식이며 배치 판정에는 포함되지 않아요.'),
    edit ? '저장' : '공간 추가',
    (v) => {
      if (!v.name.trim()) return formError('공간 이름을 입력해 주세요.');
      const rm = edit ? r : room('', 0, 0);
      Object.assign(rm, { name: v.name.trim(), w: +v.w, d: +v.d, h: +v.h, decor: !!v.decor });
      rm.items.forEach((f) => constrain(f, rm));
      if (!edit) p.rooms.push(rm);
      p.rid = rm.id;
      modal.close();
      resetView();
      save();
      render();
      toast(edit ? '공간 정보를 저장했어요' : '공간을 추가했어요');
    },
    edit && p.rooms.length > 1 ? actions('deleteRoom', '공간 삭제', 'trash-2', 'danger') : '',
  );
}
function addPiece() {
  const inventory = [
    ...new Map(
      data.homes.flatMap((h) => h.rooms.flatMap((t) => t.items)).map((f) => [f.name + dims(f), f]),
    ).values(),
  ];
  const opt = (f, idx) =>
    `<button type="button" class="template" data-add="${idx}">${thumb(f.type)}<b>${esc(f.name)}</b><small>${dims(f, false)}</small></button>`;
  const all = Object.keys(catalog)
    .map((k) => piece(k, 0, 0))
    .concat(inventory);
  show(
    '가구 추가',
    `<div class="catalog">${all.slice(0, 16).map(opt).join('')}</div>${inventory.length ? '<h3>기존 가구 가져오기</h3><div class="catalog">' + inventory.map((f, i) => opt(f, i + 16)).join('') + '</div>' : ''}`,
    '',
    null,
    '',
    true,
  );
  modal
    .querySelectorAll('[data-add]')
    .forEach((b) => (b.onclick = () => pieceForm({ ...all[+b.dataset.add], id: uid() }, false)));
}
function pieceForm(f, editing) {
  const noteOptions = p.notes
    .map((m, i) => `<option value="${i}">${esc(m.name)} · ${num(m.cm)} cm</option>`)
    .join('');
  show(
    editing ? '가구 편집' : '가구 치수 입력',
    `<div class="row pre-name">${thumb(f.type)}${field('가구 이름', 'name', f.name, '가구 이름', 'required')}</div>${dimFields(f)}${noteOptions ? `<details class="use-note"><summary>실측 기록에서 치수 가져오기</summary><div class="fillrow"><select aria-label="실측 기록" id="useNote">${noteOptions}</select><select id="useDim" aria-label="적용할 치수"><option value="w">가로</option><option value="d">깊이</option><option value="h">높이</option></select>${actions('applyDim', '적용')}</div></details>` : ''}
 <div class="livefit" id="live"></div>${editing ? `<div class="inputs pair">${numberField('왼쪽 벽과 거리 (cm)', 'left', Math.max(0, round(bounds(f)[0])), 0)}${numberField('뒤쪽 벽과 거리 (cm)', 'back', Math.max(0, round(bounds(f)[1])), 0)}</div><p class="subtext">2D 도면 기준으로 벽에서 가구 모서리까지의 거리를 입력하세요. 벽을 넘으면 가장자리에 맞춰요.</p>` : ''}
 ${areaField('memo', f.memo, '제품명, 브랜드, 설치 여유 공간 등')}`,
    editing ? '저장' : '배치하기',
    (v) => {
      if (!v.name.trim()) return formError('가구 이름을 입력해 주세요.');
      push();
      Object.assign(f, { name: v.name.trim(), w: +v.w, d: +v.d, h: +v.h, memo: v.memo });
      if (editing) {
        const [ww, dd] = footprint(f);
        f.x = +v.left + ww / 2;
        f.y = +v.back + dd / 2;
        constrain(f, r);
      } else {
        autoPosition(f, r);
        r.items.push(f);
      }
      modal.close();
      view.selected = f.id;
      save();
      updateBoard();
      toast(
        warnings(f, r).length
          ? '배치 점검에서 주의 사항을 확인하세요'
          : editing
            ? '가구를 수정했어요'
            : '가구를 배치했어요',
      );
    },
    editing ? actions('deletePiece', '삭제', 'trash-2', 'danger') : actions('addPiece', '목록'),
  );
  const form = $('#editor');
  form.oninput = () => {
    let v = Object.fromEntries(new FormData(form)),
      w = +v.w,
      d = +v.d,
      h = +v.h;
    if (!w || !d || !h) {
      $('#live').textContent = '가구 치수를 입력하세요';
      return;
    }
    let test = { ...f, w, d, h },
      [fw, fd] = footprint(test);
    if (editing) {
      test.x = +v.left + fw / 2;
      test.y = +v.back + fd / 2;
      constrain(test, r);
    } else autoPosition(test, r);
    let msg = '';
    if (h > r.h) msg += '높이가 ' + num(h - r.h) + ' cm 초과해요. ';
    if (fw > r.w || fd > r.d)
      msg += fw <= r.d && fd <= r.w ? '90° 돌리면 방 안에 들어가요.' : '가구가 방보다 커요.';
    else if (r.items.some((g) => g.id !== test.id && overlaps(g, test)))
      msg += '다른 가구와 겹쳐서 위치 조정이 필요해요.';
    $('#live').classList.toggle('error', !!msg);
    $('#live').innerHTML =
      ico(msg ? 'circle-alert' : 'circle-check', 18) + (msg || esc(r.name) + '에 배치할 수 있어요');
  };
  form.oninput();
}
function fit() {
  const rows = r.items
    .map((f) => {
      let errs = warnings(f, r);
      return `<button class="fitrow" type="button" data-a="showPiece:${r.items.indexOf(f)}">${thumb(f.type)}<span><b>${esc(f.name)}</b><small class="${errs.length ? 'bad' : ''}">${errs.length ? esc(errs.join(' · ')) : '배치 가능 · 천장까지 ' + num(r.h - f.h) + ' cm'}</small></span>${ico('chevron-right', 18)}</button>`;
    })
    .join('');
  show(
    '배치 점검',
    `<strong>${esc(r.name)} · ${dims(r)}</strong><div class="fitlist">${rows}</div>${hint('직사각형 바닥 면적과 높이, 가구끼리의 겹침을 계산해요. 러그는 겹쳐도 돼요. 3D 모형은 참고용이며 정확한 바닥 면적은 2D에서 확인하세요. 문 여닫는 공간과 반입 경로는 따로 재 주세요.')}${actions('gaps', '설치 공간과 치수 비교', 'ruler', 'btn primary stretch')}${actions('to2D', '2D 배치도 보기', 'grid-2x2', 'btn stretch')}`,
  );
}
function notes() {
  const list = p.notes.map((m, i) => ({ m, i })).filter(({ m }) => m.rid === r.id);
  $('#content').innerHTML =
    rooms() +
    `<section class="card note-size"><div class="row">${ico('ruler', 23)}<b>${esc(r.name)}</b><span>${dims(r)}</span>${iconBtn('editRoom', 'pencil', '공간 치수 편집')}</div><div class="note-actions">${actions('gaps', '가구 맞춤 확인', 'ruler', 'btn')}${actions('ruler', '길이 측정', 'scan-line', 'btn')}</div></section>
 <div class="notelist">${list.map(({ m, i }) => `<article class="notecard card"><button class="note-click" data-a="note:${i}">${m.photo ? `<img class="photo" src="${m.photo}" alt="실측 사진">` : ''}<div class="noteinfo"><div class="row">${labelTag(m.method)}<small>${esc(m.date)}</small></div><h3>${esc(m.name)}</h3><strong>${num(m.cm)} cm</strong><p>${esc(m.memo)}</p></div></button>${actions('measureGap:' + i, '이 길이와 가구 비교', 'ruler', 'note-compare')}</article>`).join('') || `<div class="empty card">${ico('ruler', 38)}<b>아직 실측 기록이 없어요</b><p>문 폭이나 가구를 둘 자리를 재고 사진과 함께 남겨 보세요.</p>${actions('newNote', '기록 추가', 'plus', 'btn')}</div>`}</div>`;
}
function ruler() {
  startRuler({
    onResult: (cm, method, photo) => noteForm({ cm, method, photo }),
    onManual: () => noteForm(),
  });
}
function noteForm(m = {}) {
  const old = !!m.id;
  let photo = m.photo || '';
  const roomOptions = p.rooms
    .map(
      (t, i) => `<option value="${i}" ${t.id === (m.rid || r.id) ? 'selected' : ''}>${esc(t.name)}</option>`,
    )
    .join('');
  show(
    old ? '실측 기록 편집' : '실측 기록 추가',
    `<div class="row">${labelTag(m.method || '직접 입력', 'green')}${old ? '' : actions('remeasure', '다시 측정', 'scan-line', 'inline-btn')}</div>
 ${field('측정한 곳', 'name', m.name, '예) 현관문 통과 폭', 'required')}
 <div class="inputs pair"><label class="field">공간<select name="rm">${roomOptions}</select></label>${numberField('길이 (cm)', 'cm', m.cm || '', 0.1, 100000)}</div>
 <label class="field">치수 반영<select name="target"><option value="">기록만 저장</option><option value="w">공간 가로에 적용</option><option value="d">공간 세로에 적용</option><option value="h">천장 높이에 적용</option></select></label>
 <div id="photoPrev"></div><input id="addPhoto" accept="image/*" type="file" hidden>
 ${areaField('memo', m.memo, '설치 시 주의할 점이나 치수를 적어 두세요.')}
 ${hint('AR과 사진으로 측정한 길이는 오차가 있을 수 있어요. 가구 주문 전 줄자로 다시 확인하세요.')}`,
    '저장',
    (v) => {
      const rm = p.rooms[+v.rm];
      if (!v.name.trim()) return formError('측정한 곳을 입력해 주세요.');
      if (v.target && (+v.cm < 30 || +v.cm > 3000))
        return formError('공간 치수는 30~3,000 cm 사이만 적용할 수 있어요.');
      const method = m.method && +v.cm === m.cm ? m.method : '직접 입력';
      Object.assign(m, {
        id: m.id || uid(),
        method,
        cm: +v.cm,
        photo,
        name: v.name.trim(),
        memo: v.memo,
        rid: rm.id,
        date: new Date().toLocaleDateString('ko-KR'),
      });
      if (!old) p.notes.unshift(m);
      if (v.target) {
        rm[v.target] = +v.cm;
        rm.items.forEach((f) => constrain(f, rm));
      }
      if (v.target || p.rid !== rm.id) resetView();
      p.rid = rm.id;
      modal.close();
      save();
      if (nav === 'compare' || nav === 'check' || !v.target) nav = 'note';
      render();
      toast(v.target ? '실측값을 공간에 반영했어요' : '실측 기록을 저장했어요');
    },
    old ? actions('deleteNote:' + p.notes.indexOf(m), '삭제', 'trash-2', 'danger') : '',
  );
  const display = () => {
    $('#photoPrev').innerHTML = photo
      ? `<img src="${photo}" alt="측정 사진"><div class="row"><button type="button" id="viewPhoto">확대</button><button type="button" id="rmPhoto">사진 삭제</button></div>`
      : `<label for="addPhoto" class="upload">${ico('camera')} 사진 촬영 또는 첨부</label>`;
    if (photo) {
      $('#rmPhoto').onclick = () => {
        photo = '';
        display();
      };
      $('#viewPhoto').onclick = () => {
        $('#photoPrev').classList.toggle('large');
        $('#viewPhoto').textContent = $('#photoPrev').classList.contains('large') ? '축소' : '확대';
      };
    }
  };
  display();
  const file = $('#addPhoto'),
    submit = $('#editor [type="submit"]');
  file.onchange = async () => {
    if (!file.files.length) return;
    submit.disabled = true;
    try {
      photo = await photoURL(file.files[0]);
      if (file.isConnected) display();
    } catch {
      formError('사진을 읽지 못했어요. 다른 사진을 골라 주세요.');
    } finally {
      file.value = '';
      submit.disabled = false;
    }
  };
}
function money(n) {
  return n === '' || n == null
    ? '미입력'
    : [n >= 10000 ? Math.floor(n / 10000) + '억' : '', n % 10000 ? num(n % 10000) + '만' : '']
        .filter(Boolean)
        .join(' ') + (n === 0 ? '0원' : '원');
}
function compare() {
  const hs = data.homes;
  const cols = hs.map((h) => {
    let stats = checkStats(h),
      all = h.rooms.flatMap((r) => r.items),
      bad = h.rooms.reduce((n, r) => n + r.items.filter((f) => warnings(f, r).length).length, 0);
    return [
      money(h.price),
      h.area ? num(h.area) + '㎡ (약 ' + num(h.area / 3.305785) + '평)' : '미입력',
      h.floor || '미입력',
      h.rooms.map((r) => r.name + '  ' + dims(r, false)).join('\n'),
      h.notes.length + '건',
      all.length
        ? bad
          ? '배치 확인 필요 ' + bad + '개'
          : all.length + '개 모두 배치 가능'
        : '배치 내역 없음',
      stats.done + ' / ' + stats.total + '개 확인',
      stats.issues ? stats.issueTitles.join('\n') : '주의 표시 없음',
      h.memo || '—',
    ];
  });

  $('#content').innerHTML =
    `<div class="compare card"><table><thead><tr><th>매물 정보</th>${hs.map((h, i) => `<th><div class="row"><button data-a="switch:${i}">${esc(h.name)} ${h.example ? labelTag('예시') : ''}</button>${iconBtn('editHome:' + i, 'pencil', '매물 정보 편집')}</div></th>`).join('')}</tr></thead>
 <tbody>${['매매 희망가', '전용 면적', '층수', '공간별 가로 × 세로', '실측 기록', '가구 배치', '임장 체크', '주의 항목', '메모'].map((k, i) => `<tr><th>${k}</th>${cols.map((c) => `<td>${esc(c[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${hs.length === 1 ? `<div class="comparehelp">비교할 집을 추가하고 실측 결과와 주의 항목을 나란히 확인하세요. ${actions('addHome', '매물 추가', 'plus', 'btn')}</div>` : ''}`;
}
function settings() {
  show(
    '설정 및 데이터',
    `<div class="menu-list">${menu('properties', 'building-2', '내 매물 관리', '매물을 추가하거나 정보를 수정해요.')}${menu('install', 'smartphone', '홈 화면에 추가', '앱 아이콘으로 바로 열 수 있어요.')}${menu('backup', 'download', '전체 기록 백업', '사진을 포함한 모든 매물을 파일로 저장해요.')}${menu('restore', 'upload', '백업 불러오기', '다른 기기에서 만든 기록도 불러올 수 있어요.')}${menu('help', 'info', '집핏 사용법', '치수와 배치 결과를 확인하는 방법')}</div>${hint('기록과 사진은 이 기기의 현재 브라우저에 저장돼요. 브라우저 데이터를 삭제하거나 기기를 바꾸기 전에 백업해 주세요.')}<input id="restoreFile" type="file" hidden accept=".json,application/json">`,
  );
  $('#restoreFile').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const imported = JSON.parse(await file.text());
      validate(imported);
      confirmAction(
        '기록을 불러올까요?',
        imported.homes.length + '개 매물을 현재 목록에 복사해요. 같은 매물이 있으면 사본이 생겨요.',
        '불러오기',
        () => {
          for (let h of imported.homes) h.id = uid();
          data.homes.unshift(...imported.homes);
          selectHome(data.homes[0]);
          toast('백업한 기록을 불러왔어요');
        },
      );
    } catch {
      formError('올바른 집핏 백업 파일을 선택해 주세요.');
    }
    e.target.value = '';
  };
}
function validate(o) {
  const require = (v) => {
    if (!v) throw Error('형식 오류');
  };
  const id = (v) => typeof v === 'string' && /^[a-z0-9_-]{1,100}$/i.test(v);
  const size = (v) => typeof v === 'number' && v > 0 && v <= 3000;
  const name = (v) => typeof v === 'string' && v.length < 500;
  require(o?.version === 1 && Array.isArray(o.homes) && o.homes.length > 0 && o.homes.length < 500);
  for (const h of o.homes) {
    require(Array.isArray(h.rooms) && h.rooms.length && name(h.name) && Array.isArray(h.notes));
    for (let rm of h.rooms) {
      require(
        id(rm.id) &&
          name(rm.name) &&
          [rm.w, rm.d, rm.h].every((v) => size(v) && v >= 30) &&
          Array.isArray(rm.items),
      );
      for (let f of rm.items) {
        require(
          id(f.id) &&
            Object.hasOwn(catalog, f.type) &&
            name(f.type) &&
            name(f.name) &&
            [0, 1, 2, 3].includes(f.rot) &&
            [f.w, f.d, f.h].every(size) &&
            [f.x, f.y].every(Number.isFinite),
        );
        constrain(f, rm);
      }
    }
    for (let m of h.notes)
      require(
        id(m.id) &&
          name(m.name) &&
          typeof m.cm === 'number' &&
          (!m.photo ||
            (typeof m.photo === 'string' &&
              /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(m.photo))),
      );
  }
}
function downloadFile(filename, blob) {
  const u = URL.createObjectURL(blob),
    link = document.createElement('a');
  link.href = u;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(u), 30000);
}
async function saveImage() {
  const surface = $('#room'),
    origin = r;
  if (!surface) return;
  const canvas = document.createElement('canvas');
  canvas.style = 'width:1050px;height:770px;position:fixed;left:-2000px;top:0;pointer-events:none';
  document.body.append(canvas);
  const output = planRenderer(canvas, r, {
    ...view,
    labels: true,
    selected: null,
    zoom: 1,
    tx: 0,
    ty: 0,
    invalidate: () => {},
  });
  output.redraw();
  await Promise.allSettled(Object.values(picCache).map((i) => i.decode()));
  output.redraw();
  const file = document.createElement('canvas');
  file.width = 2100;
  file.height = 1860 + Math.ceil(origin.items.length / 2) * 80;
  let c = file.getContext('2d');
  c.scale(2, 2);
  c.fillStyle = 'white';
  c.fillRect(0, 0, file.width, file.height);
  c.fillStyle = '#122320';
  c.font = '700 29px Pretendard';
  c.fillText(p.name + '  ·  ' + origin.name, 42, 57, 700);
  c.font = '600 19px Pretendard';
  c.fillStyle = '#087c69';
  c.textAlign = 'right';
  c.fillText(dims(origin), 1008, 57);
  c.textAlign = 'left';
  c.drawImage(canvas, 0, 82, 1050, 770);
  canvas.remove();
  origin.items.forEach((f, i) => {
    c.fillStyle = warnings(f, origin).length ? '#a14c2b' : '#1d302a';
    c.fillText(
      f.name + '   ' + dims(f) + (warnings(f, origin).length ? '  ·  확인 필요' : ''),
      42 + (i % 2) * 490,
      866 + Math.floor(i / 2) * 40,
      471,
    );
  });
  c.font = '500 15px Pretendard';
  c.fillStyle = '#697d79';
  c.fillText(
    '집핏   |   가로 × 깊이 × 높이  ·  실제 설치 전 치수와 반입 경로를 확인해 주세요.',
    42,
    file.height / 2 - 25,
  );
  file.toBlob((b) =>
    b ? downloadFile('집핏_' + p.name + '_' + origin.name + '.png', b) : toast('이미지 저장에 실패했어요'),
  );
}
function furnitureOptions(i) {
  const f = r.items[i];
  view.selected = f.id;
  updateBoard();
  show(
    esc(f.name),
    `<div class="row summary-piece">${thumb(f.type)}<div><b>${dims(f)}</b><p>${esc(f.memo) || '가로 × 깊이 × 높이'}</p></div></div><div class="menu-list">${menu('editPiece', 'pencil', '치수 및 위치 편집')}${menu('gaps', 'ruler', '설치 공간과 치수 비교')}${menu('rotate', 'rotate-cw', '90° 회전')}${menu('duplicate', 'copy', '가구 복제')}${menu('deletePiece', 'trash-2', '삭제', '', '', 'danger')}</div>`,
  );
}
function act(route) {
  const [key, arg] = route.split(':'),
    i = +arg,
    f = getSelected();
  switch (key) {
    case 'home':
    case 'nav':
      return swapPage(arg || 'plan');
    case 'cancel':
      return modal.close();
    case 'ruler':
    case 'remeasure':
      modal.close();
      return ruler();
    case 'properties':
      return properties();
    case 'switch':
      return selectHome(data.homes[i]);
    case 'addHome':
      return homeForm();
    case 'editHome':
      return homeForm(data.homes[i]);
    case 'deleteHome':
      return confirmAction(
        '매물 삭제',
        '이 매물에 저장한 공간과 기록, 사진까지 모두 삭제할까요?',
        '삭제',
        () => {
          data.homes.splice(i, 1);
          sync();
          resetView();
          save();
          render();
        },
      );
    case 'room':
      p.rid = p.rooms[i].id;
      resetView();
      save();
      return render();
    case 'editRoom':
      return roomForm(true);
    case 'addRoom':
      return roomForm(false);
    case 'deleteRoom':
      return confirmAction(
        '공간 삭제',
        r.name + '에 저장한 가구와 실측 기록이 모두 삭제돼요.',
        '삭제',
        () => {
          p.rooms = p.rooms.filter((x) => x !== r);
          p.rid = p.rooms[0].id;
          p.notes = p.notes.filter((m) => m.rid !== r.id);
          resetView();
          save();
          render();
        },
      );
    case 'download':
      return saveImage();
    case 'mode':
    case 'to2D': {
      const full = !!$('#stage.full');
      modal.close();
      view.mode = i || 2;
      resetView(false);
      render();
      if (full) toggleFull();
      return;
    }
    case 'full':
      return toggleFull();
    case 'zoomIn':
      return zoom(view.zoom + 0.15);
    case 'zoomOut':
      return zoom(view.zoom - 0.15);
    case 'reset':
      resetView(false);
      return updateBoard();
    case 'labels':
      view.labels = !view.labels;
      return updateBoard();
    case 'undo':
      return undo();
    case 'redo':
      return undo(true);
    case 'fit':
      return fit();
    case 'gaps':
      return gaps();
    case 'showPiece':
      modal.close();
      view.selected = r.items[i].id;
      updateBoard();
      return pieceForm(getSelected(), true);
    case 'options':
      return furnitureOptions(i);
    case 'addPiece':
      return addPiece();
    case 'editPiece':
      return f && pieceForm(f, true);
    case 'duplicate':
      modal.close();
      if (f) {
        push();
        const copy = { ...f, name: f.name.substring(0, 60) + ' 복사', id: uid() };
        autoPosition(copy, r);
        r.items.push(copy);
        view.selected = copy.id;
        save();
        updateBoard();
      }
      return;
    case 'applyDim':
      $('#editor').elements.namedItem($('#useDim').value).value = p.notes[+$('#useNote').value].cm;
      return $('#editor').oninput();
    case 'rotate':
      modal.close();
      return rotate();
    case 'deletePiece':
      if (f)
        return confirmAction('가구 삭제', f.name + '을 배치도에서 삭제할까요?', '삭제', () => {
          push();
          r.items = r.items.filter((t) => t !== f);
          view.selected = null;
          save();
          updateBoard();
        });
      return;
    case 'pick':
      view.selected = view.selected === r.items[i].id ? null : r.items[i].id;
      updateBoard();
      if (view.selected && innerWidth < 900)
        $('#stage').scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    case 'dismiss':
      view.selected = null;
      return updateBoard();
    case 'newNote':
      return noteForm();
    case 'measureGap':
      return gaps(p.notes[i]);
    case 'note':
      return noteForm(p.notes[i]);
    case 'deleteNote':
      return confirmAction(
        '실측 기록 삭제',
        '사진과 실측 기록을 삭제할까요? 반영한 공간 치수는 그대로 유지돼요.',
        '삭제',
        () => {
          p.notes.splice(i, 1);
          save();
          render();
        },
      );
    case 'settings':
      return settings();
    case 'help':
      return show(
        '집핏 사용법',
        `<div class="guide"><h3>내 매물 시작하기</h3><p>화면 위 매물 이름을 누르고 매물 추가를 선택하세요. 새 집에 방을 추가하고 가로, 세로, 높이를 입력하세요.</p><h3>실측과 가구 배치</h3><p>AR 줄자로 잰 값을 저장할 때 공간 치수에 반영하거나, 가구 편집에서 실측값을 가져오세요. 가구는 손가락으로 끌어 옮기고 누른 뒤 회전하거나 편집해요. 두 손가락으로 화면을 확대할 수 있어요.</p><h3>도면 읽기</h3><p>2D에서 치수를 켜고 가구를 선택하면 주변 가구나 벽과의 간격을 볼 수 있어요. 3D의 모형과 창문은 이해를 돕기 위한 예시예요. 배치 점검은 가구의 외곽 사각형과 천장 높이를 기준으로 해요. 반입 동선, 문 열림, 콘센트, 여유 공간은 현장에서 별도로 확인하세요.</p></div>`,
      );
    case 'install':
      if (deferredInstall) {
        deferredInstall.prompt();
        deferredInstall = null;
        modal.close();
        return;
      }
      return show(
        '홈 화면에 추가',
        `<div class="guide"><h3>갤럭시 · Android</h3><p>Chrome에서 집핏 링크를 열고 오른쪽 위 메뉴에서 ‘홈 화면에 추가’ 또는 ‘앱 설치’를 선택하세요.</p><h3>iPhone</h3><p>Safari로 링크를 열고 공유 메뉴에서 ‘홈 화면에 추가’를 선택하세요.</p>${hint('처음에는 인터넷에 연결해 열어 주세요. AR은 기기와 브라우저 지원 여부에 따라 사용할 수 있어요.')}</div>`,
      );
    case 'backup':
      downloadFile(
        '집핏_기록_' + new Date().toLocaleDateString('sv-SE') + '.json',
        new Blob([JSON.stringify(data)], { type: 'application/json' }),
      );
      modal.close();
      return;
    case 'restore':
      return $('#restoreFile').click();
  }
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-a]');
  if (btn && !btn.disabled) act(btn.dataset.a);
});
modal.addEventListener('click', (e) => {
  if (e.target === modal) {
    let b = modal.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) modal.close();
  }
});
document.addEventListener('keydown', (e) => {
  if ($('dialog[open]') || !renderer || e.target.matches('input,textarea,select')) return;
  if (e.key === 'Escape') return $('#stage.full') ? toggleFull() : act('dismiss');
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    return undo(e.shiftKey);
  }
  const f = getSelected();
  if (!f) return;
  if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) return rotate();
  if (e.key === 'Delete') return act('deletePiece');
  const dir = { ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1] }[e.key];
  if (dir) {
    e.preventDefault();
    push();
    f.x += dir[0] * (e.shiftKey ? 10 : 1);
    f.y += dir[1] * (e.shiftKey ? 10 : 1);
    constrain(f, r);
    save();
    updateBoard();
  }
});
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstall = e;
});
async function boot() {
  try {
    data = await connect();
  } catch {
    db = null;
    try {
      data = JSON.parse(localStorage.getItem('jipfit-pages-local'));
    } catch {}
  }
  if (!data) data = sample();
  render();
  // Canvas labels need a repaint when the webfont arrives after the sprites.
  document.fonts.ready.then(() => renderer?.redraw());
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}
boot();
function gaps(m) {
  const placed = p.rooms.flatMap((rm) => rm.items.map((f) => ({ f, label: rm.name + ' · ' + f.name })));
  const list = placed.concat(
    Object.keys(catalog).map((type) => {
      const f = piece(type, 0, 0);
      return { label: '기본형 · ' + f.name, f };
    }),
  );
  const selected = list.findIndex((x) => x.f === getSelected());
  const initial =
    selected >= 0
      ? selected
      : Math.max(
          0,
          list.findIndex((x) => x.f === r.items[0]),
        );
  const inputs = ['w', 'd', 'h'],
    labels = ['가로', '깊이', '높이'];
  const options = p.notes
    .map(
      (n, i) => `<option value="${i}" ${n === m ? 'selected' : ''}>${esc(n.name)} · ${num(n.cm)} cm</option>`,
    )
    .join('');
  show(
    '가구 맞춤 확인',
    `<label class="field">가구 선택<select id="gapItem">${list.map(({ label }, i) => `<option value="${i}" ${i === initial ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label>
 <div class="gaphead"><b>가구 크기</b><button type="button" class="inline-btn" id="flipSize">${ico('rotate-cw', 16)} 90° 회전</button></div>
 ${dimFields(list[initial].f)}
 <div class="divider"></div>
 <div class="gaphead"><b>설치할 자리의 실제 크기</b><button class="inline-btn" type="button" id="clearSpace">비우기</button></div>
 <div class="inputs">${inputs.map((x, i) => numberField(labels[i] + ' (cm)', 'space' + i, m ? (i === 0 ? m.cm : '') : r[x], 0.1, 100000, false)).join('')}</div>
 ${options ? `<div class="fillrow"><select aria-label="가져올 실측 기록" id="gapNote">${options}</select><select id="gapAxis" aria-label="적용 방향"><option value="0">가로</option><option value="1">깊이</option><option value="2">높이</option></select><button type="button" id="applyGap" class="btn">적용</button></div>` : ''}
 <div id="gapResult" aria-live="polite"></div>
 <p class="subtext">입력한 방향의 치수만 비교해요. 문 열림, 배관, 제품별 설치 여유와 운반 경로는 별도로 확인하세요. 여기서 바꾼 치수는 배치도에 반영되지 않아요.</p>`,
    '확인',
    () => modal.close(),
  );
  const form = $('#editor'),
    ref = (k) => form.elements.namedItem(k);
  const update = () => {
    const diffs = inputs.map((x, i) => {
      const n = ref('space' + i).valueAsNumber,
        g = ref(x).valueAsNumber;
      return n > 0 && g > 0 ? round(n - g) : null;
    });
    const count = diffs.filter((x) => x !== null).length,
      fail = diffs.some((x) => x < 0),
      tight = diffs.includes(0);
    let result = !count
      ? '비교할 치수를 입력해 주세요'
      : fail
        ? '설치 공간이 부족해요'
        : tight
          ? '여유가 없는 방향이 있어요'
          : count === 3
            ? '입력한 공간에 들어가요'
            : '입력한 ' + count + '개 방향에 여유가 있어요';
    $('#gapResult').innerHTML =
      `<div class="livefit ${fail || tight ? 'error' : ''}">${ico(fail || tight ? 'circle-alert' : count ? 'circle-check' : 'info', 19)}<b>${result}</b></div><div class="gapvalues">${diffs.map((x, i) => `<span>${labels[i]}<b class="${x === null ? 'muted' : x <= 0 ? 'bad' : ''}">${x === null ? '미입력' : num(Math.abs(x)) + ' cm ' + (x > 0 ? '여유' : x < 0 ? '부족' : '일치')}</b></span>`).join('')}</div>`;
  };
  $('#gapItem').onchange = (e) => {
    inputs.forEach((k) => (ref(k).value = list[e.target.value].f[k]));
    update();
  };
  $('#flipSize').onclick = () => {
    let a = ref('w'),
      b = ref('d');
    [a.value, b.value] = [b.value, a.value];
    update();
  };
  $('#clearSpace').onclick = () => {
    inputs.forEach((k, i) => (ref('space' + i).value = ''));
    update();
  };
  if (options)
    $('#applyGap').onclick = () => {
      ref('space' + $('#gapAxis').value).value = p.notes[+$('#gapNote').value].cm;
      update();
    };
  form.oninput = update;
  update();
}
