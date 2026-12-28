// W04: True 360° single-finger floating thumbstick + desktop WASD/Arrow keys.
// Supports both Pointer Events AND Touch Events (so CDP Input.dispatchTouchEvent works natively!),
// zeroes velocity cleanly on lift, cancel, blur, visibilitychange, or modal pause.

export function createJoystickController(canvasEl, ringEl, knobEl, hooks = {}) {
  const maxR = 40;
  const state = {
    active: false,
    pointerId: null,
    touchId: null,
    ox: 0,
    oy: 0,
    vx: 0,
    vy: 0,
    paused: false,
    gestureSeq: 0,
  };
  const keys = Object.create(null);

  function updateVisual() {
    if (!ringEl || !knobEl) return;
    if (!state.active || state.paused) {
      ringEl.hidden = true;
      knobEl.style.transform = 'translate(0px, 0px)';
      return;
    }
    const rect = canvasEl.getBoundingClientRect();
    ringEl.hidden = false;
    ringEl.style.left = `${state.ox - rect.left}px`;
    ringEl.style.top = `${state.oy - rect.top}px`;
    knobEl.style.transform = `translate(${(state.vx * 26).toFixed(1)}px, ${(state.vy * 26).toFixed(1)}px)`;
  }

  function applyDrag(cx, cy) {
    const dx = cx - state.ox;
    const dy = cy - state.oy;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      state.vx = 0;
      state.vy = 0;
    } else {
      const mag = Math.min(1, dist / maxR);
      state.vx = (dx / dist) * mag;
      state.vy = (dy / dist) * mag;
    }
    updateVisual();
  }

  function resetInput() {
    state.active = false;
    state.pointerId = null;
    state.touchId = null;
    state.vx = 0;
    state.vy = 0;
    for (const k of Object.keys(keys)) keys[k] = false;
    updateVisual();
  }

  // ---- Pointer Events (desktop mouse + modern mobile) ----
  function onPointerDown(e) {
    if (state.paused || state.active) return;
    if (e.pointerType === 'touch') return; // handled by touchstart below for full multi-touch & CDP Input.dispatchTouchEvent fidelity
    if (e.button !== 0) return;
    e.preventDefault();
    try { canvasEl.setPointerCapture(e.pointerId); } catch {}
    state.active = true;
    state.pointerId = e.pointerId;
    state.gestureSeq += 1;
    state.ox = e.clientX;
    state.oy = e.clientY;
    applyDrag(e.clientX, e.clientY);
  }

  function onPointerMove(e) {
    if (!state.active || state.pointerId !== e.pointerId || state.paused) return;
    applyDrag(e.clientX, e.clientY);
  }

  function onPointerUp(e) {
    if (state.pointerId !== e.pointerId) return;
    state.active = false;
    state.pointerId = null;
    state.vx = 0;
    state.vy = 0;
    updateVisual();
  }

  // ---- Native Touch Events (real phones + CDP Input.dispatchTouchEvent) ----
  function onTouchStart(e) {
    if (state.paused) return;
    if (state.active) return; // Ignore second finger interference (W32)
    const t = e.changedTouches[0];
    if (!t) return;
    e.preventDefault();
    state.active = true;
    state.touchId = t.identifier;
    state.gestureSeq += 1;
    state.ox = t.clientX;
    state.oy = t.clientY;
    applyDrag(t.clientX, t.clientY);
  }

  function onTouchMove(e) {
    if (!state.active || state.touchId === null || state.paused) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === state.touchId) {
        e.preventDefault();
        applyDrag(t.clientX, t.clientY);
        break;
      }
    }
  }

  function onTouchEnd(e) {
    if (state.touchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === state.touchId) {
        state.active = false;
        state.touchId = null;
        state.vx = 0;
        state.vy = 0;
        updateVisual();
        break;
      }
    }
  }

  // ---- Desktop Keyboard (WASD + Arrows + E/Space interact) ----
  function onKeyDown(e) {
    if (state.paused) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      if (!keys[k]) state.gestureSeq += 1;
      keys[k] = true;
    } else if (k === 'e' || k === ' ') {
      if (e.repeat || (k === ' ' && e.target.closest?.('button'))) return;
      e.preventDefault();
      hooks.onInteractKey?.();
    }
  }

  function onKeyUp(e) {
    keys[e.key.toLowerCase()] = false;
  }

  function onVisChange() {
    if (document.hidden) resetInput();
  }

  canvasEl.addEventListener('pointerdown', onPointerDown);
  canvasEl.addEventListener('lostpointercapture', onPointerUp);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  canvasEl.addEventListener('touchstart', onTouchStart, { passive: false });
  window.addEventListener('touchmove', onTouchMove, { passive: false });
  window.addEventListener('touchend', onTouchEnd);
  window.addEventListener('touchcancel', onTouchEnd);

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', resetInput);
  window.addEventListener('pagehide', resetInput);
  window.addEventListener('resize', resetInput);
  document.addEventListener('visibilitychange', onVisChange);

  function getVector() {
    if (state.paused) return { x: 0, y: 0 };
    let kx = 0;
    let ky = 0;
    if (keys.a || keys.arrowleft) kx -= 1;
    if (keys.d || keys.arrowright) kx += 1;
    if (keys.w || keys.arrowup) ky -= 1;
    if (keys.s || keys.arrowdown) ky += 1;
    if (kx !== 0 || ky !== 0) {
      const l = Math.hypot(kx, ky);
      return { x: kx / l, y: ky / l };
    }
    return { x: state.vx, y: state.vy };
  }

  function setPaused(p) {
    state.paused = !!p;
    if (state.paused) resetInput();
  }

  function destroy() {
    resetInput();
    canvasEl.removeEventListener('pointerdown', onPointerDown);
    canvasEl.removeEventListener('lostpointercapture', onPointerUp);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);

    canvasEl.removeEventListener('touchstart', onTouchStart);
    window.removeEventListener('touchmove', onTouchMove);
    window.removeEventListener('touchend', onTouchEnd);
    window.removeEventListener('touchcancel', onTouchEnd);

    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', resetInput);
    window.removeEventListener('pagehide', resetInput);
    window.removeEventListener('resize', resetInput);
    document.removeEventListener('visibilitychange', onVisChange);
  }

  return {
    getVector,
    setPaused,
    resetInput,
    isActive: () => state.active,
    getGestureSeq: () => state.gestureSeq,
    destroy,
  };
}
