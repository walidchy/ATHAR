/*
 * Runs in the page before any of its own code.
 *
 * A photograph of the page at this size takes longer than a thirtieth of a second, so the page cannot be filmed in
 * real time without losing frames. Its time is held instead: animation frames, timers and CSS animations move on only
 * when the camera says so, one frame of film at a time.
 */
(() => {
  const raf = window.requestAnimationFrame.bind(window);
  const cancelRaf = window.cancelAnimationFrame.bind(window);
  const real = {
    now: performance.now.bind(performance),
    setTimeout: window.setTimeout.bind(window),
    clearTimeout: window.clearTimeout.bind(window),
    setInterval: window.setInterval.bind(window),
    clearInterval: window.clearInterval.bind(window),
  };

  let held = false;
  let now = 0;
  // far above the ids a browser hands out, so that the two kinds are never confused
  let ids = 1e9;
  const frames = new Map();
  const timers = new Map();
  const animations = new WeakMap();

  performance.now = () => (held ? now : real.now());

  window.requestAnimationFrame = (callback) => {
    const id = ++ids;
    if (held) {
      frames.set(id, callback);
      return id;
    }
    const native = raf((at) => {
      frames.delete(id);
      // asked for before the clock was held, due after: it waits for the camera like the others
      if (held) frames.set(id, callback);
      else callback(at);
    });
    frames.set(id, { native });
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    const entry = frames.get(id);
    if (entry?.native) cancelRaf(entry.native);
    frames.delete(id);
  };

  /** Very short waits are plumbing (a promise, a scheduler), not something anyone sees: they stay real. */
  const PLUMBING = 20;
  window.setTimeout = (callback, wait = 0, ...rest) => {
    if (!held || wait < PLUMBING || typeof callback !== "function") return real.setTimeout(callback, wait, ...rest);
    const id = ++ids;
    timers.set(id, { at: now + wait, run: () => callback(...rest) });
    return id;
  };
  window.setInterval = (callback, wait = 0, ...rest) => {
    if (!held || typeof callback !== "function") return real.setInterval(callback, wait, ...rest);
    const id = ++ids;
    timers.set(id, { at: now + wait, every: Math.max(wait, 1), run: () => callback(...rest) });
    return id;
  };
  window.clearTimeout = window.clearInterval = (id) => {
    if (timers.delete(id)) return;
    real.clearTimeout(id);
    real.clearInterval(id);
  };

  const guarded = (run) => {
    try {
      run();
    } catch (error) {
      reportError(error);
    }
  };

  const moveAnimations = (by) => {
    for (const animation of document.getAnimations()) {
      let known = animations.get(animation);
      if (!known) {
        known = { time: by === null ? Number(animation.currentTime ?? 0) : 0 };
        animations.set(animation, known);
        animation.pause();
      } else if (by !== null) known.time += by * (animation.playbackRate || 1);
      const end = Number(animation.effect?.getComputedTiming().endTime ?? Infinity);
      if (known.time >= end) animation.finish();
      else animation.currentTime = known.time;
    }
  };

  const painted = () => new Promise((resolve) => raf(() => raf(resolve)));

  window.__clock = {
    hold() {
      now = real.now();
      held = true;
      moveAnimations(null);
      return painted();
    },
    async step(by) {
      now += by;
      for (const [id, timer] of [...timers]) {
        if (timer.at > now || !timers.has(id)) continue;
        if (timer.every) timer.at += timer.every;
        else timers.delete(id);
        guarded(timer.run);
      }
      const due = [...frames.entries()].filter(([, entry]) => typeof entry === "function");
      for (const [id, callback] of due) {
        if (!frames.delete(id)) continue;
        guarded(() => callback(now));
      }
      // what the callbacks changed may start transitions: a turn of the loop lets React write to the page first
      await new Promise((resolve) => real.setTimeout(resolve, 0));
      moveAnimations(by);
      await painted();
    },
  };
})();
