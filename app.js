// Gideon Phone Standalone App
import { GideonLocalAI, MODEL_CATALOG, detectWebGPU } from './ai.js';
import {
  groundQuery,
  buildGroundingInstruction,
  enforceAccuracyGuard,
  buildFallbackGroundedReply,
} from './knowledge.js';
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
} from './skills.js';
import {
  handleVoiceRequest,
  parseVoiceRequest,
  defaultVoice,
  findSavedVoice,
  describeVoice,
  sortVoices,
  voiceId,
} from './voices.js';

const chat = document.getElementById('chat');
const form = document.getElementById('composer');
const input = document.getElementById('text');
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

const ai = new GideonLocalAI();
let prefs = getPrefs();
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
  speaking = true;
  stopRecognition();
  setVisualState('speaking');
  startLipSync();

  const chunks = splitIntoChunks(text);
  let lastErr = null;
  for (const ch of chunks) {
    if (!speaking) break;
    const err = await speakChunk(ch);
    if (err) {
      lastErr = err;
      break;
    }
  }

  stopLipSync();
  speaking = false;
  setVisualState('idle');
  if (lastErr) showAudioError(lastErr);
}

testVoiceBtn.onclick = () => {
  unlockAudio();
  clearAudioError();
  speak('Hello Guy! Gideon here, loud and clear on your phone.', true);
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
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const END_CONVO_RE = /^(?:hey\s+gideon[,\s]+)?(?:stop\s+conversation|end\s+conversation|goodbye\s+gideon|bye\s+gideon|stop\s+listening|that'?s\s+all\s+gideon)[.!]*$/i;

let rec = null;
let listening = false;
let conversationMode = false;
let restartTimer = null;
let busy = false;

function stopRecognition() {
  if (restartTimer) {
    clearTimeout(restartTimer);
    restartTimer = null;
  }
  if (rec && listening) {
    try { rec.stop(); } catch {}
  }
  listening = false;
  mic.classList.remove('on');
}

function startRecognition() {
  if (!rec || listening || busy || speaking) return;
  try {
    rec.start();
    listening = true;
    mic.classList.add('on');
    setVisualState('listening');
  } catch {
    if (conversationMode) scheduleRestart(450);
  }
}

function scheduleRestart(delayMs = 350) {
  if (!conversationMode || busy || speaking) return;
  if (restartTimer) clearTimeout(restartTimer);
  restartTimer = setTimeout(() => {
    restartTimer = null;
    if (conversationMode && !busy && !speaking && !listening) {
      startRecognition();
    }
  }, delayMs);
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
    addMsg('Voice recognition is not available in this browser. Use Chrome on Android over HTTPS, or type below.', 'bot');
    return;
  }
  conversationMode = true;
  stageEl.classList.add('in-convo');
  updateConvoButton();
  await speak('I am listening, Guy.', true);
  if (conversationMode) startRecognition();
}

function endConversation(silent) {
  conversationMode = false;
  stageEl.classList.remove('in-convo');
  updateConvoButton();
  stopRecognition();
  try { window.speechSynthesis.cancel(); } catch {}
  stopLipSync();
  speaking = false;
  setVisualState('idle');
  if (!silent) {
    addMsg('Conversation ended. Tap Start Conversation whenever you want to talk again, Guy.', 'bot');
  }
}

if (SR) {
  rec = new SR();
  rec.lang = 'en-US';
  rec.continuous = false;
  rec.interimResults = false;

  rec.onresult = (e) => {
    const transcript = (e.results[0] && e.results[0][0] && e.results[0][0].transcript || '').trim();
    listening = false;
    mic.classList.remove('on');
    if (!transcript) {
      if (conversationMode) scheduleRestart(350);
      else setVisualState('idle');
      return;
    }
    if (END_CONVO_RE.test(transcript)) {
      addMsg(transcript, 'user');
      endConversation(false);
      return;
    }
    send(transcript);
  };

  rec.onerror = (e) => {
    listening = false;
    mic.classList.remove('on');
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      endConversation(true);
      addMsg('Microphone permission was blocked. Allow microphone access in Chrome site settings to use voice.', 'bot');
      return;
    }
    if (conversationMode && !busy && !speaking) {
      scheduleRestart(600);
    } else if (!busy && !speaking) {
      setVisualState('idle');
    }
  };

  rec.onend = () => {
    listening = false;
    mic.classList.remove('on');
    if (conversationMode && !busy && !speaking) {
      scheduleRestart(350);
    } else if (!busy && !speaking) {
      setVisualState('idle');
    }
  };
}

