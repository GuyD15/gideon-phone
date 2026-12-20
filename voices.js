// Gideon Phone voice selection: classify the phone's speechSynthesis voices,
// understand spoken/typed voice requests, and choose a real available voice.

export const RATE_MIN = 0.6;
export const RATE_MAX = 1.6;
export const RATE_STEP = 0.15;

export const ACCENTS = [
  { key: 'british', label: 'British', langs: [/^en[-_]GB/i], words: /\b(?:british|britain|england|english\s+accent|uk)\b/i },
  { key: 'australian', label: 'Australian', langs: [/^en[-_]AU/i], words: /\b(?:australian|australia|aussie)\b/i },
  { key: 'american', label: 'American', langs: [/^en[-_]US/i], words: /\b(?:american|america|usa|united\s+states)\b/i },
  { key: 'irish', label: 'Irish', langs: [/^en[-_]IE/i, /^ga/i], words: /\b(?:irish|ireland)\b/i },
  { key: 'scottish', label: 'Scottish', langs: [/^en[-_]GB[-_]scotland/i, /^gd/i], words: /\b(?:scottish|scotland|scots)\b/i },
  { key: 'indian', label: 'Indian', langs: [/^en[-_]IN/i], words: /\b(?:indian|india)\b/i },
  { key: 'canadian', label: 'Canadian', langs: [/^en[-_]CA/i], words: /\b(?:canadian|canada)\b/i },
  { key: 'south african', label: 'South African', langs: [/^en[-_]ZA/i], words: /\bsouth\s+african\b/i },
  { key: 'new zealand', label: 'New Zealand', langs: [/^en[-_]NZ/i], words: /\bnew\s+zealand\b/i },
];

const FEMALE_NAMES = /\b(?:female|woman|samantha|karen|moira|tessa|fiona|veena|serena|kate|martha|stephanie|susan|allison|ava|susan|victoria|zira|hazel|libby|sonia|maisie|hollie|natasha|catherine|emily|amy|joanna|salli|kimberly|kendra|ivy|nicole|olivia|emma|amelie|sfg|gba|gbc|rjs|fis)\b|#female/i;
const MALE_NAMES = /\b(?:male|man|daniel|arthur|oliver|ryan|george|thomas|james|aaron|fred|alex|gordon|lee|david|mark|rishi|russell|william|matthew|joey|justin|kevin|guy|oliver|liam|connor|tom|gbd|gbb|rjs-male)\b|#male/i;

export function voiceId(v) {
  return v ? (v.voiceURI || v.name || '') : '';
}

export function detectGender(v) {
  const n = (v && v.name) || '';
  if (/female/i.test(n)) return 'female';
  if (/\bmale\b/i.test(n)) return 'male';
  const f = FEMALE_NAMES.test(n);
  const m = MALE_NAMES.test(n);
  if (f && !m) return 'female';
  if (m && !f) return 'male';
  return 'unknown';
}

export function detectAccent(v) {
  const lang = ((v && v.lang) || '').replace('_', '-');
  const name = (v && v.name) || '';
  if (/scotland|scottish/i.test(name)) return 'scottish';
  for (const a of ACCENTS) {
    if (a.key === 'scottish') continue;
    if (a.langs.some((re) => re.test(lang))) return a.key;
  }
  const byName = [
    ['british', /united\s+kingdom|british|\bUK\b|england/i],
    ['australian', /australia/i],
    ['american', /united\s+states|\bUS\b|america/i],
    ['irish', /ireland|irish/i],
    ['indian', /india/i],
    ['canadian', /canada/i],
    ['south african', /south\s+africa/i],
    ['new zealand', /new\s+zealand/i],
  ];
  for (const [k, re] of byName) if (re.test(name)) return k;
  return /^en/i.test(lang) ? 'english' : 'other';
}

export function accentLabel(key) {
  const a = ACCENTS.find((x) => x.key === key);
  if (a) return a.label;
  return key === 'english' ? 'English' : 'Other language';
}

export function describeVoice(v) {
  if (!v) return 'the default voice';
  const accent = detectAccent(v);
  const gender = detectGender(v);
  const bits = [];
  if (accent !== 'other' && accent !== 'english') bits.push(accentLabel(accent));
  if (gender !== 'unknown') bits.push(gender);
  const clean = String(v.name || 'Voice').replace(/\s+/g, ' ').trim();
  return clean + (bits.length ? ' (' + bits.join(', ') + ')' : '');
}

