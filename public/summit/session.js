// Each visit owns its resources. Leave browser globals untouched for other routes.
export function createSession() {
  const controller = new AbortController();
  const { signal } = controller;
  const disposers = [];
  const frames = new Map();
  const timers = new Set();
  const guard = fn => (...args) => {
    if (!signal.aborted) return fn(...args);
  };
  function cleanup(fn) {
    if (signal.aborted) fn();
    else disposers.push(fn);
  }
  function observe(Observer, callback, options) {
    const observer = new Observer(guard(callback), options);
    cleanup(() => observer.disconnect());
    return observer;
  }
  function schedule(start, ids, callback, delay) {
    if (signal.aborted) return 0;
    const id = start((...args) => {
      ids.delete(id);
      callback(...args);
    }, delay);
    ids.add(id);
    return id;
  }
  function clearTimer(id) {
    timers.delete(id);
    clearTimeout(id);
  }
  return {
    signal, cleanup, guard,
    listen(target, type, callback, options) {
      const config = typeof options === 'boolean' ? { capture: options } : options;
      target.addEventListener(type, callback, { ...config, signal });
    },
    resize: callback => observe(ResizeObserver, callback),
    intersection: (callback, options) => observe(IntersectionObserver, callback, options),
    requestAnimationFrame(fn) {
      if (signal.aborted) return 0;
      // Hold the last scene under the wipe. Keep the original cancellation
      // handle valid if history interrupts the exit and this visit resumes.
      const tick = time => {
        if (document.documentElement.classList.contains('pt-leave')) {
          frames.set(id, requestAnimationFrame(tick));
          return;
        }
        frames.delete(id);
        fn(time);
      };
      const id = requestAnimationFrame(tick);
      frames.set(id, id);
      return id;
    },
    cancelAnimationFrame(id) {
      const pending = frames.get(id);
      if (pending !== undefined) cancelAnimationFrame(pending);
      frames.delete(id);
    },
    setTimeout: (fn, ms) => schedule(setTimeout, timers, fn, ms),
    clearTimeout: clearTimer,
    setInterval(fn, ms) {
      if (signal.aborted) return 0;
      const id = setInterval(fn, ms);
      timers.add(id);
      return id;
    },
    clearInterval: clearTimer,
    idle(fn, options) {
      if (!window.requestIdleCallback) return schedule(setTimeout, timers, fn, 45);
      const id = requestIdleCallback(guard(fn), options);
      cleanup(() => cancelIdleCallback(id));
    },
    fetch: (url, options) => fetch(url, { ...options, signal }),
    worker(url, options) {
      const worker = new Worker(url, options);
      cleanup(() => worker.terminate());
      return worker;
    },
    objectURL(blob) {
      const url = URL.createObjectURL(blob);
      cleanup(() => URL.revokeObjectURL(url));
      return url;
    },
    trackGL(gl) {
      cleanup(() => {
        if (gl && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
      });
    },
    dispose() {
      controller.abort();
      frames.forEach(id => cancelAnimationFrame(id));
      timers.forEach(clearTimer);
      for (const release of disposers.reverse()) release();
      document.documentElement.classList.remove(
        'arriving', 'opening', 'locked', 'depth', 'gl', 'live', 'told',
        'landing', 'chapter-open', 'begun', 'unlit'
      );
    },
  };
}
