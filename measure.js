(() => {
  'use strict';
  let current;
  const colors = ['#009e84', '#e3740f'];
  const roundCm = (v) => Math.round(v * 10) / 10;
  const clamp = (n) => Math.max(0, Math.min(n, 1));

  window.startRuler = ({ onResult, onManual } = {}) => {
    current?.();
    const previousFocus = document.activeElement;
    const dialog = document.createElement('dialog');
    dialog.className = 'jr-dialog';
    dialog.setAttribute('aria-labelledby', 'jr-title');
    dialog.innerHTML = `
      <div class="jr-head">${ico('scan-line', 23)}<h2 id="jr-title">AR 줄자</h2>
        <button class="jr-close" aria-label="닫기" type="button">${ico('x', 20)}</button>
      </div>
      <div class="jr-body"></div>`;
    document.body.append(dialog);
    const find = (s) => dialog.querySelector(s);
    const body = find('.jr-body');
    let disposed = false,
      stopXR,
      objectUrl,
      epoch = 0;
    let xrAvailable = null;
    let running = false;
    const revoke = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = undefined;
    };
    const show = (title, html, wide = false) => {
      epoch++;
      revoke();
      find('#jr-title').textContent = title;
      dialog.classList.toggle('jr-wide', wide);
      body.innerHTML = '<div class="jr-error" role="alert" hidden></div>' + html;
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
    };
    const error = (message) => {
      const target = find('.jr-error');
      target.hidden = !message;
      target.textContent = message || '';
      if (message) dialog.scrollTop = 0;
    };
    function close() {
      if (disposed) return;
      disposed = true;
      epoch++;
      revoke();
      stopXR?.();
      dialog.close();
      dialog.remove();
      if (current === close) current = undefined;
      previousFocus?.focus?.({ preventScroll: true });
    }
    current = close;
    find('.jr-close').onclick = close;
    dialog.oncancel = (ev) => {
      ev.preventDefault();
      close();
    };
    dialog.addEventListener('keydown', (e) => e.stopPropagation());
    dialog.addEventListener('click', (e) => e.stopPropagation());
    const confirm = (cm, method, image) => {
      close();
      onResult?.(cm, method, image);
    };
    const updateAR = () => {
      const btn = find('.jr-launch');
      if (!btn) return;
      btn.hidden = xrAvailable === false;
      btn.disabled = xrAvailable !== true || running;
      btn.textContent = running ? '시작 중…' : xrAvailable === null ? '확인 중…' : 'AR 시작';
      find('.jr-ar-info').textContent =
        xrAvailable === false
          ? '이 브라우저에서는 AR을 사용할 수 없어요. 지원되는 휴대폰에서 열거나 사진으로 측정해 주세요.'
          : '휴대폰 카메라로 바닥이나 벽 위의 두 지점 사이 거리를 잽니다.';
    };
    function home(message) {
      show(
        'AR 줄자',
        `
        <input type="file" accept="image/*" hidden>
        <button type="button" class="jr-drop">
          ${ico('image', 30)} 사진으로 측정
          <span>사진을 선택하거나 여기에 끌어다 놓으세요</span>
        </button>
        <p class="jr-note">A4 용지처럼 길이를 아는 물건을 측정할 곳과 같은 평면에 놓고 정면에서 찍은 사진을 준비해 주세요.</p>
        <div class="jr-choice">
          <div><b>${ico('camera', 19)} 카메라로 AR 측정</b><p class="jr-note jr-ar-info"></p></div>
          <button class="jr-main jr-launch" type="button">AR 시작</button>
        </div>
        <div class="jr-foot">
          <button type="button" class="jr-flat jr-cancel">취소</button>
          ${onManual ? `<button type="button" class="jr-manual">${ico('ruler', 18)} 치수 직접 입력</button>` : ''}
        </div>`,
      );
      if (message) error(message);
      const picker = find('input'),
        drop = find('.jr-drop');
      picker.onchange = () => load(picker.files[0]);
      drop.onclick = () => {
        picker.value = '';
        picker.click();
      };
      drop.ondragover = (e) => {
        e.preventDefault();
        drop.classList.add('jr-over');
      };
      drop.ondragleave = () => drop.classList.remove('jr-over');
      drop.ondrop = (e) => {
        e.preventDefault();
        drop.classList.remove('jr-over');
        load(e.dataTransfer.files[0]);
      };
      find('.jr-cancel').onclick = close;
      if (onManual)
        find('.jr-manual').onclick = () => {
          close();
          onManual();
        };
      find('.jr-launch').onclick = beginAR;
      updateAR();
    }
    async function load(file) {
      if (!file || running) return;
      if (!file.type.startsWith('image/') || file.type.includes('svg')) {
        error('JPG, PNG 또는 WebP 형식의 사진을 선택해 주세요.');
        return;
      }
      revoke();
      const id = ++epoch;
      const image = new Image();
      try {
        image.alt = '측정할 사진';
        image.src = objectUrl = URL.createObjectURL(file);
        await image.decode();
        if (id !== epoch || disposed || running) return;
        photo(image);
      } catch {
        if (id === epoch && !disposed)
          home('이 사진을 열 수 없어요. JPG 또는 PNG 형식으로 다시 선택해 주세요.');
      }
    }
    function photo(image) {
      show(
        '사진으로 측정',
        `
        <div class="jr-config">
          <label for="jr-ref">기준 길이</label>
          <input id="jr-ref" inputmode="decimal" autocomplete="off" type="number" min="0.1" step="any" required placeholder="길이">
          <span>cm</span>
          <button type="button" data-jr="21">A4 짧은 변 21</button>
          <button type="button" data-jr="29.7">A4 긴 변 29.7</button>
        </div>
        <div class="jr-stage">
          <div class="jr-photo">
            <svg aria-hidden="true">
              ${colors.map((color) => `<line stroke="${color}" stroke-width="3" stroke-linecap="round" visibility="hidden"/>`).join('')}
            </svg>
            ${[0, 1, 2, 3].map((i) => `<button type="button" aria-label="${i < 2 ? '기준선' : '측정선'} ${i % 2 ? '끝점' : '시작점'}" style="--point:${colors[i >> 1]}" hidden></button>`).join('')}
          </div>
          <canvas width="204" height="204" hidden></canvas>
        </div>
        <div class="jr-guide">
          <span role="status"></span>
          <button class="jr-back jr-flat" type="button">${ico('undo-2', 17)} 한 점 취소</button>
        </div>
        <p class="jr-note">점을 드래그하거나 선택 후 방향키로 조정할 수 있어요. 촬영 각도와 원근에 따라 오차가 생기므로 구매 전 줄자로 확인해 주세요.</p>
        <div class="jr-foot">
          <button type="button" class="jr-flat jr-home">${ico('rotate-ccw', 16)} 처음으로</button>
          <button type="button" class="jr-main jr-use">측정값 사용</button>
        </div>`,
        true,
      );

      const panel = find('.jr-photo');
      panel.prepend(image);
      const width = image.naturalWidth,
        height = image.naturalHeight;
      // Keep the pointer coordinates aligned with the visible image, including portrait photos.
      const ratio = width / height;
      panel.style.width = `min(100%, ${Math.max(width, 340)}px, ${48 * ratio}vh)`;
      if (window.CSS?.supports?.('height', '1dvh'))
        panel.style.width = `min(100%, ${Math.max(width, 340)}px, ${48 * ratio}dvh)`;
      const marks = [...panel.querySelectorAll('button')];
      const lines = [...panel.querySelectorAll('line')];
      const lens = find('canvas');
      const lensCtx = lens.getContext('2d');
      const ref = find('#jr-ref'),
        back = find('.jr-back'),
        use = find('.jr-use');
      const guide = find('.jr-guide [role=status]');
      const points = [];
      let drag;
      const dist = (i) =>
        Math.hypot((points[i].x - points[i + 1].x) * width, (points[i].y - points[i + 1].y) * height);
      const read = () => roundCm((ref.valueAsNumber * dist(2)) / dist(0));
      const update = () => {
        marks.forEach((el, i) => {
          const p = points[i];
          el.hidden = !p;
          if (!p) return;
          el.style.left = p.x * 100 + '%';
          el.style.top = p.y * 100 + '%';
        });
        lines.forEach((line, i) => {
          const a = points[i * 2],
            b = points[i * 2 + 1];
          line.setAttribute('visibility', b ? 'visible' : 'hidden');
          if (!b) return;
          for (const c of ['x', 'y']) {
            line.setAttribute(c + '1', a[c] * 100 + '%');
            line.setAttribute(c + '2', b[c] * 100 + '%');
          }
        });
        const n = points.length;
        back.disabled = n === 0;
        use.disabled = true;
        let hint = '';
        const minSpan = Math.max(width, height) / 200;
        if (n >= 2 && dist(0) < minSpan) hint = '기준선이 너무 짧아요. 두 점을 벌려 주세요.';
        else if (n < 4)
          hint = `<i class="jr-dot" style="--point:${colors[n >> 1]}"></i>${['기준 물건의 시작점을 찍어 주세요.', '기준 물건의 끝점을 찍어 주세요.', '측정할 곳의 시작점을 찍어 주세요.', '측정할 곳의 끝점을 찍어 주세요.'][n]}`;
        else if (!ref.checkValidity()) hint = '기준 길이를 0.1cm 이상으로 입력해 주세요.';
        else if (dist(2) < minSpan || !(read() > 0) || !Number.isFinite(read()))
          hint = '측정할 두 점을 더 멀리 떨어뜨려 주세요.';
        else {
          hint = `<span class="jr-answer">약 ${read().toLocaleString('ko-KR')} cm</span>`;
          use.disabled = false;
        }
        if (guide.innerHTML !== hint) guide.innerHTML = hint;
      };
      const move = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const rect = panel.getBoundingClientRect();
        const x = clamp((e.clientX - rect.left) / rect.width + drag.dx);
        const y = clamp((e.clientY - rect.top) / rect.height + drag.dy);
        points[drag.i] = { x, y };
        update();
        if (!lensCtx || rect.width < 190 || rect.height < 130) return;
        lens.hidden = false;
        lens.style.right = x > 0.5 ? 'auto' : '10px';
        lens.style.left = x > 0.5 ? '10px' : 'auto';
        const w = rect.width * 5,
          h = rect.height * 5;
        lensCtx.fillStyle = '#edf1ef';
        lensCtx.fillRect(0, 0, 204, 204);
        lensCtx.drawImage(image, 102 - x * w, 102 - y * h, w, h);
        lensCtx.beginPath();
        lensCtx.moveTo(75, 102);
        lensCtx.lineTo(129, 102);
        lensCtx.moveTo(102, 75);
        lensCtx.lineTo(102, 129);
        lensCtx.lineWidth = 6;
        lensCtx.strokeStyle = '#fff';
        lensCtx.stroke();
        lensCtx.lineWidth = 3;
        lensCtx.strokeStyle = colors[drag.i >> 1];
        lensCtx.stroke();
      };
      panel.onpointerdown = (e) => {
        if (e.button !== 0 || drag) return;
        const marker = marks.indexOf(e.target);
        const i = marker === -1 ? points.length : marker;
        if (i >= 4) return;
        e.preventDefault();
        panel.setPointerCapture(e.pointerId);
        const rect = panel.getBoundingClientRect();
        drag = {
          i,
          id: e.pointerId,
          dx: marker < 0 ? 0 : points[i].x - (e.clientX - rect.left) / rect.width,
          dy: marker < 0 ? 0 : points[i].y - (e.clientY - rect.top) / rect.height,
        };
        if (marker === -1) move(e);
        marks[i].focus({ preventScroll: true });
      };
      panel.onpointermove = move;
      panel.onpointerup =
        panel.onpointercancel =
        panel.onlostpointercapture =
          (e) => {
            if (drag && e.pointerId === drag.id) {
              drag = null;
              lens.hidden = true;
              if (panel.hasPointerCapture(e.pointerId)) panel.releasePointerCapture(e.pointerId);
            }
          };
      marks.forEach((mark, i) => {
        mark.onkeydown = (e) => {
          const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
          if (!dir) return;
          e.preventDefault();
          const p = points[i],
            step = e.shiftKey ? 5 : 1;
          p.x = clamp(p.x + (dir[0] * step) / panel.clientWidth);
          p.y = clamp(p.y + (dir[1] * step) / panel.clientHeight);
          update();
        };
      });
      back.onclick = () => {
        points.pop();
        update();
      };
      ref.oninput = update;
      body.querySelectorAll('[data-jr]').forEach(
        (b) =>
          (b.onclick = () => {
            ref.value = b.dataset.jr;
            update();
          }),
      );
      find('.jr-home').onclick = () => home();
      use.onclick = () => {
        if (use.disabled) return;
        let jpeg;
        try {
          jpeg = annotate(image, points, [ref.valueAsNumber, read()]);
        } catch {
          error('사진을 기록하지 못했어요. 다른 사진을 선택하거나 직접 입력해 주세요.');
          return;
        }
        confirm(read(), '사진 측정', jpeg);
      };
      update();
    }

    // Include both lines in the saved still, without embedding EXIF location data.
    function annotate(image, points, labels) {
      const out = document.createElement('canvas');
      const scale = Math.min(1, 1440 / Math.max(image.naturalWidth, image.naturalHeight));
      const w = (out.width = Math.max(1, Math.round(image.naturalWidth * scale)));
      const h = (out.height = Math.max(1, Math.round(image.naturalHeight * scale)));
      const g = out.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
      g.drawImage(image, 0, 0, w, h);
      const unit = Math.max(0.4, Math.max(w, h) / 950);
      g.scale(unit, unit);
      const W = w / unit,
        H = h / unit;
      const p = points.map((a) => [a.x * W, a.y * H]);
      g.font = 'bold 17px sans-serif';
      g.lineCap = 'round';
      colors.forEach((color, i) => {
        const a = p[i * 2],
          b = p[i * 2 + 1];
        g.beginPath();
        g.moveTo(...a);
        g.lineTo(...b);
        g.strokeStyle = '#fff';
        g.lineWidth = 6;
        g.stroke();
        g.strokeStyle = color;
        g.lineWidth = 3;
        g.stroke();
        g.fillStyle = color;
        for (const xy of [a, b]) {
          g.beginPath();
          g.arc(...xy, 6, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = '#fff';
          g.lineWidth = 2;
          g.stroke();
        }
        const label = (i ? '측정 약 ' : '기준 ') + labels[i] + ' cm';
        const box = g.measureText(label).width + 20;
        const x = Math.max(1, Math.min(W - box - 1, (a[0] + b[0] - box) / 2));
        const y = Math.max(1, Math.min(H - 33, (a[1] + b[1]) / 2 + (i ? 10 : -42)));
        g.fillRect(x, y, box, 32);
        g.fillStyle = '#fff';
        g.fillText(label, x + 10, y + 22);
      });
      return out.toDataURL('image/jpeg', 0.78);
    }

    function reviewAR(cm) {
      show(
        'AR 측정 결과',
        `
        <div class="jr-ar-result">약 ${cm.toLocaleString('ko-KR')} cm</div>
        <p class="jr-note">주변 밝기와 표면 인식에 따라 오차가 생길 수 있어요. 가구를 구매하거나 주문 제작하기 전에 줄자로 다시 확인해 주세요.</p>
        <div class="jr-foot">
          <button type="button" class="jr-flat jr-home">처음으로</button>
          <button type="button" class="jr-retry">다시 측정</button>
          <button type="button" class="jr-main jr-use">측정값 사용</button>
        </div>`,
      );
      find('.jr-home').onclick = () => home();
      find('.jr-retry').onclick = beginAR;
      find('.jr-use').onclick = () => confirm(cm, 'AR 측정');
    }

    async function beginAR() {
      if (running || disposed || !xrAvailable) return;
      running = true;
      ++epoch;
      updateAR();
      const hud = document.createElement('div');
      hud.className = 'jr-xr';
      hud.innerHTML = `
        <svg aria-hidden="true">
          <line stroke="white" stroke-width="4" stroke-dasharray="7,5" visibility="hidden"/>
          <circle class="jr-origin" fill="#009e84" stroke="white" stroke-width="2.5" r="7" visibility="hidden"/>
          <circle class="jr-sight" fill="#ffffff66" stroke="white" stroke-width="2.5" cx="50%" cy="50%" r="13"/>
          <circle class="jr-center" fill="white" cx="50%" cy="50%" r="3"/>
        </svg>
        <p class="jr-hud jr-top">카메라를 천천히 움직여 표면을 찾아 주세요.</p>
        <div class="jr-hud">
          <strong class="jr-live"></strong>
          <div>
            <button type="button" class="jr-end">취소</button>
            <button type="button" class="jr-reset" hidden>다시</button>
            <button type="button" class="jr-main jr-place" disabled>시작점 지정</button>
          </div>
        </div>`;
      dialog.close();
      document.body.append(hud);
      const ui = (s) => hud.querySelector(s);
      const status = ui('.jr-top'),
        live = ui('.jr-live');
      const mark = ui('.jr-place'),
        reset = ui('.jr-reset');
      const sight = ui('.jr-sight'),
        center = ui('.jr-center');
      const origin = ui('.jr-origin'),
        line = ui('line');
      const canvas = document.createElement('canvas');
      let gl, session, source, first, last, startTime;
      let settled = false;
      const finish = async (cm, message, ended = false) => {
        if (settled) return;
        settled = true;
        stopXR = null;
        try {
          source?.cancel();
        } catch {}
        if (!ended && session) {
          try {
            await session.end();
          } catch {}
        }
        gl?.getExtension('WEBGL_lose_context')?.loseContext();
        document.removeEventListener('keydown', escape, true);
        hud.remove();
        running = false;
        if (disposed) return;
        if (cm) reviewAR(cm);
        else home(message);
      };
      stopXR = () => finish();
      const fail = () =>
        finish(null, 'AR을 시작할 수 없어요. 카메라와 공간 추적 권한을 확인하거나 사진으로 측정해 주세요.');
      hud.addEventListener('beforexrselect', (e) => e.preventDefault());
      ui('.jr-end').onclick = () => finish();
      const escape = (e) => {
        if (e.key === 'Escape') finish();
        e.stopPropagation();
      };
      document.addEventListener('keydown', escape, true);
      const resetPoints = () => {
        first = last = null;
        reset.hidden = true;
        mark.disabled = true;
        mark.textContent = '시작점 지정';
        live.textContent = '';
      };
      const distance = () => roundCm(100 * Math.hypot(first.x - last.x, first.y - last.y, first.z - last.z));
      reset.onclick = resetPoints;
      mark.onclick = () => {
        if (!last || performance.now() - startTime > 320) return;
        if (!first) {
          first = last;
          reset.hidden = false;
          mark.disabled = true;
          mark.textContent = '끝점 지정';
        } else if (distance() > 0) finish(distance());
      };

      // Project the local-space endpoints into the handheld camera's viewport.
      const project = (view, p) => {
        const mul = (m, v) =>
          [0, 1, 2, 3].map((i) => m[i] * v[0] + m[i + 4] * v[1] + m[i + 8] * v[2] + m[i + 12] * v[3]);
        const local = mul(view.transform.inverse.matrix, [p.x, p.y, p.z, 1]);
        const clip = mul(view.projectionMatrix, local);
        if (clip[3] <= 0) return null;
        return [(1 + clip[0] / clip[3]) * 50 + '%', (1 - clip[1] / clip[3]) * 50 + '%'];
      };
      const put = (circle, pt) => {
        circle.setAttribute('cx', pt[0]);
        circle.setAttribute('cy', pt[1]);
      };
      try {
        gl = canvas.getContext('webgl', { xrCompatible: true, alpha: true });
        if (!gl) {
          fail();
          return;
        }
        session = await navigator.xr.requestSession('immersive-ar', {
          requiredFeatures: ['hit-test', 'dom-overlay'],
          domOverlay: { root: hud },
        });
        if (settled) {
          await session.end();
          return;
        }
        session.addEventListener('end', () => finish(null, null, true), { once: true });
        const layer = new XRWebGLLayer(session, gl, { alpha: true });
        session.updateRenderState({ baseLayer: layer });
        const [world, viewer] = await Promise.all([
          session.requestReferenceSpace('local'),
          session.requestReferenceSpace('viewer'),
        ]);
        if (settled) return;
        world.addEventListener('reset', resetPoints);
        session.addEventListener('visibilitychange', () => {
          if (session.visibilityState !== 'visible') resetPoints();
        });
        source = await session.requestHitTestSource({ space: viewer });
        if (settled) {
          source.cancel();
          return;
        }
        const draw = (_, frame) => {
          if (settled) return;
          try {
            gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            const view = frame.getViewerPose(world)?.views[0];
            const hit = view && frame.getHitTestResults(source)[0]?.getPose(world);
            last = hit?.transform.position;
            startTime = performance.now();
            const a = first && view && project(view, first);
            const b = last && project(view, last);
            const cursor = b || ['50%', '50%'];
            put(sight, cursor);
            put(center, cursor);
            sight.setAttribute('fill', b ? '#009e84de' : '#ffffff55');
            origin.setAttribute('visibility', a ? 'visible' : 'hidden');
            line.setAttribute('visibility', a && b ? 'visible' : 'hidden');
            if (a) put(origin, a);
            if (a && b) {
              line.setAttribute('x1', a[0]);
              line.setAttribute('y1', a[1]);
              line.setAttribute('x2', b[0]);
              line.setAttribute('y2', b[1]);
            }
            mark.disabled = !b || (!!first && !distance());
            const help = !b
              ? '표면이 보이도록 카메라를 천천히 움직여 주세요.'
              : first
                ? '끝점에 초록색 원을 맞춰 주세요.'
                : '시작점에 초록색 원을 맞춰 주세요.';
            if (status.textContent !== help) status.textContent = help;
            const preview = b && first ? '약 ' + distance() + ' cm' : '';
            if (live.textContent !== preview) live.textContent = preview;
            session.requestAnimationFrame(draw);
          } catch {
            fail();
          }
        };
        session.requestAnimationFrame(draw);
      } catch {
        fail();
      }
    }
    home();
    (async () => {
      try {
        xrAvailable = !!(
          window.isSecureContext &&
          window.XRWebGLLayer &&
          navigator.xr &&
          (await navigator.xr.isSessionSupported('immersive-ar'))
        );
      } catch {
        xrAvailable = false;
      }
      if (!disposed) updateAR();
    })();
    return close;
  };
})();
