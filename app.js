// Gideon Standalone App (computers & phones)
const BUILD_TAG = 'v4';
import { GideonLocalAI, MODEL_CATALOG, detectWebGPU } from './ai.js?v=4';
import {
  groundQuery,
  buildGroundingInstruction,
  enforceAccuracyGuard,
  buildFallbackGroundedReply,
} from './knowledge.js?v=4';
import {
  getPrefs,
  savePrefs,
  resetPrefs,
  listNotes,
  deleteNote,
  listPlans,
  deletePlan,
  formatPlanMarkdown,
  loadHistory,
  saveHistory,
  clearHistory,
  tryPhoneSkill,
  formatDuration,
} from './skills.js?v=4';
import {
  handleVoiceRequest,
  parseVoiceRequest,
  defaultVoice,
  findSavedVoice,
  describeVoice,
  sortVoices,
  voiceId,
} from './voices.js?v=4';
import { createMessageQueue, combineQueuedMessages, takeNewSentences } from './queue.js?v=4';

const chat = document.getElementById('chat');
const form = document.getElementById('composer');
const input = document.getElementById('text');
const sendBtn = document.getElementById('send');
const mic = document.getElementById('mic');
const orb = document.getElementById('orb');
const statusLine = document.getElementById('statusLine');
const voiceToggle = document.getElementById('voiceToggle');
const resetBtn = document.getElementById('resetBtn');
const convoBtn = document.getElementById('convoBtn');
const convoIcon = document.getElementById('convoIcon');
const convoLabel = document.getElementById('convoLabel');
const corgiWrap = document.getElementById('corgiWrap');
const corgiHead = document.querySelector('.corgi-head');
const statePill = document.getElementById('statePill');
const stateText = document.getElementById('stateText');
const mouthSmile = document.getElementById('mouthSmile');
const mouthOpenGroup = document.getElementById('mouthOpenGroup');
const mouthCavity = document.getElementById('mouthCavity');
const mouthTongue = document.getElementById('mouthTongue');

const aiBar = document.getElementById('aiBar');
const aiStatusText = document.getElementById('aiStatusText');
const loadAiBtn = document.getElementById('loadAiBtn');
const aiProgressWrap = document.getElementById('aiProgressWrap');
const aiProgressFill = document.getElementById('aiProgressFill');

const timerBanner = document.getElementById('timerBanner');
const timerText = document.getElementById('timerText');
const cancelTimerBtn = document.getElementById('cancelTimerBtn');
const stageEl = document.getElementById('stage');
const audioError = document.getElementById('audioError');
const audioErrorText = document.getElementById('audioErrorText');
const dismissAudioErr = document.getElementById('dismissAudioErr');
const testVoiceBtn = document.getElementById('testVoiceBtn');
function showAudioError(msg) { audioErrorText.textContent = msg; audioError.classList.remove('hidden'); }
function clearAudioError() { audioError.classList.add('hidden'); }
dismissAudioErr.onclick = clearAudioError;

const savedBtn = document.getElementById('savedBtn');
const savedModal = document.getElementById('savedModal');
const closeSavedBtn = document.getElementById('closeSavedBtn');
const tabPlans = document.getElementById('tabPlans');
const tabNotes = document.getElementById('tabNotes');
const savedBody = document.getElementById('savedBody');

const settingsBtn = document.getElementById('settingsBtn');
const settingsModal = document.getElementById('settingsModal');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const modelSelect = document.getElementById('modelSelect');
const customGreetingInput = document.getElementById('customGreetingInput');
const customInstrInput = document.getElementById('customInstrInput');
const voiceRateInput = document.getElementById('voiceRateInput');
const voiceRateVal = document.getElementById('voiceRateVal');
const voiceSelect = document.getElementById('voiceSelect');
const previewVoiceBtn = document.getElementById('previewVoiceBtn');
const voiceSelectNote = document.getElementById('voiceSelectNote');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const resetSettingsBtn = document.getElementById('resetSettingsBtn');
const ownerNameInput = document.getElementById('ownerNameInput');
const shareBtn = document.getElementById('shareBtn');
const shareSettingsBtn = document.getElementById('shareSettingsBtn');
const nameHint = document.getElementById('nameHint');
const nameHintInput = document.getElementById('nameHintInput');
const nameHintSave = document.getElementById('nameHintSave');
const nameHintSkip = document.getElementById('nameHintSkip');

// The user's chosen name (stored only in this browser), or '' for neutral phrasing.
function ownerLabel() {
  return prefs && typeof prefs.owner === 'string' ? prefs.owner.trim() : '';
}
function helloLine() {
  const n = ownerLabel();
  return n ? 'Hello ' + n + '!' : 'Hello!';
}
function nameComma() {
  const n = ownerLabel();
  return n ? ', ' + n : '';
}

const ai = new GideonLocalAI();
let prefs = getPrefs();
// v4: phones that still have the old default model (Llama 3.2 1B) and never picked
// a model themselves are moved to the faster Qwen 2.5 0.5B default.
if (!prefs.speedDefaultV4) {
  const patch = { speedDefaultV4: true };
  if (!prefs.modelChosenByUser && prefs.modelId === 'Llama-3.2-1B-Instruct') patch.modelId = 'Qwen2.5-0.5B-Instruct';
  prefs = savePrefs(patch);
}
let history = loadHistory();
let activeSavedTab = 'plans';

// --- Visual State & Corgi Lip-Sync ---
const STATE_LABELS = {
  idle: 'Ready',
  listening: 'Listening…',
  thinking: 'Thinking…',
  speaking: 'Speaking…',
};

function setVisualState(state) {
  orb.className = 'orb' + (state === 'idle' ? '' : (' ' + state));
  corgiWrap.setAttribute('data-state', state);
  statePill.setAttribute('data-state', state);
  stateText.textContent = STATE_LABELS[state] || 'Ready';
}

