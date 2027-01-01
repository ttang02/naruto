/* Which tailed beasts wear a model sculpted in Blender.

   Reads assets/beasts/beasts.json. An entry:
     { "tails": 9,               which beast, by its number of tails
       "file": "renard.glb",     in assets/beasts
       "enabled": true }         false: only shown with ?sculpt=1 in the address

   Pure, so Node checks it. Anything malformed is dropped with a reason. */

const FILE = /^[\w-]{1,64}\.glb$/;

function resolve(manifest, { preview = false } = {}) {
  const models = [];
  const rejected = [];
  const seen = new Set();
  for (const entry of Array.isArray(manifest?.assets) ? manifest.assets : []) {
    const tails = entry?.tails;
    const reject = (reason) => rejected.push({ tails: tails ?? '(none)', reason });
    if (!Number.isInteger(tails) || tails < 1 || tails > 9) { reject('tails must be a whole number from 1 to 9'); continue; }
    if (seen.has(tails)) { reject('this beast is listed twice'); continue; }
    seen.add(tails);
    if (!FILE.test(entry.file ?? '')) { reject('file must be a .glb name in assets/beasts'); continue; }
    if (entry.enabled === false && !preview) continue;
    models.push({ tails, file: entry.file });
  }
  return { models, rejected };
}

const wantsPreview = (search) => new URLSearchParams(search).get('sculpt') === '1';

export const NarutoBeastManifest = Object.freeze({ resolve, wantsPreview });
