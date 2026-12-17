(() => {
  'use strict';
  const groups = [
    [
      'light',
      'sun',
      '채광·환기',
      [
        ['sun', '거실과 방의 채광', '방문 시간과 창 방향을 적고, 햇빛이 어디까지 드는지 확인하세요.'],
        ['view', '창밖 시야와 사생활', '맞은편 건물과의 거리, 외부에서 집 안이 보이는 정도를 살펴보세요.'],
        ['wind', '환기와 냄새', '창문을 마주 열었을 때 공기가 통하는지, 닫으면 냄새가 남는지 확인하세요.'],
        ['sound', '실내 소음', '창을 열고 닫으며 도로, 엘리베이터, 이웃집 소리를 들어보세요.'],
      ],
    ],
    [
      'water',
      'droplets',
      '누수·설비',
      [
        ['leak', '누수와 곰팡이 흔적', '천장 모서리, 창틀, 붙박이장 안쪽의 얼룩이나 들뜸을 살펴보세요.'],
        ['sink', '싱크대와 배관', '싱크대 아래 물자국과 냄새를 확인하고 이전 수리 내역을 물어보세요.'],
        ['drain', '수압과 배수', '양해를 구한 뒤 주방과 욕실에서 동시에 물을 틀어 수압과 배수를 확인하세요.'],
        [
          'heat',
          '냉난방과 온수',
          '난방 방식, 방별 조절 여부, 온수가 나오는 시간과 보일러 연식을 기록하세요.',
        ],
      ],
    ],
    [
      'finish',
      'door-open',
      '창호·마감',
      [
        ['window', '창호와 방충망', '창문 잠금장치와 방충망 상태, 창틀의 결로 흔적을 확인하세요.'],
        ['doors', '방문과 수납장', '문이 바닥에 걸리거나 가구를 놓을 자리에 부딪히는지 확인하세요.'],
        ['floor', '바닥과 벽 마감', '바닥의 꺼짐과 들뜸, 벽지 변색, 타일 균열 등 수리할 곳을 기록하세요.'],
        ['plug', '콘센트와 조명', '콘센트와 스위치 위치, 조명이 켜지는지 확인하세요.'],
      ],
    ],
    [
      'move',
      'armchair',
      '가구·이사',
      [
        ['entry', '가구 반입 경로', '현관과 방문을 연 상태의 통과 폭, 복도 모서리와 중문 간격을 재세요.'],
        ['wall', '가구를 놓을 벽면', '걸레받이와 기둥을 제외한 폭, 천장 높이와 문이 열릴 공간을 재세요.'],
        [
          'appliance',
          '냉장고와 세탁기 자리',
          '설치 공간의 폭·깊이·높이와 수도, 배수구, 콘센트 위치를 기록하세요.',
        ],
        [
          'elevator',
          '이사 차량과 엘리베이터',
          '승강기 입구와 내부 크기, 이사 차량 진입과 사다리차 사용 가능 여부를 물어보세요.',
        ],
      ],
    ],
    [
      'common',
      'building-2',
      '공용시설',
      [
        ['park', '주차와 충전 시설', '세대당 등록 대수와 야간 주차 상황, 충전 시설 위치를 확인하세요.'],
        [
          'access',
          '공동현관과 이동 경로',
          '주차장에서 세대까지 계단, 경사로, 유모차가 지날 폭을 확인하세요.',
        ],
        ['trash', '분리수거와 쓰레기 배출', '배출 장소와 요일, 집까지 냄새가 오는지 확인하세요.'],
        ['shared', '건물 관리 상태', '복도와 계단의 청결, 승강기 상태와 예정된 공사를 살펴보세요.'],
      ],
    ],
    [
      'area',
      'map-pin',
      '주변 환경',
      [
        ['commute', '출퇴근과 대중교통', '정류장이나 역까지 걸어 보며 신호 대기와 경사 구간을 확인하세요.'],
        ['shops', '생활 편의시설', '마트, 병원, 약국까지의 이동 시간과 이용 시간을 확인하세요.'],
        ['walk', '보행로와 통학로', '인도 폭, 횡단보도, 차량 출입구와 야간 조명을 살펴보세요.'],
        ['future', '주변 소음과 공사', '상가와 도로의 소음, 인근 공사 현장이나 예정된 공사를 확인하세요.'],
      ],
    ],
    [
      'terms',
      'list-checks',
      '입주 조건',
      [
        ['date', '입주 가능한 날짜', '현재 거주자의 이사 일정과 입주 전 공사 가능 기간을 물어보세요.'],
        ['fees', '관리비와 별도 비용', '여름과 겨울 관리비 내역, 주차비 등 별도로 내는 항목을 확인하세요.'],
        [
          'builtIn',
          '남겨 둘 가전과 가구',
          '붙박이장과 시스템 에어컨 등 인수할 품목과 철거할 품목을 기록하세요.',
        ],
        [
          'repair',
          '수리 이력과 협의 사항',
          '최근 수리한 곳과 입주 전 보수가 필요한 부분, 협의한 내용을 적어 두세요.',
        ],
      ],
    ],
  ].map(([id, icon, name, items]) => ({
    id,
    icon,
    name,
    items: items.map(([key, title, hint]) => ({ id: key, title, hint, group: id })),
  }));
  const states = [
    ['todo', '미확인'],
    ['ok', '양호'],
    ['warn', '주의'],
  ];
  const esc = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const getItems = (p) => {
    const custom = p?.checks?.custom;
    const ids = new Set();
    const extras = Array.isArray(custom)
      ? custom.filter((x) => {
          if (
            !x ||
            typeof x.id !== 'string' ||
            !/^c_[a-z\d_]{1,60}$/i.test(x.id) ||
            ids.has(x.id) ||
            !x.title ||
            !groups.some((g) => g.id === x.group)
          )
            return false;
          ids.add(x.id);
          return true;
        })
      : [];
    return groups.flatMap((g) => g.items.concat(extras.filter((i) => i.group === g.id)));
  };
  function status(p, id) {
    const s = p?.checks?.items?.[id]?.status;
    return s === 'ok' || s === 'warn' ? s : 'todo';
  }
  function stats(p, items = getItems(p)) {
    const issueTitles = items.filter((i) => status(p, i.id) === 'warn').map((i) => String(i.title));
    return {
      total: items.length,
      done: items.filter((i) => status(p, i.id) !== 'todo').length,
      issues: issueTitles.length,
      issueTitles,
    };
  }
  window.checkStats = (p) => stats(p);

  window.renderChecklist = (el, property, save) => {
    const root = document.createElement('div');
    root.className = 'jc-app';
    el.replaceChildren(root);
    let category = 'all',
      filter = 'all',
      dialog;
    const opened = new Set();
    const pending = new Set();
    function getRow(id) {
      return property.checks?.items?.[id] || {};
    }
    function ensureData() {
      if (!property.checks || typeof property.checks !== 'object' || Array.isArray(property.checks))
        property.checks = {};
      const d = property.checks;
      if (!d.items || typeof d.items !== 'object' || Array.isArray(d.items)) d.items = {};
      if (!Array.isArray(d.custom)) d.custom = [];
      return d;
    }
    function update(id, values) {
      const d = ensureData();
      d.items[id] = { ...getRow(id), ...values };
      save();
    }
    function photos(id) {
      const a = getRow(id).photos;
      return Array.isArray(a)
        ? a.filter(
            (s) => typeof s === 'string' && /^data:image\/(jpeg|jpg|png|webp);base64,[a-z0-9+/=]+$/i.test(s),
          )
        : [];
    }
    function openModal(title, html) {
      dialog?.close();
      const d = document.createElement('dialog');
      dialog = d;
      d.className = 'jc-dialog';
      d.setAttribute('aria-label', title);
      d.innerHTML =
        '<div class="jc-dhead"><h3>' +
        esc(title) +
        '</h3><button type="button" class="jc-icon" data-close aria-label="닫기">' +
        ico('x') +
        '</button></div>' +
        html;
      root.append(d);
      d.addEventListener('close', () => d.remove());
      d.addEventListener('click', (e) => {
        if (e.target.closest('[data-close]')) d.close();
      });
      d.showModal();
      return d;
    }
    function confirmDelete(title, message, confirm) {
      const d = openModal(
        title,
        '<p class="jc-ask">' +
          esc(message) +
          '</p><div class="jc-actions"><button class="jc-btn" data-close>취소</button><button class="jc-btn jc-danger" data-remove>삭제</button></div>',
      );
      d.querySelector('[data-remove]').onclick = () => {
        d.close();
        confirm();
      };
    }
    function addItem() {
      const d = openModal(
        '체크 항목 추가',
        `<form class="jc-form">
        <label>분류<span class="jc-select"><select name="category">${groups.map((g) => `<option value="${g.id}" ${category === g.id ? 'selected' : ''}>${g.name}</option>`).join('')}</select>${ico('chevron-down', 17)}</span></label>
        <label>항목 이름<input name="title" maxlength="80" placeholder="예) 유모차 보관 공간" autofocus required></label>
        <label>확인할 내용 (선택)<textarea name="hint" rows="2" maxlength="300" placeholder="현장에서 살펴볼 내용을 적어 두세요."></textarea></label>
        <div class="jc-actions"><button class="jc-btn" type="button" data-close>취소</button><button type="submit" class="jc-btn jc-primary">추가</button></div></form>`,
      );
      const form = d.querySelector('form'),
        field = form.elements.namedItem('title');
      field.oninput = () => field.setCustomValidity('');
      form.onsubmit = (e) => {
        e.preventDefault();
        if (!field.value.trim()) {
          field.setCustomValidity('항목 이름을 입력해 주세요.');
          field.reportValidity();
          return;
        }
        const id = 'c_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
        category = form.elements.namedItem('category').value;
        filter = 'all';
        ensureData().custom.push({
          id,
          group: category,
          title: field.value.trim(),
          hint: form.elements.namedItem('hint').value.trim(),
        });
        save();
        d.close();
        render();
        root.querySelector(`[data-item="${id}"]`)?.scrollIntoView({ block: 'nearest' });
      };
    }
    function previewPhoto(item, index) {
      const src = photos(item.id)[index];
      if (!src) return;
      const d = openModal(
        item.title,
        `<img class="jc-preview" src="${src}" alt="첨부 사진 ${index + 1}"><div class="jc-actions"><button class="jc-btn" data-remove>${ico('trash-2', 16)}사진 삭제</button><button class="jc-btn jc-primary" data-close>닫기</button></div>`,
      );
      d.querySelector('[data-remove]').onclick = () => {
        confirmDelete('사진 삭제', '이 항목에 첨부한 사진을 삭제할까요?', () => {
          const a = photos(item.id);
          if (a[index] === src) a.splice(index, 1);
          update(item.id, { photos: a });
          render();
        });
      };
    }
    const filterRow = (i) => filter === 'all' || status(property, i.id) === filter;
    const counter = (items) => {
      const s = stats(property, items);
      return filter === 'all' ? `${s.done} / ${s.total}` : `${items.filter(filterRow).length}개`;
    };
    function row(i) {
      const id = i.id,
        s = status(property, id),
        data = getRow(id),
        images = photos(id);
      const show = opened.has(id),
        isPending = pending.has(id);
      const details = data.note || images.length;
      return `<article class="jc-row" data-item="${id}">
        <div class="jc-line">
          <div class="jc-text"><h4>${esc(i.title)}</h4>${i.hint ? `<p>${esc(i.hint)}</p>` : ''}</div>
          <div class="jc-controls">
            <div class="jc-states" role="group" aria-label="${esc(i.title)} 상태">${states
              .map(
                ([k, name]) =>
                  `<button type="button" data-act="status" data-val="${k}" aria-pressed="${s === k}">${name}</button>`,
              )
              .join('')}</div>
            <button type="button" class="jc-icon${details ? ' jc-has' : ''}" aria-label="${esc(i.title)} 메모와 사진" title="메모와 사진" aria-expanded="${show}" data-act="detail">${ico('message-square', 18)}</button>
            ${id.startsWith('c_') ? `<button type="button" class="jc-icon" aria-label="${esc(i.title)} 항목 삭제" title="항목 삭제" data-act="delete">${ico('trash-2', 17)}</button>` : ''}
          </div>
        </div>
        ${!show && details ? `<button class="jc-teaser" type="button" data-act="detail">${images.length ? `<span>${ico('camera', 16)}사진 ${images.length}장</span>` : ''}${data.note ? `<span>${esc(data.note)}</span>` : ''}</button>` : ''}
        ${
          show
            ? `<div class="jc-detail">
          <textarea rows="2" maxlength="3000" aria-label="${esc(i.title)} 메모" placeholder="확인한 내용이나 다시 물어볼 점을 기록하세요.">${esc(data.note || '')}</textarea>
          <div class="jc-photos">${images.map((src, index) => `<button data-act="photo" type="button" data-val="${index}" aria-label="첨부 사진 ${index + 1} 보기"><img src="${src}" alt=""></button>`).join('')}
            ${images.length < 3 ? `<label class="jc-attach">${ico('camera', 17)}${isPending ? '처리 중…' : '사진 추가'}<input type="file" accept="image/*" ${isPending ? 'disabled' : ''} aria-label="사진 추가"></label>` : ''}
            <button type="button" data-act="detail" class="jc-end">접기</button>
          </div></div>`
            : ''
        }
      </article>`;
    }
    function render() {
      const items = getItems(property);
      const s = stats(property, items),
        pct = Math.round((100 * s.done) / s.total);
      const counts = { all: s.total, todo: s.total - s.done, ok: s.done - s.issues, warn: s.issues };
      const scroll = root.querySelector('.jc-nav')?.scrollLeft || 0;
      const focus = document.activeElement;
      const focusId = root.contains(focus) && focus.closest('[data-item]')?.dataset.item;
      const cursor = focusId && focus.matches('textarea') ? [focus.selectionStart, focus.selectionEnd] : null;
      const sections = groups.map((g) => ({ ...g, rows: items.filter((i) => g.id === i.group) }));
      const nav = [{ id: 'all', name: '전체 항목', icon: 'list-checks', rows: items }].concat(sections);
      const cards = sections
        .filter((g) => category === 'all' || g.id === category)
        .map((g) => {
          const matches = g.rows.filter(filterRow);
          return matches.length
            ? `<section class="jc-card">
          <div class="jc-title">${ico(g.icon, 20)}<h3>${g.name}</h3><span>${counter(g.rows)}</span></div>
          ${matches.map(row).join('')}
        </section>`
            : '';
        })
        .join('');
      root.innerHTML = `<div class="jc-summary">
        <div class="jc-progress"><div><strong>확인한 항목 <span>${s.done} / ${s.total}</span></strong><b>${pct}%</b></div>
          <progress value="${s.done}" max="${s.total}" aria-label="임장 확인 진행률"></progress></div>
        <div class="jc-counts" role="group" aria-label="상태별로 보기">${[['all', '전체'], ...states]
          .map(
            ([k, n]) => `
          <button type="button" data-act="filter" data-val="${k}" aria-pressed="${filter === k}"><span>${k === 'ok' ? ico('check', 16) : k === 'warn' ? ico('alert-circle', 16) : ''}${n}</span><b>${counts[k]}</b></button>`,
          )
          .join('')}</div>
      </div>
      <div class="jc-body">
        <aside class="jc-side"><nav class="jc-nav" aria-label="체크리스트 분류">
          ${nav.map((g) => `<button type="button" data-act="group" aria-pressed="${category === g.id}" data-val="${g.id}">${ico(g.icon, 18)}${g.name}<span>${counter(g.rows)}</span></button>`).join('')}
        </nav><button type="button" data-act="add" class="jc-btn jc-primary">${ico('plus', 18)}항목 추가</button></aside>
        <div class="jc-list">${cards || `<div class="jc-empty"><p>이 분류에는 ${states.find(([k]) => k === filter)?.[1] || ''} 항목이 없어요.</p><button class="jc-btn" type="button" data-act="reset">전체 항목 보기</button></div>`}</div>
      </div>`;
      root.querySelector('.jc-nav').scrollLeft = scroll;
      if (cursor) {
        const t = root.querySelector(`[data-item="${focusId}"] textarea`);
        if (t) {
          t.focus({ preventScroll: true });
          t.setSelectionRange(...cursor);
        }
      }
    }
    root.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const { act, val } = btn.dataset;
      const id = btn.closest('[data-item]')?.dataset.item;
      const item = id && getItems(property).find((i) => i.id === id);
      switch (act) {
        case 'add':
          return addItem();
        case 'group':
          category = val;
          break;
        case 'filter':
          filter = val;
          category = 'all';
          break;
        case 'reset':
          filter = category = 'all';
          break;
        case 'status':
          if (!item) return;
          update(id, { status: val });
          break;
        case 'detail':
          if (!item) return;
          if (opened.has(id)) opened.delete(id);
          else opened.add(id);
          break;
        case 'photo':
          if (item) previewPhoto(item, Number(val));
          return;
        case 'delete':
          if (!item || !id.startsWith('c_')) return;
          return confirmDelete(
            '항목 삭제',
            '‘' + item.title + '’ 항목과 관련 메모, 사진을 삭제할까요?',
            () => {
              const d = ensureData();
              d.custom = d.custom.filter((i) => i.id !== id);
              delete d.items[id];
              opened.delete(id);
              save();
              render();
            },
          );
        default:
          return;
      }
      render();
      const container = id ? root.querySelector(`[data-item="${id}"]`) : root;
      const next = container?.querySelector(
        `button[data-act="${act}"]${val ? '[data-val="' + val + '"]' : ''}`,
      );
      next?.focus({ preventScroll: true });
      if (act === 'group') next?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    root.addEventListener('input', (e) => {
      if (!e.target.matches('.jc-detail textarea')) return;
      const id = e.target.closest('[data-item]').dataset.item;
      update(id, { note: e.target.value });
    });
    root.addEventListener('change', async (e) => {
      if (!e.target.matches('.jc-attach input')) return;
      const id = e.target.closest('[data-item]').dataset.item;
      const file = e.target.files?.[0];
      if (!file || pending.has(id) || photos(id).length >= 3) return;
      pending.add(id);
      e.target.disabled = true;
      const label = e.target.closest('label');
      label.classList.add('jc-busy');
      let err = '';
      try {
        const src = await photoURL(file);
        if (typeof src !== 'string' || !src.startsWith('data:image/')) throw new Error();
        if (root.isConnected && getItems(property).some((i) => i.id === id))
          update(id, { photos: [...photos(id), src] });
      } catch {
        err = '사진을 저장하지 못했어요. 더 작은 JPG 또는 PNG 파일을 선택해 주세요.';
      } finally {
        pending.delete(id);
        if (root.isConnected) {
          render();
          if (err)
            openModal(
              '사진 첨부',
              '<p class="jc-ask">' +
                err +
                '</p><div class="jc-actions"><button class="jc-btn jc-primary" data-close>확인</button></div>',
            );
        }
      }
    });
    render();
  };
})();