// Natural random blinking
(function scheduleBlink() {
  const wait = 2600 + Math.random() * 3200;
  setTimeout(() => {
    corgiWrap.classList.add('blinking');
    setTimeout(() => {
      corgiWrap.classList.remove('blinking');
      scheduleBlink();
    }, 125);
  }, wait);
})();

let lipSyncRaf = null;
let speakingPulse = 0;

function setMouthOpen(level) {
  const clamped = Math.max(0, Math.min(1, level));
  if (clamped < 0.06) {
    mouthOpenGroup.setAttribute('opacity', '0');
    mouthSmile.setAttribute('opacity', '1');
    corgiHead.style.transform = '';
    return;
  }
  mouthOpenGroup.setAttribute('opacity', '1');
  mouthSmile.setAttribute('opacity', '0');
  const ry = 3.5 + clamped * 11.5;
  const rx = 12 + clamped * 4.5;
  mouthCavity.setAttribute('ry', ry.toFixed(1));
  mouthCavity.setAttribute('rx', rx.toFixed(1));
  mouthCavity.setAttribute('cy', (143 + ry * 0.45).toFixed(1));
  mouthTongue.setAttribute('cy', (145 + ry * 0.72).toFixed(1));
  mouthTongue.setAttribute('ry', Math.max(2, ry * 0.36).toFixed(1));
  const bob = (clamped * 2.4).toFixed(2);
  corgiHead.style.transform = 'translateY(' + bob + 'px)';
}

function startLipSync() {
  stopLipSync();
  const t0 = performance.now();
  function frame(now) {
    if (!speaking) {
      setMouthOpen(0);
      lipSyncRaf = null;
      return;
    }
    const elapsed = (now - t0) / 1000;
    speakingPulse = Math.max(0, speakingPulse * 0.86);
    const cadence = 0.22 + 0.48 * Math.abs(Math.sin(elapsed * 11.2) * Math.cos(elapsed * 4.1));
    setMouthOpen(Math.min(1, Math.max(cadence, speakingPulse)));
    lipSyncRaf = requestAnimationFrame(frame);
  }
  lipSyncRaf = requestAnimationFrame(frame);
}

function stopLipSync() {
  if (lipSyncRaf) {
    cancelAnimationFrame(lipSyncRaf);
    lipSyncRaf = null;
  }
  setMouthOpen(0);
  corgiHead.style.transform = '';
}

// --- Speech Synthesis (saved choice, otherwise British Male voice on Android) ---
let preferredVoice = null;
function allVoices() {
  if (!('speechSynthesis' in window)) return [];
  try { return window.speechSynthesis.getVoices() || []; } catch { return []; }
}
function pickVoice() {
  const voices = allVoices();
  if (!voices.length) return null;
  preferredVoice = findSavedVoice(voices, prefs) || defaultVoice(voices);
  return preferredVoice;
}
function waitForVoices(timeoutMs = 1500) {
  const now = allVoices();
  if (now.length || !('speechSynthesis' in window)) return Promise.resolve(now);
  return new Promise((resolve) => {
    let done = false;
    const finish = () => { if (done) return; done = true; resolve(allVoices()); };
    try { window.speechSynthesis.addEventListener('voiceschanged', finish, { once: true }); } catch {}
    setTimeout(finish, timeoutMs);
  });
}
if ('speechSynthesis' in window) {
  pickVoice();
  try { window.speechSynthesis.addEventListener('voiceschanged', () => { pickVoice(); refreshVoiceSelect(); }); } catch {}
}

let speaking = false;
let speechSession = 0;

// Stop Gideon's current speech right away (used when the user sends or says something new).
function interruptSpeech() {
  speechSession++;
  try { window.speechSynthesis.cancel(); } catch {}
  stopLipSync();
  speaking = false;
}
let audioUnlocked = false;
let sharedAudioCtx = null;

function unlockAudio() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
      if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume().catch(() => {});
      const buf = sharedAudioCtx.createBuffer(1, 1, 22050);
      const src = sharedAudioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(sharedAudioCtx.destination);
      src.start(0);
    }
    if ('speechSynthesis' in window) {
      pickVoice();
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    }
    audioUnlocked = true;
  } catch {}
}

function splitIntoChunks(text) {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const raw = clean.match(/[^.!?]+[.!?]*/g) || [clean];
  const chunks = [];
  let cur = '';
  for (const s of raw) {
    if ((cur + ' ' + s).trim().length > 180 && cur) {
      chunks.push(cur.trim());
      cur = s;
    } else {
      cur = (cur + ' ' + s).trim();
    }
  }
  if (cur) chunks.push(cur.trim());
  return chunks;
}

function speakChunk(chunk) {
  return new Promise((resolve) => {
    const utt = new SpeechSynthesisUtterance(chunk);
    const v = preferredVoice || pickVoice();
    if (v) utt.voice = v;
    utt.lang = (v && v.lang) || 'en-GB';
    utt.rate = prefs.voiceRate || 1.0;
    utt.pitch = prefs.voicePitch || 1.0;

    let done = false;
    let started = false;
    const finish = (errMsg) => {
      if (done) return;
      done = true;
      clearTimeout(startGuard);
      clearTimeout(endGuard);
      resolve(errMsg || null);
    };

    utt.onstart = () => {
      started = true;
      clearAudioError();
    };
    utt.onboundary = () => {
      started = true;
      speakingPulse = 0.95;
    };
    utt.onend = () => finish(null);
    utt.onerror = (ev) => {
      const code = (ev && ev.error) || 'unknown';
      if (code === 'canceled' || code === 'interrupted') {
        finish(null);
      } else {
        finish('Voice playback failed (' + code + '). Check your phone media volume and tap Test.');
      }
    };

    // Detect silently blocked speech on mobile Chrome if onstart never fires
    const startGuard = setTimeout(() => {
      if (!started && !done) {
        finish('Audio playback appears blocked or silent. Check your phone media volume and tap Test.');
      }
    }, 3000);

    const endGuard = setTimeout(() => finish(null), Math.max(7000, chunk.length * 120));

    try {
      if (window.speechSynthesis.paused) window.speechSynthesis.resume();
      window.speechSynthesis.speak(utt);
    } catch (e) {
      finish('Audio playback failed: ' + (e && e.message ? e.message : String(e)));
    }
  });
}

