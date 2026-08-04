# Spirits Mini Replacement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the bijuu factory with the supplied nine `spiritsMini` models at scale `1.6`.

**Architecture:** Keep all bijuu creation in `src/core/scene-bootstrap.js`. Replace the prior compact helpers and factories with source-derived helpers, the nine supplied factories, and an ordered `BIJUU_FACTORIES` array.

**Tech Stack:** Browser JavaScript and Three.js r160.

## Global Constraints

- Keep all `_bijuu` fields read by `tickBijuu`.
- Set rendered scale and `baseScale` to exactly `1.6`.
- Preserve BIJUU data order, interactions, badges and auras.

---

### Task 1: Replace the bijuu factory

**Files:**
- Modify: `tests/bijuu-factory.test.mjs`
- Modify: `src/core/scene-bootstrap.js`

- [ ] Update the test to require all supplied factory names and scale `1.6`.
- [ ] Run `node --test tests/bijuu-factory.test.mjs`; expected result: fail because the prior factory names and scale remain.
- [ ] Replace the compact factory block with the supplied helper patterns and all nine `spiritsMini` factories.
- [ ] Map the existing BIJUU order to `createDuneTanuki`, `createAzureCat`, `createShellGuardian`, `createVolcanoApe`, `createIvoryStag`, `createMoonSlug`, `createSkyBeetle`, `createAbyssBull`, `createSolarFox`.
- [ ] Set `m.scale.setScalar(1.6)` and `baseScale:1.6`.
- [ ] Run the targeted test, `node --check src/core/scene-bootstrap.js`, and `node --test`; expected result: all pass.
