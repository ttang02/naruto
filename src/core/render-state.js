/* What the renderer is currently doing, as opposed to how it is configured.

   The quality tier the reader picked, the adaptive controller that lowers it
   when frames get long, the two coarse tick budgets, and the measured frame
   rate. Declared across scene-bootstrap.js and routes-and-ui.js, and written
   from both plus the render loop — the last of the cross-chunk assignments that
   ES modules will not allow (docs/modules-es.md).

   `quality` is what the reader asked for: `auto`, `hd` or `eco`. Under `auto`
   the adaptive controller decides the tier actually in force, which is why the
   two are separate fields rather than one. */
export const renderState = {
  quality: 'auto',
  adaptive: null,
  // Timestamps for the work that does not need to happen every frame.
  nextMediumTick: 0,
  nextSlowTick: 0,
  // Measured, for the performance readout behind the backtick key.
  fps: 0,
};

// Read as a bare name by the classic chunks until the loader goes.
globalThis.renderState = renderState;