async function speak(text, forceSpeak = false) {
  if ((!voiceToggle.checked && !forceSpeak) || !text) return;
  if (!('speechSynthesis' in window)) {
    showAudioError('Spoken voice is not supported in this browser. Open Gideon in Chrome on Android.');
    return;
  }
  try { window.speechSynthesis.cancel(); } catch {}
  const mySession = ++speechSession;
  speaking = true;
  spokenText = text;
  setVisualState('speaking');
  startLipSync();

  const chunks = splitIntoChunks(text);
  let lastErr = null;
  for (const ch of chunks) {
    if (!speaking || mySession !== speechSession) break;
    const err = await speakChunk(ch);
    if (err) {
      lastErr = err;
      break;
    }
  }

  if (mySession !== speechSession) return; // interrupted by a new message
  stopLipSync();
  speaking = false;
  setVisualState('idle');
  if (lastErr) showAudioError(lastErr);
}

testVoiceBtn.onclick = () => {
  unlockAudio();
  clearAudioError();
  speak(helloLine() + ' Gideon here, loud and clear.', true);
};

// --- Chat UI ---
function addMsg(text, who, sources = []) {
  const d = document.createElement('div');
  d.className = 'msg ' + who;
  if (who === 'bot') {
    const w = document.createElement('span');
    w.className = 'who';
    w.textContent = 'GIDEON';
    d.appendChild(w);
  }
  d.appendChild(document.createTextNode(text));

  if (who === 'bot' && sources && sources.length) {
    const srcWrap = document.createElement('div');
    srcWrap.className = 'sources';
    for (const s of sources) {
      const a = document.createElement('a');
      a.className = 'source-link';
      a.href = s.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = 'Source: ' + s.title;
      srcWrap.appendChild(a);
    }
    d.appendChild(srcWrap);
  }

  chat.appendChild(d);
  chat.scrollTop = chat.scrollHeight;
  return d;
}

// --- Continuous Conversation & Speech Recognition ---
// Listening stays on while Gideon is thinking AND while Gideon is speaking, so
// follow-up messages are never lost and the user can interrupt Gideon by talking.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const END_CONVO_RE = /^(?:hey\s+gideon[,\s]+)?(?:stop\s+conversation|end\s+conversation|goodbye\s+gideon|bye\s+gideon|stop\s+listening|that'?s\s+all\s+gideon)[.!]*$/i;

let rec = null;
let listening = false;
let recStarting = false;
let conversationMode = false;
let manualListen = false; // single mic tap outside conversation mode
let restartTimer = null;
let busy = false;
let micBlocked = false;
let restartFailures = 0;
let spokenText = ''; // what Gideon is saying right now (echo filter)

function wantsListening() {
  return !micBlocked && (conversationMode || manualListen);
}

function stopRecognition() {
  if (restartTimer) {
    clearTimeout(restartTimer);
    restartTimer = null;
  }
  manualListen = false;
  if (rec && (listening || recStarting)) {
    try { rec.abort(); } catch { try { rec.stop(); } catch {} }
  }
  listening = false;
  recStarting = false;
  mic.classList.remove('on');
}

function startRecognition() {
  if (!rec || listening || recStarting || !wantsListening()) return;
  try {
    recStarting = true;
    rec.start();
  } catch {
    recStarting = false;
    // Usually "already started"; retry shortly if we still want to listen.
    scheduleRestart(500);
  }
}

function scheduleRestart(delayMs = 300) {
  if (!wantsListening()) return;
  if (restartTimer) clearTimeout(restartTimer);
  const backoff = Math.min(2500, delayMs + restartFailures * 250);
  restartTimer = setTimeout(() => {
    restartTimer = null;
    if (wantsListening() && !listening && !recStarting) startRecognition();
  }, backoff);
}

