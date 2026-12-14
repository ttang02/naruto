/* Which places the traveller has found, and the rank that goes with it. */
import { LOCATIONS } from '../../data/world.js';
import { NarutoJournalPolicy } from '../journal-policy.js';

export function buildUiDiscovery({ actors }) {
const {
  markerObjs,
} = actors;

const $ = sel => document.querySelector(sel);
const discoveryProgressEl = $('#discovery-progress');
const discoveryCountEl = $('#discovery-count');
const discoveryRankEl = $('#discovery-rank');
const discoveryFillEl = $('#discovery-fill');
const discoverableIds = LOCATIONS
  .filter(loc => ['major', 'minor', 'battle'].includes(loc.kind))
  .map(loc => loc.id);
let discoveredLocations = new Set();
try {
  const savedDiscoveries = JSON.parse(localStorage.getItem('naruto.discovered') || '[]');
  if(Array.isArray(savedDiscoveries)){
    discoveredLocations = new Set(savedDiscoveries.filter(id => discoverableIds.includes(id)));
  }
} catch (_) {}

// The ladder lives in the journal policy, which the Carnet view also reads.
// Two copies of it drifted apart once already.
function discoveryRank(count, total){
  return NarutoJournalPolicy.rankFor(total ? count / total : 0).label;
}

function updateDiscoveryUI(){
  const total = discoverableIds.length;
  const count = discoveredLocations.size;
  const ratio = total ? count / total : 0;
  discoveryCountEl.textContent = `${count}/${total}`;
  discoveryRankEl.textContent = discoveryRank(count, total);
  discoveryFillEl.style.transform = `scaleX(${ratio})`;
  discoveryProgressEl.setAttribute('aria-valuemax', String(total));
  discoveryProgressEl.setAttribute('aria-valuenow', String(count));
  markerObjs.forEach(marker => {
    marker.dom.classList.toggle('is-discovered', discoveredLocations.has(marker.data.id));
  });
}

// The Carnet view reads the collection from here rather than from storage, so
// it always matches what the dossier badge is counting.
function listDiscoveries(){ return [...discoveredLocations]; }

function markLocationDiscovered(id){
  if(!discoverableIds.includes(id) || discoveredLocations.has(id)) return;
  discoveredLocations.add(id);
  try { localStorage.setItem('naruto.discovered', JSON.stringify([...discoveredLocations])); } catch (_) {}
  updateDiscoveryUI();
}

// What was saved last visit counts from the first frame, not from the next find.
updateDiscoveryUI();

// What the parts after this one read from it.
return {
  listDiscoveries,
  markLocationDiscovered,
};
}
