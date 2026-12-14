/* How far into the night the world is: 0 is day, 1 is deep night.

   The value is written once per frame by the day/night cycle in
   routes-and-ui.js and read by anything that dims with the light — the
   constellations, the village smoke, the lamps. It used to be a `let` in that
   interface file, which meant `secondary-world.js` read a name from a file that
   loads after it: the last forward reference in the graph, and the last thing
   standing between the load order and a valid topological one
   (docs/modules-es.md).

   A holder rather than a number, because the readers need the current value and
   an exported binding copied at import time would freeze at zero.

   `mode` is what the reader asked for — `auto` runs the sixty-second cycle,
   `day` and `night` pin it — and `level` is where that lands. The Shinobi
   Center writes the mode and the interface reads it, which is a second file
   assigning a third file's `let`: legal between classic scripts, impossible
   between modules. */
export const dayNight = { mode: 'day', level: 0 };

// Read as a bare name by the classic chunks until the loader goes.
globalThis.dayNight = dayNight;
