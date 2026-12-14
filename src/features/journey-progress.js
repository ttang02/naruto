/* Which step of the journey a progress value lands on.

   The scrubber under the map reported a bare percentage, which says nothing
   about the story: 62% of what? A route's `stops` are the places Naruto passes
   through and its `steps` are the arcs between them, so a position along the
   line names an arc — "Recherche de Tsunade · ép. 81–100" — and the scrubber
   becomes a story timeline rather than a progress bar.

   Pure index arithmetic, so Node can check the boundaries without a scene. */

/* `stops` includes the departure point, so a route with five stops has four
   arcs and the checkpoint for arc i sits at i / (stops - 1) — the same
   fractions the route animation fires its bursts on. */
function stepIndexForProgress(stopCount, progress) {
  const arcs = Math.max(0, (stopCount | 0) - 1);
  if (arcs < 1) return -1;
  const clamped = Math.min(1, Math.max(0, Number(progress) || 0));
  // Standing exactly on a checkpoint names the arc that just finished, so the
  // label changes as the marker arrives rather than as it leaves.
  const index = Math.ceil(clamped * arcs);
  return Math.min(arcs, Math.max(1, index)) - 1;
}

/* The one-line label for an arc: its title, and the episodes it covers. */
function describeStep(step) {
  if (!step) return '';
  const title = step.t || step.title || '';
  const episodes = step.ep || '';
  if (!title) return '';
  return episodes ? `${title} · ép. ${episodes}` : title;
}

function labelForProgress(route, progress) {
  if (!route || !Array.isArray(route.stops) || !Array.isArray(route.steps)) return '';
  const index = stepIndexForProgress(route.stops.length, progress);
  if (index < 0) return '';
  return describeStep(route.steps[index]);
}

export const NarutoJourneyProgress = Object.freeze({
  stepIndexForProgress, describeStep, labelForProgress,
});

// Still read by the classic chunks; removed with the loader (docs/modules-es.md).
globalThis.NarutoJourneyProgress = NarutoJourneyProgress;