function normWords(s) {
  return (s || '').toLowerCase().replace(/[^a-z0-9'\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

// True when a transcript is (probably) Gideon hearing its own voice.
function isEchoOfGideon(transcript) {
  if (!speaking) return false;
  const t = normWords(transcript);
  const said = normWords(spokenText);
  if (!t) return true;
  if (said && said.includes(t)) return true;
  const tw = t.split(' ');
  if (said && tw.length >= 2) {
    const sw = new Set(said.split(' '));
    const hits = tw.filter((w) => sw.has(w)).length;
    if (hits / tw.length >= 0.75) return true;
  }
  return false;
}

function updateConvoButton() {
  if (conversationMode) {
    convoBtn.classList.add('active');
    convoIcon.textContent = '⏹️';
    convoLabel.textContent = 'End Conversation';
  } else {
    convoBtn.classList.remove('active');
    convoIcon.textContent = '🎙️';
    convoLabel.textContent = 'Start Conversation';
  }
}

async function startConversation() {
  unlockAudio();
  clearAudioError();
  voiceToggle.checked = true;
  if (!SR) {
    addMsg('Voice recognition is not available in this browser. Use Chrome or Edge over HTTPS, or type below.', 'bot');
    return;
  }
  micBlocked = false;
  conversationMode = true;
  stageEl.classList.add('in-convo');
  updateConvoButton();
  await speak('I am listening' + nameComma() + '.', true);
  if (conversationMode) startRecognition();
}

function endConversation(silent) {
  conversationMode = false;
  stageEl.classList.remove('in-convo');
  updateConvoButton();
  stopRecognition();
  interruptSpeech();
  setVisualState('idle');
  if (!silent) {
    addMsg('Conversation ended. Tap Start Conversation whenever you want to talk again' + nameComma() + '.', 'bot');
  }
}

function handleTranscript(transcript) {
  const t = (transcript || '').trim();
  if (!t) return;
  if (isEchoOfGideon(t)) return;
  if (END_CONVO_RE.test(t)) {
    addMsg(t, 'user');
    endConversation(false);
    return;
  }
  if (!conversationMode) manualListen = false;
  send(t);
}

if (SR) {
  rec = new SR();
  rec.lang = 'en-US';
  rec.continuous = true;
  rec.interimResults = true;

  rec.onstart = () => {
    recStarting = false;
    listening = true;
    restartFailures = 0;
    mic.classList.add('on');
    if (!busy && !speaking) setVisualState('listening');
  };

  rec.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      const transcript = (res[0] && res[0].transcript || '').trim();
      if (!res.isFinal) {
        if (transcript && !speaking && !busy) statusLine.dataset.interim = transcript;
        continue;
      }
      handleTranscript(transcript);
    }
  };

  rec.onerror = (e) => {
    recStarting = false;
    const err = e && e.error;
    if (err === 'not-allowed' || err === 'service-not-allowed') {
      micBlocked = true;
      listening = false;
      mic.classList.remove('on');
      if (conversationMode) endConversation(true);
      addMsg('Microphone permission was blocked. Allow microphone access in your browser site settings to use voice.', 'bot');
      return;
    }
    if (err === 'aborted') return; // we stopped it on purpose, or it will fire onend
    if (err !== 'no-speech') restartFailures++;
    if (restartFailures > 12) {
      restartFailures = 0;
      scheduleRestart(3000);
      return;
    }
    scheduleRestart(err === 'no-speech' ? 200 : 600);
  };

  rec.onend = () => {
    listening = false;
    recStarting = false;
    if (wantsListening()) {
      mic.classList.add('on');
      scheduleRestart(150);
    } else {
      mic.classList.remove('on');
      if (!busy && !speaking) setVisualState('idle');
    }
  };
}

convoBtn.onclick = () => {
  if (conversationMode) endConversation(false);
  else startConversation();
};

mic.onclick = () => {
  if (!SR) {
    addMsg('Voice input needs Chrome or Edge over HTTPS.', 'bot');
    return;
  }
  unlockAudio();
  if (conversationMode) return;
  if (listening || manualListen) {
    stopRecognition();
    if (!busy && !speaking) setVisualState('idle');
  } else {
    micBlocked = false;
    manualListen = true;
    startRecognition();
  }
};

// Watchdog: if listening should be on but the recognizer silently died, revive it.
setInterval(() => {
  if (wantsListening() && !listening && !recStarting && !restartTimer) startRecognition();
}, 2500);

// --- Timer ---
let timerInterval = null;
let timerEndAt = 0;

function playChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.7);
  } catch {}
}

function startTimer(seconds) {
  cancelTimer();
  timerEndAt = Date.now() + seconds * 1000;
  timerBanner.classList.remove('hidden');
  const tick = () => {
    const left = Math.max(0, Math.ceil((timerEndAt - Date.now()) / 1000));
    timerText.textContent = '⏱️ ' + formatDuration(left) + ' left';
    if (left <= 0) {
      cancelTimer();
      playChime();
      if (navigator.vibrate) navigator.vibrate([250, 120, 250]);
      const msg = 'Time is up' + nameComma() + '! Your timer has finished.';
      addMsg(msg, 'bot');
      speak(msg);
    }
  };
  tick();
  timerInterval = setInterval(tick, 500);
}

function cancelTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  timerBanner.classList.add('hidden');
}

cancelTimerBtn.onclick = () => {
  cancelTimer();
  addMsg('Timer cancelled.', 'bot');
};

// --- Download / Share Helpers ---
function downloadTextFile(filename, text) {
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function shareText(title, text) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return;
    } catch {}
  }
  downloadTextFile(title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.md', text);
}

// --- Saved Drawer ---
function renderSaved() {
  savedBody.innerHTML = '';
  tabPlans.classList.toggle('active', activeSavedTab === 'plans');
  tabNotes.classList.toggle('active', activeSavedTab === 'notes');

  if (activeSavedTab === 'plans') {
    const plans = listPlans();
    if (!plans.length) {
      savedBody.innerHTML = '<p class="small-note">No invention plans saved yet. Brainstorm an idea and tap "Save plan"!</p>';
      return;
    }
    for (const p of plans) {
      const card = document.createElement('div');
      card.className = 'saved-item';
      card.innerHTML =
        '<div class="saved-item-title"></div>' +
        '<div class="saved-item-meta"></div>' +
        '<div class="saved-item-actions"></div>';
      card.querySelector('.saved-item-title').textContent = p.title;
      card.querySelector('.saved-item-meta').textContent =
        new Date(p.createdAt).toLocaleString() + (p.summary ? (' · ' + p.summary.slice(0, 120)) : '');
      const actions = card.querySelector('.saved-item-actions');

      const dlBtn = document.createElement('button');
      dlBtn.className = 'ghost-btn';
      dlBtn.textContent = 'Download .md';
      dlBtn.onclick = () => {
        const slug = p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'plan';
        downloadTextFile(slug + '.md', formatPlanMarkdown(p));
      };

      const shBtn = document.createElement('button');
      shBtn.className = 'ghost-btn';
      shBtn.textContent = 'Share';
      shBtn.onclick = () => shareText(p.title, formatPlanMarkdown(p));

      const delBtn = document.createElement('button');
      delBtn.className = 'ghost-btn';
      delBtn.textContent = 'Delete';
      delBtn.onclick = () => { deletePlan(p.id); renderSaved(); };

      actions.append(dlBtn, shBtn, delBtn);
      savedBody.appendChild(card);
    }
  } else {
    const notes = listNotes();
    if (!notes.length) {
      savedBody.innerHTML = '<p class="small-note">No notes saved yet. Say "take a note: ..." to save one.</p>';
      return;
    }
    for (const n of notes) {
      const card = document.createElement('div');
      card.className = 'saved-item';
      card.innerHTML =
        '<div class="saved-item-title"></div>' +
        '<div class="saved-item-meta"></div>' +
        '<div class="saved-item-actions"></div>';
      card.querySelector('.saved-item-title').textContent = n.text;
      card.querySelector('.saved-item-meta').textContent = new Date(n.createdAt).toLocaleString();
      const actions = card.querySelector('.saved-item-actions');

      const delBtn = document.createElement('button');
      delBtn.className = 'ghost-btn';
      delBtn.textContent = 'Delete';
      delBtn.onclick = () => { deleteNote(n.id); renderSaved(); };
      actions.append(delBtn);
      savedBody.appendChild(card);
    }
  }
}

