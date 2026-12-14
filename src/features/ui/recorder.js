/* The video recorder: captures the WebGL canvas with MediaRecorder and downloads it. */
import { NarutoMediaPolicy } from '../media-policy.js';

export function buildUiRecorder({ stage }) {
const { renderer } = stage;

/* ---------- video recorder — captures the WebGL canvas via MediaRecorder ---------- */
const recBtn = document.createElement('button');
recBtn.id = 'rec-btn';
recBtn.textContent = '🎥 REC';
recBtn.setAttribute('aria-label', 'Enregistrer une vidéo de la carte');
recBtn.style.cssText = 'position:fixed;left:390px;top:18px;z-index:67;padding:7px 13px;border-radius:18px;border:1px solid rgba(255,255,255,.18);background:rgba(20,16,10,.7);color:#f6eeda;font:600 12px system-ui;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)';
document.body.appendChild(recBtn);
let _mediaRecorder = null;
let _recStream = null;
let _recChunks = [];
let _recTimer = null;
let _recSeconds = 0;
function _recToast(msg){
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:95;padding:9px 16px;border-radius:12px;background:rgba(20,16,10,.88);color:#f6eeda;font:600 12px system-ui;box-shadow:0 14px 40px -16px rgba(0,0,0,.6)';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(()=>{ el.remove(); }, 3200);
}
function _recFormatTime(s){
  const mm = String(Math.floor(s/60)).padStart(2,'0');
  const ss = String(s%60).padStart(2,'0');
  return mm+':'+ss;
}
function stopRecording(){
  if(_mediaRecorder && _mediaRecorder.state !== 'inactive') _mediaRecorder.stop();
}
function startRecording(){
  let stream = null;
  try{
    const canvasEl = document.getElementById('scene') || renderer.domElement;
    stream = canvasEl.captureStream(30);
    _recStream = stream;
    const mimeType = NarutoMediaPolicy.pickRecordingMime(window.MediaRecorder);
    _mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    _recChunks = [];
    _mediaRecorder.addEventListener('dataavailable', e=>{ if(e.data && e.data.size > 0) _recChunks.push(e.data); });
    _mediaRecorder.addEventListener('stop', ()=>{
      clearInterval(_recTimer); _recTimer = null;
      if(_recStream){ _recStream.getTracks().forEach(track=>track.stop()); _recStream = null; }
      recBtn.textContent = '🎥 REC';
      recBtn.style.background = 'rgba(20,16,10,.7)';
      const blob = new Blob(_recChunks, { type: mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = NarutoMediaPolicy.fileName('odyssee-uzumaki', 'webm');
      document.body.appendChild(a);
      a.click();
      a.remove();
      NarutoMediaPolicy.deferRevoke(url);
    });
    _mediaRecorder.start();
    _recSeconds = 0;
    recBtn.textContent = '⏺ 00:00';
    recBtn.style.background = 'rgba(180,40,40,.75)';
    _recTimer = setInterval(()=>{
      _recSeconds++;
      recBtn.textContent = '⏺ ' + _recFormatTime(_recSeconds);
    }, 1000);
  }catch(err){
    if(stream) stream.getTracks().forEach(track=>track.stop());
    _recStream = null;
    console.error('captureStream/MediaRecorder unavailable', err);
    _recToast('⚠ Enregistrement vidéo indisponible sur ce navigateur');
  }
}
recBtn.addEventListener('click', ()=>{
  if(_mediaRecorder && _mediaRecorder.state === 'recording'){ stopRecording(); }
  else{ startRecording(); }
});

return {
  _recFormatTime,
  get _mediaRecorder() { return _mediaRecorder; },
  get _recSeconds() { return _recSeconds; },
  startRecording, stopRecording,
};
}
