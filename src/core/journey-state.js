/* Where Naruto is along the active route, and what shape he is in.

   Six files read this and three write it: the interface starts and scrubs the
   route, the effects read the position to place the aura and the pursuit
   readout, and the render loop advances it every frame. It lived as seven
   `let`s in actors-and-markers.js that the other files assigned directly —
   which classic scripts allow and ES modules forbid outright: you cannot assign
   to an imported binding. Naming the state is therefore not a tidying pass but
   the thing that makes step 4 possible at all (docs/modules-es.md).

   A holder rather than seven exports, for the same reason `dayNight` is one:
   the readers need the current value, and an exported binding copied at import
   time would freeze at its initial value. */
export const journeyState = {
  // 0 → 1 along the active route's curve.
  t: 0,
  // The previous frame's `t`, so a checkpoint crossing can be detected.
  previousT: 0,
  // Walking drives the stride animation; animating drives the route drawing.
  walking: false,
  animating: false,
  // The camera rides along when the reader asks it to.
  following: false,
  // Playback speed, 0.4 → 2.0, from the HUD slider.
  speed: 1,
  // base · sage · kyubi · rikudo — the transformation the route has reached.
  form: 'base',
};

// Read as a bare name by the classic chunks until the loader goes.
globalThis.journeyState = journeyState;