savedBtn.onclick = () => { renderSaved(); savedModal.classList.remove('hidden'); };
closeSavedBtn.onclick = () => savedModal.classList.add('hidden');
tabPlans.onclick = () => { activeSavedTab = 'plans'; renderSaved(); };
tabNotes.onclick = () => { activeSavedTab = 'notes'; renderSaved(); };

// --- Settings Drawer ---
function populateSettings() {
  modelSelect.innerHTML = '';
  for (const m of MODEL_CATALOG) {
    const opt = document.createElement('option');
    opt.value = m.key;
    opt.textContent = m.label + ' (' + m.downloadSize + ')';
    if (m.key === prefs.modelId) opt.selected = true;
    modelSelect.appendChild(opt);
  }
  if (ownerNameInput) ownerNameInput.value = prefs.owner || '';
  customGreetingInput.value = prefs.customGreeting || '';
  customInstrInput.value = prefs.customInstructions || '';
  voiceRateInput.value = String(prefs.voiceRate || 1.0);
  voiceRateVal.textContent = Number(voiceRateInput.value).toFixed(2) + 'x';
  refreshVoiceSelect();
}

function refreshVoiceSelect() {
  if (!voiceSelect) return;
  const voices = allVoices();
  const prevChoice = voiceSelect.dataset.dirty === '1' ? voiceSelect.value : null;
  voiceSelect.innerHTML = '';
  const auto = document.createElement('option');
  auto.value = '';
  const d = defaultVoice(voices);
  auto.textContent = 'Default' + (d ? ' (' + describeVoice(d) + ')' : ' (British male if available)');
  voiceSelect.appendChild(auto);
  for (const v of sortVoices(voices)) {
    const opt = document.createElement('option');
    opt.value = voiceId(v);
    opt.textContent = describeVoice(v) + (v.localService === false ? ' - online' : '');
    voiceSelect.appendChild(opt);
  }
  const saved = findSavedVoice(voices, prefs);
  voiceSelect.value = prevChoice !== null ? prevChoice : (saved ? voiceId(saved) : '');
  if (voiceSelectNote) {
    voiceSelectNote.textContent = voices.length
      ? voices.length + ' voice' + (voices.length === 1 ? '' : 's') + ' available from this phone. You can also say "use a female voice", "sound Australian", "speak faster", or "what voices can you use".'
      : "No voices reported by this browser yet. Voices come from your phone's text-to-speech engine.";
  }
}

if (voiceSelect) voiceSelect.onchange = () => { voiceSelect.dataset.dirty = '1'; };

voiceRateInput.oninput = () => {
  voiceRateVal.textContent = Number(voiceRateInput.value).toFixed(2) + 'x';
};

settingsBtn.onclick = () => { populateSettings(); settingsModal.classList.remove('hidden'); };
closeSettingsBtn.onclick = () => settingsModal.classList.add('hidden');

previewVoiceBtn.onclick = () => {
  unlockAudio();
  const voices = allVoices();
  const chosen = voiceSelect.value ? voices.find((v) => voiceId(v) === voiceSelect.value) : defaultVoice(voices);
  const before = preferredVoice;
  const beforeRate = prefs.voiceRate;
  if (chosen) preferredVoice = chosen;
  prefs = { ...prefs, voiceRate: parseFloat(voiceRateInput.value) || 1.0 };
  speak(helloLine() + ' This is how I sound with ' + describeVoice(chosen) + '.', true).finally(() => {
    prefs = { ...prefs, voiceRate: beforeRate };
    preferredVoice = before;
    pickVoice();
  });
};

saveSettingsBtn.onclick = () => {
  const prevModel = prefs.modelId;
  const voices = allVoices();
  const selVoice = voiceSelect.value ? voices.find((v) => voiceId(v) === voiceSelect.value) : null;
  voiceSelect.dataset.dirty = '';
  prefs = savePrefs({
    voiceURI: selVoice ? voiceId(selVoice) : '',
    voiceName: selVoice ? selVoice.name : '',
    voiceLang: selVoice ? selVoice.lang : '',
    modelId: modelSelect.value,
    modelChosenByUser: modelSelect.value !== prefs.modelId ? true : Boolean(prefs.modelChosenByUser),
    owner: ownerNameInput ? ownerNameInput.value.trim().slice(0, 40) : (prefs.owner || ''),
    namePromptDone: true,
    customGreeting: customGreetingInput.value.trim(),
    customInstructions: customInstrInput.value.trim(),
    voiceRate: parseFloat(voiceRateInput.value) || 1.0,
  });
  settingsModal.classList.add('hidden');
  pickVoice();
  addMsg('Settings saved on this device.' + (preferredVoice ? ' Voice: ' + describeVoice(preferredVoice) + '.' : ''), 'bot');
  if (prevModel !== prefs.modelId && ai.isReady()) {
    aiBar.classList.remove('ready');
    loadAiBtn.classList.remove('hidden');
    loadAiBtn.disabled = false;
    loadAiBtn.textContent = 'Switch Model';
    aiStatusText.textContent = 'Model changed to ' + prefs.modelId + '. Tap Switch Model to load it.';
  }
};