convoBtn.onclick = () => {
  if (conversationMode) endConversation(false);
  else startConversation();
};

mic.onclick = () => {
  if (!SR) {
    addMsg('Voice input requires Chrome on Android over HTTPS.', 'bot');
    return;
  }
  if (listening) stopRecognition();
  else startRecognition();
};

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
      const msg = 'Time is up, Guy! Your timer has finished.';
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
  speak('Hello Guy! This is how I sound with ' + describeVoice(chosen) + '.', true).finally(() => {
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
    customGreeting: customGreetingInput.value.trim(),
    customInstructions: customInstrInput.value.trim(),
    voiceRate: parseFloat(voiceRateInput.value) || 1.0,
  });
  settingsModal.classList.add('hidden');
  pickVoice();
  addMsg('Settings saved on your phone.' + (preferredVoice ? ' Voice: ' + describeVoice(preferredVoice) + '.' : ''), 'bot');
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

async function send(text) {
  const clean = (text || '').trim();
  if (!clean || busy) return;
  busy = true;
  stopRecognition();
  addMsg(clean, 'user');
  history.push({ role: 'user', content: clean });
  saveHistory(history);
  setVisualState('thinking');

  let replyText = '';
  let sources = [];
  let action = null;
  let voiceChangedReply = false;

  try {
    // 0. Voice change requests (voice choice / speed), handled locally and honestly
    const voiceReq = parseVoiceRequest(clean);
    let voiceRes = null;
    if (voiceReq) {
      const voices = voiceReq.type === 'speed' ? allVoices() : await waitForVoices();
      voiceRes = handleVoiceRequest(clean, { voices, current: preferredVoice || pickVoice(), prefs });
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
      replyText = voiceRes.reply;
      voiceChangedReply = true;
    } else {
    // 1. Check deterministic local phone skills first
    const skillRes = await tryPhoneSkill(clean, { history });
    if (skillRes.handled) {
      replyText = skillRes.reply;
      sources = skillRes.sources || [];
      action = skillRes.action || null;
    } else {
      // 2. Ground factual/learning/correction/theory queries
      const grounding = await groundQuery(clean, history.slice(0, -1));
      sources = grounding.sources || [];

      if (ai.isReady()) {
        const groundingInst = buildGroundingInstruction(grounding);
        const rawReply = await ai.generate(history, groundingInst, prefs);
        replyText = enforceAccuracyGuard(rawReply, grounding);
      } else {
        replyText = buildFallbackGroundedReply(clean, grounding);
      }
    }
    }
  } catch (err) {
    replyText = 'I ran into an issue answering that, Guy—and I will not guess. Please try again.';
  }

  history.push({ role: 'assistant', content: replyText });
  saveHistory(history);
  addMsg(replyText, 'bot', sources);
  await executeAction(action);
  busy = false;

  await speak(replyText, voiceChangedReply);
  if (conversationMode) {
    scheduleRestart(350);
  } else {
    setVisualState('idle');
  }
}

form.onsubmit = (e) => {
  e.preventDefault();
  unlockAudio();
  const val = input.value.trim();
  if (!val) return;
  input.value = '';
  send(val);
};

document.querySelectorAll('#chips button').forEach((btn) => {
  btn.onclick = () => send(btn.getAttribute('data-cmd'));
});

resetBtn.onclick = () => {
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
    part + ', ' + (prefs.owner || 'Guy') + '! Gideon here on your phone—ready to chat, explore theories, help you learn with verified sources, or brainstorm inventions. Tap "Load On-Device AI" above for full offline conversation!'
  );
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

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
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
