// Gideon Phone Local Skills & Storage (notes, invention plans, timers, math, weather, browser actions)

const KEYS = {
  NOTES: 'gideon_phone_notes_v1',
  PLANS: 'gideon_phone_plans_v1',
  HISTORY: 'gideon_phone_history_v1',
  PREFS: 'gideon_phone_prefs_v1',
};

export const DEFAULT_PREFS = {
  owner: '',
  namePromptDone: false,
  customGreeting: '',
  customInstructions: '',
  voiceRate: 1.0,
  voiceURI: '',
  voiceName: '',
  voiceLang: '',
  voicePitch: 1.0,
  modelId: 'Qwen2.5-0.5B-Instruct',
  speedDefaultV4: false,
  learningCheckPrompt: true,
};

// The user's chosen name, or '' when they have not entered one.
export function ownerName(prefs) {
  const o = prefs && typeof prefs.owner === 'string' ? prefs.owner.trim() : '';
  return o.slice(0, 40);
}

function getStore(storage) {
  if (storage) return storage;
  if (typeof localStorage !== 'undefined') return localStorage;
  const mem = new Map();
  return {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };
}

export function loadJson(key, fallback, storage) {
  try {
    const raw = getStore(storage).getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function saveJson(key, val, storage) {
  try {
    getStore(storage).setItem(key, JSON.stringify(val));
  } catch {}
}

export function getPrefs(storage) {
  return { ...DEFAULT_PREFS, ...loadJson(KEYS.PREFS, {}, storage) };
}

export function savePrefs(partial, storage) {
  const next = { ...getPrefs(storage), ...partial };
  saveJson(KEYS.PREFS, next, storage);
  return next;
}

export function resetPrefs(storage) {
  saveJson(KEYS.PREFS, DEFAULT_PREFS, storage);
  return { ...DEFAULT_PREFS };
}

export function listNotes(storage) {
  return loadJson(KEYS.NOTES, [], storage);
}

export function addNote(text, storage) {
  const notes = listNotes(storage);
  const item = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    text: text.trim(),
    createdAt: new Date().toISOString(),
  };
  notes.unshift(item);
  saveJson(KEYS.NOTES, notes, storage);
  return item;
}

export function deleteNote(id, storage) {
  const notes = listNotes(storage).filter((n) => n.id !== id);
  saveJson(KEYS.NOTES, notes, storage);
  return notes;
}

export function listPlans(storage) {
  return loadJson(KEYS.PLANS, [], storage);
}

export function savePlan({ title, summary, details, sourceMessages = [] }, storage) {
  const plans = listPlans(storage);
  const cleanTitle = (title || 'Untitled Invention').trim();
  const item = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    title: cleanTitle,
    summary: (summary || '').trim(),
    details: (details || '').trim(),
    transcript: sourceMessages.slice(-12),
    createdAt: new Date().toISOString(),
  };
  plans.unshift(item);
  saveJson(KEYS.PLANS, plans, storage);
  return item;
}

export function deletePlan(id, storage) {
  const plans = listPlans(storage).filter((p) => p.id !== id);
  saveJson(KEYS.PLANS, plans, storage);
  return plans;
}