resetSettingsBtn.onclick = () => {
  prefs = resetPrefs();
  voiceSelect.dataset.dirty = '';
  pickVoice();
  populateSettings();
  addMsg('Settings reset to defaults.', 'bot');
};

// --- Load On-Device AI ---
async function handleLoadAi() {
  loadAiBtn.disabled = true;
  loadAiBtn.textContent = 'Loading…';
  aiProgressWrap.classList.remove('hidden');
  aiProgressFill.style.width = '3%';
  try {
    await ai.init(prefs.modelId, ({ progress, text }) => {
      const pct = Math.max(3, Math.min(100, Math.round(progress * 100)));
      aiProgressFill.style.width = pct + '%';
      aiStatusText.textContent = text + ' (' + pct + '%)';
    });
    aiBar.classList.add('ready');
    aiProgressWrap.classList.add('hidden');
    loadAiBtn.classList.add('hidden');
    const chosen = MODEL_CATALOG.find((m) => m.key === prefs.modelId) || MODEL_CATALOG[0];
    aiStatusText.textContent = 'On-device AI ready: ' + chosen.key + ' (cached for offline use)';
    statusLine.textContent = 'On-Device AI · ' + chosen.key;
  } catch (err) {
    loadAiBtn.disabled = false;
    loadAiBtn.textContent = 'Retry AI Load';
    aiProgressWrap.classList.add('hidden');
    aiStatusText.textContent = 'On-device AI unavailable: ' + (err && err.message ? err.message : String(err)) + ' — Wikipedia & local skills still work.';
  }
}
loadAiBtn.onclick = handleLoadAi;

// --- Core Send Pipeline ---
async function executeAction(action) {
  if (!action) return;
  if (action.type === 'start_timer') startTimer(action.seconds);
  else if (action.type === 'cancel_timer') cancelTimer();
  else if (action.type === 'open_url' && action.url) window.open(action.url, '_blank', 'noopener,noreferrer');
  else if (action.type === 'open_saved') {
    activeSavedTab = action.tab || 'plans';
    renderSaved();
    savedModal.classList.remove('hidden');
  } else if (action.type === 'refresh_saved') {
    if (!savedModal.classList.contains('hidden')) renderSaved();
  } else if (action.type === 'open_settings') {
    populateSettings();
    settingsModal.classList.remove('hidden');
  }
}

// --- Core Send Pipeline with message queue ---
// Every typed or spoken message is shown immediately. If Gideon is busy, the
// message waits in pendingQueue; when the current turn ends, all queued messages
// are answered together, in order, so none is dropped.
const pendingQueue = createMessageQueue();
let turnActive = false;

function setBotBubbleText(el, text) {
  const who = el.querySelector('.who');
  el.textContent = '';
  if (who) el.appendChild(who);
  el.appendChild(document.createTextNode(text));
}

function attachSources(el, sources) {
  if (!sources || !sources.length) return;
  const srcWrap = document.createElement('div');
  srcWrap.className = 'sources';
  for (const s of sources) {
    const a = document.createElement('a');
    a.className = 'source-link';
    a.href = s.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = 'Source: ' + s.title;
    srcWrap.appendChild(a);
  }
  el.appendChild(srcWrap);
}

// Speaks sentences one after another as they are queued (streaming speech).
function createSentenceSpeaker(enabled) {
  const items = [];
  let running = false;
  let closed = false;
  let resolveDone;
  const done = new Promise((r) => { resolveDone = r; });
  const session = speechSession;
  let lastErr = null;

  async function pump() {
    if (running) return;
    running = true;
    while (items.length) {
      if (session !== speechSession) break;
      const ch = items.shift();
      if (!enabled) continue;
      if (!speaking) {
        speaking = true;
        setVisualState('speaking');
        startLipSync();
      }
      spokenText += ' ' + ch;
      const err = await speakChunk(ch);
      if (err) { lastErr = err; break; }
    }
    running = false;
    if (session !== speechSession) { resolveDone(); return; }
    if (closed && !items.length) {
      if (speaking) {
        stopLipSync();
        speaking = false;
      }
      if (lastErr) showAudioError(lastErr);
      resolveDone();
    }
  }

  return {
    add(sentence) {
      if (!sentence || session !== speechSession) return;
      items.push(...splitIntoChunks(sentence));
      pump();
    },
    drop() {
      items.length = 0;
    },
    async close() {
      closed = true;
      pump();
      if (!enabled && !running) resolveDone();
      await done;
    },
    get interrupted() {
      return session !== speechSession;
    },
  };
}

async function handleLocally(msg) {
  // Voice change requests (voice choice / speed), handled locally and honestly
  const voiceReq = parseVoiceRequest(msg);
  let voiceRes = null;
  if (voiceReq) {
    const voices = voiceReq.type === 'speed' ? allVoices() : await waitForVoices();
    voiceRes = handleVoiceRequest(msg, { voices, current: preferredVoice || pickVoice(), prefs });
  }
  if (voiceRes && voiceRes.handled) {
    if (voiceRes.changed) {
      const patch = {};
      if (voiceRes.voice) {
        if (voiceReq.type === 'default') {
          patch.voiceURI = ''; patch.voiceName = ''; patch.voiceLang = '';
        } else {
          patch.voiceURI = voiceId(voiceRes.voice); patch.voiceName = voiceRes.voice.name; patch.voiceLang = voiceRes.voice.lang;
        }
        preferredVoice = voiceRes.voice;
      }
      if (typeof voiceRes.rate === 'number') patch.voiceRate = voiceRes.rate;
      prefs = savePrefs(patch);
    }
    return { handled: true, reply: voiceRes.reply, forceSpeak: true };
  }
  const skillRes = await tryPhoneSkill(msg, { history });
  if (skillRes.handled) {
    return { handled: true, reply: skillRes.reply, sources: skillRes.sources || [], action: skillRes.action || null };
  }
  return { handled: false };
}

