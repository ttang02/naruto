
const MIME_CANDIDATES = Object.freeze([
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
]);

function pickRecordingMime(recorder) {
  if (!recorder || typeof recorder.isTypeSupported !== 'function') return '';
  return MIME_CANDIDATES.find((mime) => recorder.isTypeSupported(mime)) || '';
}

function slug(value) {
  const normalized = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'export';
}

function fileName(base, extension, date = new Date()) {
  const part = (value) => String(value).padStart(2, '0');
  const stamp = `${date.getUTCFullYear()}${part(date.getUTCMonth() + 1)}${part(date.getUTCDate())}-${part(date.getUTCHours())}${part(date.getUTCMinutes())}${part(date.getUTCSeconds())}`;
  return `${slug(base)}-${stamp}.${String(extension || 'bin').replace(/^\./, '').toLowerCase()}`;
}

function deferRevoke(url, api = globalThis.URL, delay = 2000, schedule = globalThis.setTimeout) {
  if (!url || !api || typeof api.revokeObjectURL !== 'function') return;
  schedule(() => api.revokeObjectURL(url), delay);
}

export const NarutoMediaPolicy = Object.freeze({ pickRecordingMime, slug, fileName, deferRevoke });

// Still read by the classic chunks; removed with the loader (docs/modules-es.md).
globalThis.NarutoMediaPolicy = NarutoMediaPolicy;
