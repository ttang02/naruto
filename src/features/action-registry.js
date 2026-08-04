(function attachActionRegistry(root) {
  function normalizeAction(action) {
    if (!action || typeof action.id !== 'string' || !action.id) throw new TypeError('Action id is required');
    if (typeof action.group !== 'string' || !action.group) throw new TypeError(`Action group is required: ${action.id}`);
    if (typeof action.label !== 'string' || !action.label) throw new TypeError(`Action label is required: ${action.id}`);
    if (typeof action.run !== 'function') throw new TypeError(`Action run is required: ${action.id}`);
    return Object.freeze({
      id: action.id,
      group: action.group,
      label: action.label,
      description: typeof action.description === 'string' ? action.description : '',
      icon: typeof action.icon === 'string' ? action.icon : 'dot',
      run: action.run,
      isActive: typeof action.isActive === 'function' ? action.isActive : () => false,
      isSupported: typeof action.isSupported === 'function' ? action.isSupported : () => true,
      stateLabel: typeof action.stateLabel === 'function' ? action.stateLabel : () => '',
    });
  }

  function create(actions = [], options = {}) {
    const emit = typeof options.emit === 'function' ? options.emit : () => {};
    const normalized = [];
    const byId = new Map();

    for (const input of actions) {
      const action = normalizeAction(input);
      if (byId.has(action.id)) throw new Error(`Duplicate action id: ${action.id}`);
      byId.set(action.id, action);
      normalized.push(action);
    }
    Object.freeze(normalized);

    async function execute(id) {
      const action = byId.get(id);
      if (!action) return { ok: false, id, error: new Error(`Unknown action: ${id}`) };
      try {
        if (!(await action.isSupported())) return { ok: false, id, unsupported: true };
        const value = await action.run();
        emit('naruto:action-triggered', { id });
        return { ok: true, id, value };
      } catch (error) {
        return { ok: false, id, error: error instanceof Error ? error : new Error(String(error)) };
      }
    }

    return Object.freeze({
      all: () => normalized.slice(),
      list: group => normalized.filter(action => action.group === group),
      get: id => byId.get(id) || null,
      execute,
    });
  }

  root.NarutoActionRegistry = Object.freeze({ create });
})(globalThis);