async function answerBatch(batch) {
  busy = true;
  setVisualState('thinking');

  // Show an immediate "thinking" bubble so the user sees a response right away.
  let indicator = addMsg('…', 'bot');
  indicator.classList.add('streaming', 'thinking-indicator');

  const parts = [];
  const sources = [];
  const actions = [];
  let forceSpeak = false;
  const needsAI = [];
  const aiReplies = [];
  let bubble = null;
  let streamedSpeech = false;
  const pendingFullSpeech = [];

  try {
    const ordered = []; // { msg, local } in the order the user sent them
    for (const msg of batch) {
      const local = await handleLocally(msg);
      ordered.push({ msg, local });
      if (!local.handled) needsAI.push(msg);
      else {
        if (local.action) actions.push(local.action);
        if (local.forceSpeak) forceSpeak = true;
      }
    }

    if (needsAI.length) {
      // Answer each queued question with its own grounding so a verified fact for
      // one message never hides another message. Replies are joined in order.
      const pendingCount = pendingQueue.size;
      const visibleHistory = pendingCount ? history.slice(0, history.length - pendingCount) : history.slice();
      const batchStart = Math.max(0, visibleHistory.length - batch.length);
      const baseHistory = visibleHistory.slice(0, batchStart);
      const batchHistory = visibleHistory.slice(batchStart);
      const contextHistory = [...baseHistory];
      const replies = [];

      for (let qi = 0; qi < needsAI.length; qi++) {
        const queryText = needsAI[qi];
        const grounding = await groundQuery(queryText, contextHistory);
        sources.push(...(grounding.sources || []));

        if (ai.isReady()) {
          let groundingInst = buildGroundingInstruction(grounding);
          if (needsAI.length > 1) {
            groundingInst = (groundingInst ? groundingInst + '\n\n' : '') +
              'The user sent several messages in a row. This is message ' + (qi + 1) + ' of ' + needsAI.length +
              '. Answer this message; the others are answered separately.';
          }
          // Include the other queued user messages so the model sees the whole batch, then this question last.
          const others = batchHistory.filter((m) => m.role === 'user' && m.content !== queryText);
          const modelHistory = [...contextHistory, ...others.slice(0, 2), { role: 'user', content: queryText }];

          if (!bubble) {
            bubble = indicator;
            indicator = null;
          }
          const before = replies.join(' ');

          // Hold speech until the end when the accuracy guard may rewrite the reply.
          const holdSpeech = Boolean(grounding.verified || grounding.theory);
          const canSpeak = (voiceToggle.checked || forceSpeak) && 'speechSynthesis' in window;
          const speaker = createSentenceSpeaker(canSpeak && !holdSpeech);
          const sentenceState = { spokenUpTo: 0 };
          let latest = '';
          let violated = false;
          let spokeThis = false;
          const forbidden = (grounding.verified && grounding.verified.forbiddenPatterns) || [];

          const rawReply = await ai.generate(modelHistory, groundingInst, prefs, {
            stream: true,
            detailed: Boolean(grounding.learning || grounding.theory),
            onChunk: (partial) => {
              latest = partial;
              setBotBubbleText(bubble, (before ? before + ' ' : '') + (partial || '…'));
              chat.scrollTop = chat.scrollHeight;
              if (holdSpeech || violated) return;
              if (forbidden.some((re) => re.test(partial))) { violated = true; speaker.drop(); return; }
              for (const snt of takeNewSentences(partial, sentenceState, false)) {
                speaker.add(snt);
                spokeThis = true;
              }
            },
          });

          const finalRaw = (rawReply || latest || '').trim();
          const guarded = enforceAccuracyGuard(finalRaw, grounding);
          replies.push(guarded || 'I am not sure about that.');

          if (!holdSpeech && !violated && guarded === finalRaw && spokeThis) {
            for (const snt of takeNewSentences(finalRaw, sentenceState, true)) speaker.add(snt);
            streamedSpeech = true;
          } else {
            speaker.drop();
            streamedSpeech = false;
            pendingFullSpeech.push(guarded || '');
          }
          await speaker.close();
          contextHistory.push({ role: 'user', content: queryText }, { role: 'assistant', content: guarded });
        } else {
          const r = buildFallbackGroundedReply(queryText, grounding);
          replies.push(r);
          contextHistory.push({ role: 'user', content: queryText }, { role: 'assistant', content: r });
        }
      }
      aiReplies.push(...replies);
    }
    // Rebuild the reply in the order the messages were sent.
    let aiIdx = 0;
    for (const item of ordered) {
      if (item.local.handled) {
        parts.push(item.local.reply);
        if (item.local.sources) sources.push(...item.local.sources);
      } else if (aiIdx < aiReplies.length) {
        parts.push(aiReplies[aiIdx++]);
      }
    }
  } catch (err) {
    parts.push('I ran into an issue answering that' + nameComma() + '—and I will not guess. Please try again.');
  }

  const replyText = parts.filter(Boolean).join(' ');
  history.push({ role: 'assistant', content: replyText });
  saveHistory(history);

  // Parts already spoken sentence-by-sentence while streaming are not repeated.
  const localParts = parts.filter((p) => !bubble || true);
  const spokenLive = Boolean(bubble && streamedSpeech && pendingFullSpeech.length === 0 && parts.length === 1);
  if (!bubble && indicator) {
    bubble = indicator;
    indicator = null;
  }
  if (indicator) indicator.remove();
  if (bubble) {
    bubble.classList.remove('streaming', 'thinking-indicator');
    setBotBubbleText(bubble, replyText);
    attachSources(bubble, sources);
    chat.scrollTop = chat.scrollHeight;
  } else {
    addMsg(replyText, 'bot', sources);
  }
  for (const a of actions) await executeAction(a);
  busy = false;

  // If the reply was already spoken sentence-by-sentence while streaming, don't repeat it.
  if (!spokenLive) {
    const toSpeak = bubble && streamedSpeech && pendingFullSpeech.length ? pendingFullSpeech.join(' ') : replyText;
    await speak(toSpeak, forceSpeak);
  }
}