function rank(v) {
  // Prefer English voices, then local (offline-capable) voices, then defaults.
  let s = 0;
  if (/^en/i.test(v.lang || '')) s += 100;
  if (v.localService) s += 10;
  if (v.default) s += 2;
  return s;
}

export function sortVoices(voices) {
  return [...(voices || [])].sort((a, b) => rank(b) - rank(a) || String(a.name).localeCompare(String(b.name)));
}

// Default Gideon voice: British male, then any British, then any English.
export function defaultVoice(voices) {
  const list = voices || [];
  if (!list.length) return null;
  return (
    list.find((v) => detectAccent(v) === 'british' && detectGender(v) === 'male') ||
    list.find((v) => /en[-_]GB/i.test(v.lang) && /male|ryan|daniel|george|arthur|oliver|gbd/i.test(v.name) && !/female/i.test(v.name)) ||
    list.find((v) => detectAccent(v) === 'british') ||
    list.find((v) => /^en/i.test(v.lang)) ||
    list[0]
  );
}

export function findSavedVoice(voices, prefs) {
  if (!prefs || !prefs.voiceURI) return null;
  const list = voices || [];
  return (
    list.find((v) => voiceId(v) === prefs.voiceURI) ||
    list.find((v) => v.name === prefs.voiceName && (!prefs.voiceLang || v.lang === prefs.voiceLang)) ||
    null
  );
}

// ---- Request parsing ----
const VOICE_WORD = '(?:voice|accent|sound)';

