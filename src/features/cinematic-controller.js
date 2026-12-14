/* One cinematic at a time: activating a scene stops the one before it. Pure,
   so Node checks it; the scenes it switches between are wired in
   ./cinematics.js. */
const create = (function attachCinematicController(root) {
  'use strict';

  function create(definitions, options = {}) {
    const scenes = new Map(Object.entries(definitions || {}));
    const emit = typeof options.emit === 'function' ? options.emit : () => {};
    let current = null;

    function scene(id) {
      const value = scenes.get(id);
      if (!value) throw new Error(`Unknown cinematic: ${id}`);
      return value;
    }

    function deactivate() {
      if (!current) return false;
      const id = current;
      current = null;
      scene(id).stop?.();
      emit('naruto:cinematic-stopped', { id });
      return true;
    }

    function activate(id) {
      const next = scene(id);
      if (current === id) return false;
      deactivate();
      next.start?.();
      current = id;
      emit('naruto:cinematic-started', { id });
      return true;
    }

    function toggle(id) {
      if (current === id) return deactivate();
      return activate(id);
    }

    function tick(time, delta) {
      if (!current) return;
      const active = scene(current);
      active.tick?.(time, delta);
      if (typeof active.isRunning === 'function' && !active.isRunning()) {
        const id = current;
        current = null;
        emit('naruto:cinematic-stopped', { id, completed: true });
      }
    }

    return Object.freeze({ activate, deactivate, toggle, tick, activeId: () => current, isActive: id => current === id });
  }

  root.NarutoCinematicController = Object.freeze({ create });
  return create;
})(globalThis);

export { create as createCinematicController };