export function formatPlanMarkdown(plan) {
  const lines = [
    '# ' + plan.title,
    '',
    'Saved: ' + new Date(plan.createdAt).toLocaleString(),
    '',
  ];
  if (plan.summary) lines.push('## Overview', plan.summary, '');
  if (plan.details) lines.push('## Plan & Notes', plan.details, '');
  if (plan.transcript && plan.transcript.length) {
    lines.push('## Brainstorm Excerpt');
    for (const m of plan.transcript) {
      const who = m.role === 'user' ? 'You' : 'Gideon';
      lines.push('- **' + who + ':** ' + m.content);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function loadHistory(storage) {
  return loadJson(KEYS.HISTORY, [], storage);
}

export function saveHistory(messages, storage) {
  saveJson(KEYS.HISTORY, messages.slice(-40), storage);
}

export function clearHistory(storage) {
  saveJson(KEYS.HISTORY, [], storage);
}

export function tryEvalMath(text) {
  const t = (text || '').trim().toLowerCase();
  const pct = t.match(/([0-9]+(?:\.[0-9]+)?)\s*%\s*of\s*([0-9]+(?:\.[0-9]+)?)/);
  if (pct) {
    const res = (parseFloat(pct[1]) / 100) * parseFloat(pct[2]);
    return pct[1] + '% of ' + pct[2] + ' is ' + Number(res.toFixed(6)) + '.';
  }
  const exprMatch = t.match(/(?:what(?:'s|\s+is)\s+|calculate\s+|compute\s+)?(-?[0-9]+(?:\.[0-9]+)?)\s*(plus|minus|times|multiplied by|divided by|[\+\-\*\/x×÷])\s*(-?[0-9]+(?:\.[0-9]+)?)\s*\??$/);
  if (!exprMatch) return null;
  const a = parseFloat(exprMatch[1]);
  const op = exprMatch[2];
  const b = parseFloat(exprMatch[3]);
  let result;
  if (op === '+' || op === 'plus') result = a + b;
  else if (op === '-' || op === 'minus') result = a - b;
  else if (op === '*' || op === 'x' || op === '×' || op === 'times' || op === 'multiplied by') result = a * b;
  else if (op === '/' || op === '÷' || op === 'divided by') {
    if (b === 0) return 'You cannot divide by zero.';
    result = a / b;
  } else return null;
  return a + ' ' + op + ' ' + b + ' equals ' + Number(result.toFixed(6)) + '.';
}

const QUICK_SITES = {
  youtube: 'https://www.youtube.com',
  google: 'https://www.google.com',
  github: 'https://github.com',
  wikipedia: 'https://en.wikipedia.org',
  gmail: 'https://mail.google.com',
  maps: 'https://maps.google.com',
  'google maps': 'https://maps.google.com',
  kick: 'https://kick.com',
  fiverr: 'https://www.fiverr.com',
  reddit: 'https://www.reddit.com',
  amazon: 'https://www.amazon.com',
  weather: 'https://weather.com',
};

export function parseTimerSeconds(text) {
  const t = (text || '').toLowerCase();
  if (!/\b(?:set\s+(?:a\s+)?timer|start\s+(?:a\s+)?timer|timer\s+for|remind\s+me\s+in)\b/.test(t)) {
    return null;
  }
  let total = 0;
  const h = t.match(/(\d+)\s*(?:hours?|hrs?|h)\b/);
  const m = t.match(/(\d+)\s*(?:minutes?|mins?|m)\b/);
  const s = t.match(/(\d+)\s*(?:seconds?|secs?|s)\b/);
  if (h) total += parseInt(h[1], 10) * 3600;
  if (m) total += parseInt(m[1], 10) * 60;
  if (s) total += parseInt(s[1], 10);
  return total > 0 ? total : null;
}

export function formatDuration(seconds) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const parts = [];
  if (hrs) parts.push(hrs + ' hour' + (hrs === 1 ? '' : 's'));
  if (mins) parts.push(mins + ' minute' + (mins === 1 ? '' : 's'));
  if (secs || !parts.length) parts.push(secs + ' second' + (secs === 1 ? '' : 's'));
  return parts.join(' ');
}

export async function fetchWeather(fetchImpl = globalThis.fetch, lat = 28.6761, lon = -81.5092, label = 'Apopka, FL') {
  try {
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=' + lat +
      '&longitude=' + lon +
      '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph';
    const res = await fetchImpl(url);
    if (!res.ok) return null;
    const data = await res.json();
    const cur = data.current;
    if (!cur) return null;
    const codeMap = {
      0: 'clear skies', 1: 'mostly clear', 2: 'partly cloudy', 3: 'overcast',
      45: 'foggy', 48: 'foggy', 51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle',
      61: 'light rain', 63: 'rain', 65: 'heavy rain', 80: 'rain showers', 95: 'thunderstorms',
    };
    const cond = codeMap[cur.weather_code] || 'mixed conditions';
    return {
      reply:
        'In ' + label + ', it is currently ' + Math.round(cur.temperature_2m) +
        '°F (feels like ' + Math.round(cur.apparent_temperature) + '°F) with ' +
        cond + ', ' + cur.relative_humidity_2m + '% humidity, and winds around ' +
        Math.round(cur.wind_speed_10m) + ' mph.',
      source: { title: 'Open-Meteo Weather', url: 'https://open-meteo.com/' },
    };
  } catch {
    return null;
  }
}

export async function tryPhoneSkill(text, ctx = {}) {
  const t = (text || '').trim();
  const low = t.toLowerCase();
  const storage = ctx.storage;
  const history = ctx.history || [];
  const fetchImpl = ctx.fetchImpl || globalThis.fetch;

  if (/^(?:help|what\s+can\s+you\s+do|capabilities)\??$/i.test(t)) {
    return {
      handled: true,
      reply:
        'On your phone, I can have hands-free voice conversations, discuss theories (separating established facts from speculation), help you learn new topics with Wikipedia sources, brainstorm and save invention plans, keep notes, set timers, do math, check weather, open websites, and export or share your saved plans. Because I run inside your phone browser, I cannot control Android system settings, other native apps, or rewrite my own hosted code—though you can customize my greeting and instructions in Settings. You can also change how I sound: say "use a female voice", "sound Australian", "speak faster", or "what voices can you use".',
    };
  }

  if (/^(?:what(?:'s|\s+is)\s+the\s+time|what\s+time\s+is\s+it|current\s+time)\??$/i.test(t)) {
    const now = new Date();
    return {
      handled: true,
      reply: 'It is ' + now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '.',
    };
  }
  if (/^(?:what(?:'s|\s+is)\s+(?:the\s+)?date|what\s+day\s+is\s+it|today'?s\s+date)\??$/i.test(t)) {
    const now = new Date();
    return {
      handled: true,
      reply: 'Today is ' + now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) + '.',
    };
  }

  const mathAns = tryEvalMath(t);
  if (mathAns) return { handled: true, reply: mathAns };

  const timerSecs = parseTimerSeconds(t);
  if (timerSecs) {
    return {
      handled: true,
      reply: 'Timer set for ' + formatDuration(timerSecs) + '. Keep this tab open so I can chime and tell you when time is up.',
      action: { type: 'start_timer', seconds: timerSecs },
    };
  }
  if (/^(?:cancel|stop|clear)\s+(?:the\s+)?timer$/i.test(t)) {
    return {
      handled: true,
      reply: 'Timer cancelled.',
      action: { type: 'cancel_timer' },
    };
  }

  const addNoteMatch = t.match(/^(?:take\s+a\s+note|add\s+(?:a\s+)?note|save\s+(?:a\s+)?note|note\s+that|remember\s+this)[:,\s]+(.+)$/i);
  if (addNoteMatch) {
    const note = addNote(addNoteMatch[1], storage);
    return {
      handled: true,
      reply: 'Saved your note: "' + note.text + '".',
      action: { type: 'refresh_saved' },
    };
  }
  if (/^(?:show|list|read|open)\s+(?:my\s+)?notes\??$/i.test(t)) {
    const notes = listNotes(storage);
    if (!notes.length) {
      return { handled: true, reply: 'You have no saved notes on your phone yet. Say "take a note: ..." to add one.' };
    }
    const preview = notes.slice(0, 5).map((n, i) => (i + 1) + '. ' + n.text).join(' ');
    return {
      handled: true,
      reply: 'You have ' + notes.length + ' saved note' + (notes.length === 1 ? '' : 's') + ': ' + preview,
      action: { type: 'open_saved', tab: 'notes' },
    };
  }

  const savePlanMatch = t.match(/^save\s+(?:our\s+|this\s+|the\s+|my\s+)?(?:invention\s+)?plan(?:\s+(?:as|called|named|for)\s+(.+))?$/i);
  if (savePlanMatch) {
    const explicitTitle = savePlanMatch[1] && savePlanMatch[1].trim();
    const recentConvo = history.slice(-10);
    const firstUser = recentConvo.find((m) => m.role === 'user' && m.content.length > 8);
    const derivedTitle = explicitTitle || (firstUser ? firstUser.content.slice(0, 48) : 'Invention Plan');
    const lastBot = [...recentConvo].reverse().find((m) => m.role === 'assistant');
    const plan = savePlan(
      {
        title: derivedTitle,
        summary: lastBot ? lastBot.content.slice(0, 320) : 'Brainstormed with Gideon on phone.',
        details: 'Saved from your Gideon phone conversation. Tap Download or Share in Saved Plans to export as Markdown.',
        sourceMessages: recentConvo,
      },
      storage
    );
    return {
      handled: true,
      reply: 'Saved your invention plan "' + plan.title + '" right on your phone! You can view, download, or share it anytime from the Saved button.',
      action: { type: 'refresh_saved', planId: plan.id },
    };
  }
  if (/^(?:show|list|open)\s+(?:my\s+)?(?:saved\s+)?(?:plans|invention\s+plans|builds)\??$/i.test(t)) {
    const plans = listPlans(storage);
    if (!plans.length) {
      return {
        handled: true,
        reply: 'You have no saved invention plans yet. Brainstorm an idea with me and say "save our invention plan" to store it on your phone.',
      };
    }
    const names = plans.slice(0, 5).map((p, i) => (i + 1) + '. ' + p.title).join(' ');
    return {
      handled: true,
      reply: 'You have ' + plans.length + ' saved invention plan' + (plans.length === 1 ? '' : 's') + ': ' + names,
      action: { type: 'open_saved', tab: 'plans' },
    };
  }

  const openSiteMatch = t.match(/^(?:open|go\s+to|launch)\s+(.+)$/i);
  if (openSiteMatch) {
    const target = openSiteMatch[1].trim().replace(/[.!?]+$/, '');
    const targetLow = target.toLowerCase();
    if (QUICK_SITES[targetLow]) {
      return {
        handled: true,
        reply: 'Opening ' + target + ' in a new tab.',
        action: { type: 'open_url', url: QUICK_SITES[targetLow] },
      };
    }
    if (/^(?:https?:\/\/)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/\S*)?$/i.test(target)) {
      const url = /^https?:\/\//i.test(target) ? target : ('https://' + target);
      return {
        handled: true,
        reply: 'Opening ' + target + ' in a new tab.',
        action: { type: 'open_url', url },
      };
    }
    if (/\b(?:settings|camera|spotify|whatsapp|messages|phone|dialer|instagram|tiktok|snapchat|chrome|app)\b/i.test(targetLow)) {
      return {
        handled: true,
        reply: 'Because I run as a standalone web app inside your phone browser, Android does not allow me to launch native apps like ' + target + ' directly. I can open websites for you—just say "open YouTube" or any web address.',
      };
    }
  }

  const searchWebMatch = t.match(/^(?:search\s+(?:google\s+)?for|google)\s+(.+)$/i);
  if (searchWebMatch) {
    const q = searchWebMatch[1].trim();
    const url = 'https://www.google.com/search?q=' + encodeURIComponent(q);
    return {
      handled: true,
      reply: 'Opening a Google search for "' + q + '".',
      action: { type: 'open_url', url },
    };
  }

  if (/\b(?:what(?:'s|\s+is)\s+the\s+weather|weather\s+forecast|how(?:'s|\s+is)\s+the\s+weather)\b/i.test(low)) {
    const w = await fetchWeather(fetchImpl);
    if (w) return { handled: true, reply: w.reply, sources: [w.source] };
    return {
      handled: true,
      reply: 'I could not reach the weather service right now—you may be offline.',
    };
  }

  if (/\b(?:turn\s+(?:on|off)\s+(?:wi-?fi|bluetooth|flashlight|airplane)|change\s+(?:the\s+)?volume|take\s+a\s+screenshot|shut\s*down|restart\s+(?:my\s+)?(?:laptop|phone)|list\s+files\s+on\s+my\s+desktop|check\s+my\s+laptop)\b/i.test(low)) {
    return {
      handled: true,
      reply:
        'This phone version of Gideon runs independently in your browser, so it cannot control your Windows laptop or change Android system settings like Wi-Fi, Bluetooth, volume, or screenshots. On your phone I can open websites, set timers, save notes and invention plans, and export or share files.',
    };
  }

  if (/\b(?:upgrade\s+yourself|self[\s-]upgrade|change\s+your\s+(?:own\s+)?code|rewrite\s+yourself)\b/i.test(low)) {
    return {
      handled: true,
      reply:
        'Because this phone version is a static web app, it cannot rewrite its own hosted code files like the laptop version does. However, you can customize my greeting, voice speed, and custom instructions right now in the Settings button at the top, and reset them anytime.',
      action: { type: 'open_settings' },
    };
  }

  return { handled: false };
}