async function drainTurns(firstBatch) {
  turnActive = true;
  try {
    let batch = firstBatch;
    while (batch && batch.length) {
      for (const el of chat.querySelectorAll('.msg.user.queued')) el.classList.remove('queued');
      await answerBatch(batch);
      batch = pendingQueue.takeAll();
    }
  } finally {
    turnActive = false;
    busy = false;
    if (conversationMode) {
      if (!listening) scheduleRestart(200);
      if (!speaking) setVisualState(listening ? 'listening' : 'idle');
    } else if (!speaking) {
      setVisualState(listening ? 'listening' : 'idle');
    }
  }
}

function send(text) {
  const clean = (text || '').trim();
  if (!clean) return;
  // The composer is never disabled, even while Gideon is busy.
  input.disabled = false;
  if (sendBtn) sendBtn.disabled = false;
  const el = addMsg(clean, 'user');
  chat.scrollTop = chat.scrollHeight;
  history.push({ role: 'user', content: clean });
  saveHistory(history);

  if (turnActive) {
    pendingQueue.push(clean);
    el.classList.add('queued');
    // A new message while Gideon is talking interrupts the speech so the
    // queued messages are answered right away.
    if (speaking) interruptSpeech();
    return;
  }
  drainTurns([clean]);
}

function submitComposer() {
  unlockAudio();
  const val = input.value.trim();
  if (!val) return;
  input.value = '';
  send(val);
}

form.onsubmit = (e) => {
  e.preventDefault();
  submitComposer();
};

// Belt and braces for mobile keyboards: handle Enter directly. preventDefault
// stops the implicit form submit, so a message is never sent twice.
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.isComposing && !e.shiftKey) {
    e.preventDefault();
    submitComposer();
  }
});

document.querySelectorAll('#chips button').forEach((btn) => {
  btn.onclick = () => send(btn.getAttribute('data-cmd'));
});

resetBtn.onclick = () => {
  pendingQueue.clear();
  interruptSpeech();
  clearHistory();
  history = [];
  chat.innerHTML = '';
  addMsg(getGreeting(), 'bot');
};

function getGreeting() {
  if (prefs.customGreeting) return prefs.customGreeting;
  const h = new Date().getHours();
  const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  return (
    part + (ownerLabel() ? ', ' + ownerLabel() : '') + '! Gideon here—ready to chat, explore theories, help you learn with verified sources, or brainstorm inventions. Tap "Load On-Device AI" above for full offline conversation!'
  );
}


// --- Share Gideon ---
const SHARE_URL = 'https://guyd15.github.io/gideon-phone/';
async function shareGideon() {
  const data = {
    title: 'Gideon',
    text: 'Meet Gideon, a talking corgi AI companion that runs in your browser on computers and phones.',
    url: SHARE_URL,
  };
  if (navigator.share) {
    try {
      await navigator.share(data);
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(SHARE_URL);
    addMsg('Link copied! Send it to anyone: ' + SHARE_URL, 'bot');
  } catch {
    window.prompt('Copy this link to share Gideon:', SHARE_URL);
  }
}
if (shareBtn) shareBtn.onclick = shareGideon;
if (shareSettingsBtn) shareSettingsBtn.onclick = shareGideon;

// --- First-visit name hint (non-blocking) ---
function hideNameHint(done) {
  if (nameHint) nameHint.classList.add('hidden');
  if (done) prefs = savePrefs({ namePromptDone: true });
}
function maybeShowNameHint() {
  if (!nameHint) return;
  if (prefs.namePromptDone || ownerLabel()) return;
  nameHint.classList.remove('hidden');
}
if (nameHintSave) {
  nameHintSave.onclick = () => {
    const n = (nameHintInput.value || '').trim().slice(0, 40);
    prefs = savePrefs({ owner: n, namePromptDone: true });
    nameHint.classList.add('hidden');
    if (n) addMsg('Nice to meet you, ' + n + '! You can change your name anytime in Settings.', 'bot');
  };
}
if (nameHintSkip) nameHintSkip.onclick = () => hideNameHint(true);
if (nameHintInput) {
  nameHintInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); nameHintSave.click(); }
  });
}

// --- Boot ---
(async function boot() {
  if (history.length > 0) {
    for (const m of history.slice(-16)) {
      addMsg(m.content, m.role === 'user' ? 'user' : 'bot');
    }
  } else {
    addMsg(getGreeting(), 'bot');
  }

  maybeShowNameHint();

  if ('serviceWorker' in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloadedForUpdate = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // A new version took over: reload once so this page runs the new code.
      if (!hadController || reloadedForUpdate) return;
      reloadedForUpdate = true;
      try {
        if (sessionStorage.getItem('gideon_sw_reload') === BUILD_TAG) return;
        sessionStorage.setItem('gideon_sw_reload', BUILD_TAG);
      } catch {}
      window.location.reload();
    });
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') reg.update().catch(() => {});
        });
      })
      .catch(() => {});
  }

  const chosen = MODEL_CATALOG.find((m) => m.key === prefs.modelId) || MODEL_CATALOG[0];
  const gpu = await Promise.race([
    detectWebGPU(),
    new Promise((r) => setTimeout(() => r({ supported: false, hasF16: false, reason: 'WebGPU check timed out.' }), 2000)),
  ]);
  if (gpu.supported) {
    aiStatusText.textContent =
      'WebGPU ready · Tap to download ' + chosen.key + ' (' + chosen.downloadSize + ', works offline after)';
  } else {
    aiStatusText.textContent =
      'WebGPU not detected in this browser (' + gpu.reason + ') · Wikipedia learning & local skills still work.';
    loadAiBtn.classList.add('hidden');
  }
})();
