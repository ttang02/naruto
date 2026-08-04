# Mini Bijuu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Use the supplied compact bijuu geometry and render all nine bijuu at scale `1.15`.

**Architecture:** The existing bijuu section in `src/core/scene-bootstrap.js` remains the owner of bijuu construction and animation. The old generic `makeChibiBijuu` factory is replaced by nine small source-derived factories selected by bijuu index; the existing `_bijuu` object shape is retained.

**Tech Stack:** Browser JavaScript, Three.js r160, existing scene bootstrap.

## Global Constraints

- Preserve existing bijuu locations, auras, number badges, click behavior and animation data.
- Add no dependencies or assets.
- Use scale `1.15` for each bijuu group and its `baseScale` animation value.

---

### Task 1: Protect the supplied-factory integration

**Files:**
- Create: `tests/bijuu-factory.test.mjs`
- Modify: `src/core/scene-bootstrap.js:527-637`

**Interfaces:**
- Produces `createMiniKurama`, `createMiniShukaku`, `createMiniIsobu`, `createMiniMatatabi`, `createMiniSonGoku`, `createMiniKokuo`, `createMiniSaiken`, `createMiniChomei`, `createMiniGyuki`.
- The creation loop stores `{ m, h, n, base, ph, mats, tails, baseScale, data, no }` in `_bijuu`.

- [ ] Write a static test that reads `src/core/scene-bootstrap.js` and asserts the nine compact factory names, `m.scale.setScalar(1.15)`, and `baseScale:1.15` are present.
- [ ] Run `node --test tests/bijuu-factory.test.mjs`; expected result: fail because the compact factories and scale are absent.
- [ ] Replace `makeChibiBijuu` with the supplied shared geometry helpers and compact factory functions.
- [ ] Add an ordered factory array matching the existing `BIJUU` order: Shukaku, Matatabi, Isobu, Son Goku, Kokuo, Saiken, Chomei, Gyuki, Kurama.
- [ ] Change the creation loop to use that array and set both rendered scale and `baseScale` to `1.15`.
- [ ] Run `node --test tests/bijuu-factory.test.mjs`; expected result: pass.

### Task 2: Verify runtime integrity

**Files:**
- Modify: `src/core/scene-bootstrap.js`
- Test: `tests/bijuu-factory.test.mjs`

**Interfaces:**
- `_bijuu` contains nine entries after the construction loop.
- `tickBijuu(t)` continues to read `mats`, `tails`, `baseScale`, badge and aura fields unchanged.

- [ ] Run `node --check src/core/scene-bootstrap.js`; expected result: exit code 0.
- [ ] Assert the construction loop remains `BIJUU.forEach` and pushes one entry per data record.
- [ ] Run the full `node --test` test set; expected result: no failures.
- [ ] When browser automation is available, click Kurama and Shukaku to confirm both the toast/attack interaction and smaller geometry render.