export function parseVoiceRequest(text) {
  const raw = (text || '').trim();
  const t = raw.toLowerCase().replace(/[’']/g, "'").replace(/[.!?]+$/g, '').trim();
  if (!t) return null;

  // List voices
  if (
    /\b(?:what|which|list|show|tell\s+me)\b.*\bvoices\b/.test(t) ||
    /\bvoices\s+(?:can|do)\s+you\s+(?:use|have|do)\b/.test(t) ||
    /\bavailable\s+voices\b/.test(t) ||
    /^(?:voice\s+options|list\s+voices)$/.test(t)
  ) {
    return { type: 'list' };
  }

  // Speed
  const speedCtx = /\b(?:speak|talk|speaking|talking|speech|voice|read)\b/.test(t) || /^(?:faster|slower|speed\s+up|slow\s+down)$/.test(t);
  if (speedCtx && !/\bspeed\s+of\s+(?:light|sound)\b/.test(t)) {
    if (/\b(?:normal|default|regular|original)\s+(?:speed|pace)\b/.test(t) || /\breset\s+(?:your\s+)?(?:speed|voice\s+speed)\b/.test(t)) return { type: 'speed', dir: 'normal' };
    if (/\b(?:faster|quicker|speed\s+up|more\s+quickly|increase\s+(?:your\s+)?(?:speed|pace))\b/.test(t)) return { type: 'speed', dir: 'faster' };
    if (/\b(?:slower|slow\s+down|more\s+slowly|decrease\s+(?:your\s+)?(?:speed|pace)|slowly)\b/.test(t) && !/\bslowly\s+explain\b/.test(t)) return { type: 'speed', dir: 'slower' };
  }

  // Reset to default voice
  if (/\b(?:default|original|normal|regular)\s+voice\b/.test(t) && /\b(?:use|go\s+back|switch|reset|change|return)\b/.test(t)) {
    return { type: 'default' };
  }

  const mentionsVoice = new RegExp('\\b' + VOICE_WORD + 's?\\b').test(t);
  const commandVerb = /\b(?:use|switch|change|set|make|sound|speak|talk|try|pick|choose|give|want|can\s+you|could\s+you|please|go)\b/.test(t);

  let accent = null;
  for (const a of ACCENTS) {
    if (a.words.test(t)) { accent = a.key; break; }
  }
  let gender = null;
  if (/\b(?:female|woman|women|girl|lady|feminine)\b/.test(t)) gender = 'female';
  else if (/\b(?:male|man|men|boy|guy's|masculine)\b/.test(t) && !/\bhey\s+guy\b/.test(t)) gender = 'male';

  if ((accent || gender) && commandVerb) {
    // Require a voice/accent/sound word, or "sound X" / "talk like X" phrasing, so learning questions aren't captured.
    const soundLike = /\b(?:sound|speak|talk)\s+(?:like\s+)?(?:an?\s+)?(?:british|australian|american|irish|scottish|indian|canadian|aussie|woman|man|female|male|girl|boy)\b/.test(t) ||
      /\b(?:accent|voice)\b/.test(t) || /\btalk\s+like\b/.test(t);
    const question = /^(?:what|why|who|when|where|how|is|are|do|does|did|tell\s+me\s+about|teach|explain)\b/.test(t) && !/\b(?:use|switch|change|can\s+you\s+sound|could\s+you\s+sound)\b/.test(t);
    if (soundLike && !question) return { type: 'select', accent, gender };
  }

  // Named voice: "use the voice called X" / "use voice X"
  const named = raw.match(/\b(?:use|switch\s+to|change\s+to|pick|choose)\s+(?:the\s+)?voice\s+(?:called\s+|named\s+)?["“]?([^"”]+?)["”]?[.!?]*$/i);
  if (named && !/^(?:a|an|another|different|new|other)$/i.test(named[1].trim())) {
    return { type: 'named', name: named[1].trim() };
  }

  if (mentionsVoice && /\b(?:change|switch|different|another|new|other)\b/.test(t) && /\bvoice\b/.test(t)) {
    return { type: 'cycle' };
  }
  if (/^(?:change|switch)\s+(?:your\s+)?voice$/.test(t) || /\bdifferent\s+voice\b/.test(t)) return { type: 'cycle' };

  return null;
}

function listForSpeech(voices, limit = 8) {
  const sorted = sortVoices(voices);
  const names = sorted.slice(0, limit).map((v) => describeVoice(v));
  const more = sorted.length - names.length;
  return names.join('; ') + (more > 0 ? '; and ' + more + ' more (see Settings)' : '');
}

export function availableAccents(voices) {
  const set = new Set();
  for (const v of voices || []) {
    const a = detectAccent(v);
    if (a !== 'other' && a !== 'english') set.add(accentLabel(a));
  }
  return [...set];
}

function clampRate(r) {
  return Math.round(Math.min(RATE_MAX, Math.max(RATE_MIN, r)) * 100) / 100;
}

// Returns { handled, reply, changed, voice?, rate?, save? }
// voices: array from speechSynthesis.getVoices(); current: the voice in use now.
export function handleVoiceRequest(text, { voices = [], current = null, prefs = {} } = {}) {
  const req = parseVoiceRequest(text);
  if (!req) return { handled: false };
  const rate = Number(prefs.voiceRate) || 1.0;

  if (req.type === 'speed') {
    if (req.dir === 'normal') {
      if (Math.abs(rate - 1.0) < 0.001) return { handled: true, changed: false, reply: 'I am already speaking at my normal speed, Guy.' };
      return { handled: true, changed: true, rate: 1.0, reply: 'Okay, I am back to my normal speaking speed.' };
    }
    const next = clampRate(rate + (req.dir === 'faster' ? RATE_STEP : -RATE_STEP));
    if (Math.abs(next - rate) < 0.001) {
      return { handled: true, changed: false, reply: 'I am already speaking as ' + (req.dir === 'faster' ? 'fast' : 'slowly') + ' as I can, Guy. My speed is ' + Math.round(rate * 100) + ' percent of normal.' };
    }
    return { handled: true, changed: true, rate: next, reply: 'Okay, I will speak ' + req.dir + ' now. This is ' + Math.round(next * 100) + ' percent of my normal speed.' };
  }

  if (!voices.length) {
    return { handled: true, changed: false, reply: "I can't see any voices from this phone's browser right now, so I can't change my voice. Try reloading Gideon in Chrome, or check that text-to-speech is enabled in your phone settings." };
  }

  const curDesc = current ? describeVoice(current) : 'my default voice';

  if (req.type === 'list') {
    return {
      handled: true,
      changed: false,
      reply: 'Right now I am using ' + curDesc + '. This phone offers ' + voices.length + ' voice' + (voices.length === 1 ? '' : 's') + ': ' + listForSpeech(voices) + '. You can say things like "use a female voice" or "sound Australian", or pick one in Settings.',
    };
  }

  if (req.type === 'default') {
    const d = defaultVoice(voices);
    return { handled: true, changed: true, voice: d, reply: 'Okay, I am back to my default voice, ' + describeVoice(d) + '.' };
  }

  if (req.type === 'cycle') {
    const sorted = sortVoices(voices.filter((v) => /^en/i.test(v.lang || '')));
    const pool = sorted.length > 1 ? sorted : sortVoices(voices);
    if (pool.length < 2) {
      return { handled: true, changed: false, reply: 'This phone only offers one voice, ' + describeVoice(pool[0] || voices[0]) + ', so I cannot switch to a different one. You can add more voices in your phone\'s text-to-speech settings.' };
    }
    const idx = current ? pool.findIndex((v) => voiceId(v) === voiceId(current)) : -1;
    const next = pool[(idx + 1) % pool.length];
    return { handled: true, changed: true, voice: next, reply: 'Okay, I have switched to ' + describeVoice(next) + '. Say "change your voice" again for the next one, or ask "what voices can you use".' };
  }

  if (req.type === 'named') {
    const q = req.name.toLowerCase();
    const hit = voices.find((v) => String(v.name).toLowerCase() === q) || voices.find((v) => String(v.name).toLowerCase().includes(q));
    if (!hit) return { handled: true, changed: false, reply: 'I could not find a voice called "' + req.name + '" on this phone. Available voices: ' + listForSpeech(voices) + '.' };
    return { handled: true, changed: true, voice: hit, reply: 'Okay, I am now using ' + describeVoice(hit) + '.' };
  }

  // select by accent and/or gender
  const { accent, gender } = req;
  const want = [accent ? accentLabel(accent) : '', gender || ''].filter(Boolean).join(', ');
  const matches = (v, useGender) =>
    (!accent || detectAccent(v) === accent) && (!gender || !useGender || detectGender(v) === gender);

  let candidates = voices.filter((v) => matches(v, true));

  // Gender requested but no voice is labelled with a gender: be honest.
  if (gender && !candidates.length && accent) {
    const accentOnly = voices.filter((v) => detectAccent(v) === accent);
    if (accentOnly.length && !accentOnly.some((v) => detectGender(v) !== 'unknown')) {
      candidates = [];
      return { handled: true, changed: false, reply: 'This phone has ' + accentLabel(accent) + ' voices, but none of them say whether they are male or female, so I cannot promise a ' + gender + ' one. I am still using ' + curDesc + '. You can try them from Settings. Available: ' + listForSpeech(accentOnly) + '.' };
    }
  }
  if (gender && !accent && !candidates.length && !voices.some((v) => detectGender(v) !== 'unknown')) {
    return { handled: true, changed: false, reply: "None of this phone's voices are labelled male or female, so I can't reliably pick a " + gender + " voice. I am still using " + curDesc + '. You can preview each voice in Settings. Available: ' + listForSpeech(voices) + '.' };
  }

  if (!candidates.length) {
    const accents = availableAccents(voices);
    return {
      handled: true,
      changed: false,
      reply: "Sorry Guy, this phone doesn't have " + (/^[aeiou]/i.test(want) ? 'an ' : 'a ') + want + ' voice installed, so my voice has not changed. I am still using ' + curDesc + '. ' +
        (accents.length ? 'Accents available here: ' + accents.join(', ') + '. ' : '') +
        'Available voices: ' + listForSpeech(voices) + '. You can add more voices in your phone\'s text-to-speech settings.',
    };
  }

  // Prefer keeping the other trait of the current voice, then local voices.
  const sorted = sortVoices(candidates);
  let pick = sorted[0];
  if (current) {
    if (accent && !gender && detectGender(current) === 'unknown') {
      const d = defaultVoice(voices);
      const dm = d && sorted.find((v) => voiceId(v) === voiceId(d));
      if (dm) pick = dm;
      else {
        const male = sorted.find((v) => detectGender(v) === 'male');
        if (male) pick = male;
      }
    }
    if (accent && !gender) {
      const sameGender = sorted.find((v) => detectGender(v) === detectGender(current) && detectGender(current) !== 'unknown');
      if (sameGender) pick = sameGender;
    }
    if (gender && !accent) {
      const sameAccent = sorted.find((v) => detectAccent(v) === detectAccent(current));
      if (sameAccent) pick = sameAccent;
    }
  }

  if (current && voiceId(pick) === voiceId(current)) {
    return { handled: true, changed: false, voice: pick, reply: 'I am already using ' + describeVoice(pick) + ', Guy.' };
  }
  return { handled: true, changed: true, voice: pick, reply: 'Okay, I am now using ' + describeVoice(pick) + '. How does this sound?' };
}
