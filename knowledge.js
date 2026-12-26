// Gideon Accuracy, Grounding & Learning Engine
// Works both in browser (ES module) and in Node.js for automated testing.

export const VERIFIED_FACTS_AND_MISCONCEPTIONS = [
  {
    id: 'moon-flag',
    patterns: [
      /\b(?:moon|lunar|apollo)\b.*\bflag\b/i,
      /\bflag\b.*\b(?:moon|lunar|apollo)\b/i,
      /\b(?:why|how)\b.*\bflag\b.*\b(?:mov|wav|rippl|flutter|blow)/i,
    ],
    topicContextMatch: /\b(?:moon|lunar|apollo\s*11|armstrong|aldrin)\b/i,
    contextRequiredForWeakPattern: true,
    weakPattern: /\bflag\b.*\b(?:mov|wav|rippl|flutter|blow|wind)/i,
    fact:
      'The Moon has no atmosphere and no air, so wind cannot move anything there. ' +
      'The Apollo flags appeared to wave because the astronauts twisted and jostled the flagpole while planting it into the lunar soil, ' +
      'and a horizontal rod stitched along the top edge held the fabric out so it would not droop in lunar gravity. ' +
      'Without air resistance to damp the motion, the fabric kept swinging for a few seconds after they let go.',
    forbiddenPatterns: [
      /\bbecause\s+of\s+(?:the\s+)?wind\b/i,
      /\bwind\s+(?:blew|moved|waved|caused|on\s+the\s+moon)\b/i,
      /\bsolar\s+wind\s+(?:moved|blew|waved)\b/i,
    ],
    source: {
      title: 'Lunar Flag Assembly (Wikipedia)',
      url: 'https://en.wikipedia.org/wiki/Lunar_Flag_Assembly',
    },
    checkQuestion:
      'Quick check: since there is no air on the Moon, what kept the flag swinging for a few seconds after the astronauts let go?',
  },
  {
    id: 'everest-height',
    patterns: [
      /\b(?:how\s+tall|height|elevation|altitude)\b.*\b(?:mount\s+)?everest\b/i,
      /\b(?:mount\s+)?everest\b.*\b(?:how\s+tall|height|elevation|tall|meters|metres|feet)\b/i,
    ],
    fact:
      'Mount Everest is 8,848.86 meters (29,031.7 feet) above sea level, as jointly established by Nepal and China in December 2020. ' +
      'It is Earth’s highest mountain above sea level.',
    forbiddenPatterns: [],
    source: {
      title: 'Mount Everest (Wikipedia)',
      url: 'https://en.wikipedia.org/wiki/Mount_Everest',
    },
    checkQuestion:
      'Quick check: is Mount Everest the tallest mountain from base to peak, or the highest above sea level?',
  },
  {
    id: 'great-wall-space',
    patterns: [
      /\bgreat\s+wall\b.*\b(?:space|moon|orbit|naked\s+eye)\b/i,
      /\b(?:space|moon|orbit)\b.*\bgreat\s+wall\b/i,
    ],
    fact:
      'The Great Wall of China is generally not visible to the naked eye from low Earth orbit, and definitely not from the Moon. ' +
      'It is narrow and blends into the surrounding rock and soil, though it can be photographed with telephoto lenses or radar.',
    forbiddenPatterns: [
      /\b(?:yes|is)\s+(?:easily\s+)?visible\s+from\s+(?:the\s+moon|space\s+with\s+the\s+naked\s+eye)\b/i,
    ],
    source: {
      title: 'Great Wall of China — Visibility from space (Wikipedia)',
      url: 'https://en.wikipedia.org/wiki/Great_Wall_of_China#Visibility_from_space',
    },
    checkQuestion:
      'Quick check: why is the Great Wall harder to spot from orbit than a wide river or highway?',
  },
  {
    id: 'ten-percent-brain',
    patterns: [
      /\b10\s*(?:%|percent)\b.*\bbrain\b/i,
      /\bbrain\b.*\b10\s*(?:%|percent)\b/i,
    ],
    fact:
      'The idea that humans only use 10 percent of their brains is a myth. ' +
      'Brain imaging shows that virtually all parts of the brain have known functions and are active over the course of a normal day, even during sleep.',
    forbiddenPatterns: [/\bwe\s+only\s+use\s+10\s*(?:%|percent)\b/i],
    source: {
      title: 'Ten percent of the brain myth (Wikipedia)',
      url: 'https://en.wikipedia.org/wiki/Ten_percent_of_the_brain_myth',
    },
    checkQuestion:
      'Quick check: what kind of medical evidence showed that we use far more than 10 percent of our brains?',
  },
  {
    id: 'seasons-cause',
    patterns: [
      /\b(?:why|what\s+causes?)\b.*\bseasons\b/i,
      /\bseasons\b.*\b(?:closer\s+to\s+the\s+sun|distance|tilt)\b/i,
    ],
    fact:
      'Earth’s seasons are caused by the 23.5-degree tilt of Earth’s axis as it orbits the Sun, not by Earth getting closer to or farther from the Sun. ' +
      'In fact, Earth is slightly closer to the Sun in January (Northern Hemisphere winter) than in July.',
    forbiddenPatterns: [/\bseasons\s+(?:are\s+)?caused\s+by\s+(?:earth\s+being\s+)?closer\s+to\s+the\s+sun\b/i],
    source: {
      title: 'Season (Wikipedia)',
      url: 'https://en.wikipedia.org/wiki/Season',
    },
    checkQuestion:
      'Quick check: if the Northern Hemisphere is tilted toward the Sun in June, what season is it in Australia at that same time?',
  },
  {
    id: 'lightning-twice',
    patterns: [
      /\blightning\b.*\b(?:never|twice|same\s+place)\b/i,
    ],
    fact:
      'Lightning absolutely can and does strike the same place more than once. ' +
      'Tall structures like the Empire State Building are struck dozens of times every year.',
    forbiddenPatterns: [/\blightning\s+never\s+strikes\s+(?:the\s+same\s+place\s+)?twice\b/i],
    source: {
      title: 'Lightning (Wikipedia)',
      url: 'https://en.wikipedia.org/wiki/Lightning',
    },
    checkQuestion:
      'Quick check: why do tall buildings or towers get struck repeatedly?',
  },
];

export const CORRECTION_RE =
  /^(?:no[,!\s]+|actually[,!\s]+|wait[,!\s]+|hold\s+on[,!\s]+)?(?:that(?:'s|\s+is)\s+(?:wrong|not\s+right|incorrect|false|inaccurate)|you(?:'re|\s+are)\s+wrong|you\s+got\s+that\s+wrong|not\s+true|double[\s-]check\s+that|are\s+you\s+sure|that\s+doesn'?t\s+sound\s+right)/i;

export const THEORY_RE =
  /\b(?:theor(?:y|ies)|speculat(?:e|ion)|what\s+if|could\s+humans?|time\s+travel|wormhole|multiverse|parallel\s+universe|aliens?|extraterrestrial|simulation\s+hypothesis|consciousness|afterlife|dark\s+matter|string\s+theory|colonize\s+mars|live\s+on\s+mars|opinion|do\s+you\s+think|philosoph(?:y|ical)|hypothes(?:is|es))\b/i;

export const LEARNING_RE =
  /\b(?:teach\s+me|explain|help\s+me\s+learn|how\s+does|how\s+do|how\s+did|why\s+does|why\s+do|why\s+did|study|quiz\s+me|break\s+down|walk\s+me\s+through|what\s+causes|learn\s+about)\b/i;

export const FACTUAL_RE =
  /^(?:what(?:'s|\s+is|\s+are|\s+was|\s+were)|who(?:'s|\s+is|\s+was|\s+were)|where(?:'s|\s+is|\s+are)|when(?:\s+was|\s+did|\s+is)|how\s+(?:tall|high|far|old|many|much|long|big|fast|deep|heavy|does|do|did)|why\s+(?:is|are|was|were|did|does|do)|tell\s+me\s+about|explain|define|teach\s+me|is\s+it\s+true)\b/i;

export function isCorrectionMessage(text) {
  return CORRECTION_RE.test((text || '').trim());
}

export function isTheoryQuestion(text) {
  return THEORY_RE.test((text || '').trim());
}

export function isLearningQuestion(text) {
  return LEARNING_RE.test((text || '').trim());
}

export function isFactualQuestion(text) {
  const t = (text || '').trim();
  return FACTUAL_RE.test(t) || t.endsWith('?');
}

export function matchVerifiedFact(text, recentMessages = []) {
  const t = (text || '').trim();
  const recentContext = recentMessages
    .slice(-6)
    .map((m) => m.content || '')
    .join(' ');

  for (const entry of VERIFIED_FACTS_AND_MISCONCEPTIONS) {
    for (const pat of entry.patterns) {
      if (pat.test(t)) return entry;
    }
    if (entry.contextRequiredForWeakPattern && entry.weakPattern && entry.topicContextMatch) {
      if (entry.weakPattern.test(t) && entry.topicContextMatch.test(recentContext)) {
        return entry;
      }
    }
  }
  return null;
}

export function buildSearchQuery(text, recentMessages = []) {
  let q = (text || '').trim();

  // Specific clean rewrites for common patterns
  const capitalMatch = q.match(/\bcapital\s+of\s+([a-z\s'-]+?)\??$/i);
  if (capitalMatch) {
    return capitalMatch[1].trim();
  }

  // Strip conversational lead-ins repeatedly
  const leadIns = [
    /^(?:hey\s+gideon[,\s]+|gideon[,\s]+)/i,
    /^(?:can\s+you\s+|please\s+|could\s+you\s+|do\s+you\s+think\s+|in\s+your\s+opinion[,\s]+)/i,
    /^(?:teach\s+me\s+how\s+|teach\s+me\s+about\s+|teach\s+me\s+|help\s+me\s+learn\s+(?:about\s+|how\s+)?|tell\s+me\s+about\s+|explain\s+(?:how\s+|why\s+|what\s+)?)/i,
    /^(?:what\s+is\s+the\s+|what\s+is\s+|what's\s+the\s+|what's\s+|what\s+are\s+|who\s+is\s+|who\s+was\s+|where\s+is\s+|when\s+was\s+|when\s+did\s+|how\s+tall\s+is\s+|how\s+high\s+is\s+|why\s+did\s+|why\s+does\s+|why\s+do\s+|how\s+does\s+|how\s+do\s+|how\s+did\s+|could\s+)/i,
  ];
  for (const re of leadIns) {
    q = q.replace(re, '').trim();
  }

  // Strip conversational endings
  q = q
    .replace(/\b(?:could\s+ever\s+be\s+possible|could\s+be\s+possible|is\s+possible|works?|actually\s+works?)\s*[?!.]*$/i, '')
    .replace(/[?!.]+$/g, '')
    .trim();

  // If it's a theory question mentioning a specific science concept, focus on that concept
  const theoryConcepts = [
    ['wormhole', 'Wormhole'],
    ['time travel', 'Time travel'],
    ['black hole', 'Black hole'],
    ['multiverse', 'Multiverse'],
    ['dark matter', 'Dark matter'],
    ['string theory', 'String theory'],
    ['simulation hypothesis', 'Simulation hypothesis'],
    ['colonize mars', 'Colonization of Mars'],
    ['live on mars', 'Colonization of Mars'],
  ];
  const lowQ = q.toLowerCase();
  for (const [needle, canonical] of theoryConcepts) {
    if (lowQ.includes(needle)) return canonical;
  }

  const looksFollowUp = q.split(/\s+/).length <= 4 && /\b(?:it|they|them|that|this|the\s+\w+)\b/i.test(text);
  if (looksFollowUp && recentMessages.length > 0) {
    const lastUser = [...recentMessages].reverse().find((m) => m.role === 'user' && m.content !== text);
    if (lastUser && lastUser.content) {
      const ctx = lastUser.content
        .replace(/^(?:what\s+is|who\s+was|tell\s+me\s+about|explain)\s+/i, '')
        .replace(/[?!.]+$/g, '')
        .trim()
        .slice(0, 60);
      if (ctx && !q.toLowerCase().includes(ctx.toLowerCase())) {
        q = (ctx + ' ' + q).trim();
      }
    }
  }
  return q || text.trim();
}

function decodeEntities(str) {
  return (str || '')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

// Slow Wikipedia lookups must never stall a reply: the whole lookup (search +
// extract) gets one shared time budget, then it is aborted.
export const WIKI_TIMEOUT_MS = 2800;

async function fetchWithBudget(fetchImpl, url, options, deadline) {
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw new Error('Wikipedia lookup timed out');
  if (typeof AbortController === 'undefined') {
    return Promise.race([
      fetchImpl(url, options),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Wikipedia lookup timed out')), remaining)),
    ]);
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), remaining);
  try {
    return await fetchImpl(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Greetings and small talk never need a Wikipedia lookup.
const TRIVIAL_RE =
  /^(?:(?:hey|hi|hello|yo|hiya|howdy)(?:\s+(?:there|gideon))?|good\s+(?:morning|afternoon|evening|night)(?:\s+gideon)?|how\s+(?:are|r)\s+(?:you|u)(?:\s+doing|\s+today)?|how(?:'s|\s+is)\s+it\s+going|what(?:'s|\s+is)\s+up|sup|thanks?(?:\s+you)?(?:\s+gideon)?|thank\s+you(?:\s+so\s+much)?|ok(?:ay)?|cool|nice|great|awesome|lol|haha|yes|no|yeah|nope|bye|goodbye|see\s+you|talk\s+later|who\s+are\s+you|what(?:'s|\s+is)\s+your\s+name|are\s+you\s+there|can\s+you\s+hear\s+me|i(?:'m|\s+am)\s+(?:good|fine|great|ok|okay|tired|bored|happy|sad))[\s!.,?]*$/i;

export function isTrivialConversation(text) {
  const t = (text || '').trim().replace(/^(?:hey\s+)?gideon[,\s]+/i, '');
  return !t || TRIVIAL_RE.test(t);
}

export async function lookupWikipedia(query, fetchImpl = globalThis.fetch, options = {}) {
  if (!query || typeof fetchImpl !== 'function') return null;
  const timeoutMs = typeof options.timeoutMs === 'number' ? options.timeoutMs : WIKI_TIMEOUT_MS;
  const deadline = Date.now() + timeoutMs;
  const headers = typeof window === 'undefined'
    ? { Accept: 'application/json', 'User-Agent': 'GideonPhone/1.0 (standalone learning assistant)' }
    : {};
  try {
    const searchUrl =
      'https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=3&format=json&origin=*&srsearch=' +
      encodeURIComponent(query);
    const searchRes = await fetchWithBudget(fetchImpl, searchUrl, { headers }, deadline);
    if (!searchRes.ok) return null;
    const searchData = await searchRes.json();
    const hits = (searchData && searchData.query && searchData.query.search) || [];
    if (!hits.length) return null;

    const topTitle = hits[0].title;
    // Fetch clean plain-text intro extract via MediaWiki query API (CORS-friendly, no HTML entities)
    const extractUrl =
      'https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&format=json&origin=*&titles=' +
      encodeURIComponent(topTitle);
    const extRes = await fetchWithBudget(fetchImpl, extractUrl, { headers }, deadline);
    if (extRes.ok) {
      const extData = await extRes.json();
      const pages = extData && extData.query && extData.query.pages;
      const firstPage = pages && Object.values(pages)[0];
      if (firstPage && firstPage.extract) {
        const finalTitle = firstPage.title || topTitle;
        return {
          title: finalTitle,
          extract: firstPage.extract.trim(),
          url: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(finalTitle.replace(/ /g, '_')),
        };
      }
    }

    const snippet = decodeEntities((hits[0].snippet || '').replace(/<[^>]+>/g, ''));
    return {
      title: topTitle,
      extract: snippet,
      url: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(topTitle.replace(/ /g, '_')),
    };
  } catch {
    return null;
  }
}

export async function groundQuery(text, recentMessages = [], options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const online =
    options.online !== undefined
      ? options.online
      : typeof navigator === 'undefined'
        ? true
        : navigator.onLine !== false;

  const correction = isCorrectionMessage(text);
  const theory = isTheoryQuestion(text);
  const learning = isLearningQuestion(text);
  const factual = isFactualQuestion(text) || learning;

  const verified = matchVerifiedFact(text, recentMessages);

  const trivial = isTrivialConversation(text) && !correction;

  let wiki = null;
  if (online && !trivial && (factual || theory || correction) && !verified) {
    let searchTarget = text;
    if (correction && recentMessages.length > 0) {
      const prevUser = [...recentMessages].reverse().find((m) => m.role === 'user' && !isCorrectionMessage(m.content));
      if (prevUser) searchTarget = prevUser.content;
    }
    const q = buildSearchQuery(searchTarget, recentMessages);
    wiki = await lookupWikipedia(q, fetchImpl, { timeoutMs: options.timeoutMs });
  }

  let verifiedFromPrev = null;
  if (correction && !verified && recentMessages.length > 0) {
    const prevUser = [...recentMessages].reverse().find((m) => m.role === 'user' && !isCorrectionMessage(m.content));
    if (prevUser) {
      verifiedFromPrev = matchVerifiedFact(prevUser.content, recentMessages);
    }
  }

  const activeVerified = verified || verifiedFromPrev;

  const sources = [];
  if (activeVerified && activeVerified.source) sources.push(activeVerified.source);
  if (wiki) sources.push({ title: wiki.title + ' (Wikipedia)', url: wiki.url });

  return {
    correction,
    theory,
    learning,
    factual,
    trivial,
    online,
    verified: activeVerified,
    wiki,
    sources,
  };
}

export function buildGroundingInstruction(grounding) {
  const parts = [];

  if (grounding.verified) {
    parts.push(
      'VERIFIED FACT (you MUST follow this accurately and never contradict it): ' + grounding.verified.fact
    );
  }

  if (grounding.wiki) {
    parts.push(
      'VERIFIED WIKIPEDIA REFERENCE (' + grounding.wiki.title + '): ' + grounding.wiki.extract.slice(0, 900)
    );
    parts.push(
      'Base your factual answer on this reference. Do not invent extra numbers, dates, quotes, or citations not supported by it.'
    );
  }

  if (grounding.correction) {
    parts.push(
      'The user is pointing out a possible error in your previous reply. Acknowledge it warmly without being defensive, re-state the verified fact above if available, or clearly admit you cannot verify it right now if offline.'
    );
  }

  if (grounding.theory) {
    parts.push(
      'This involves theories, speculation, or open questions. Explicitly separate Established facts from Theories or speculation (for example: "Established fact: ... Theory and speculation: ...").'
    );
  }

  if (grounding.learning) {
    parts.push(
      'The user wants to learn. Explain the concept clearly in plain language, and end with one short check-your-understanding question.'
    );
  }

  if (!grounding.verified && !grounding.wiki && grounding.factual && !grounding.theory) {
    parts.push(
      grounding.online
        ? 'No external reference was retrieved for this question. Only state facts you are genuinely confident in. If you are unsure, say "I am not sure about that" instead of guessing.'
        : 'You are currently offline and cannot verify against Wikipedia. Only state well-established facts you are confident in, mention that you are offline, and say "I am not sure" rather than guessing.'
    );
  }

  return parts.join('\n\n');
}

export function enforceAccuracyGuard(replyText, grounding) {
  let text = (replyText || '').trim();
  if (!grounding) return text;

  if (grounding.verified) {
    const violated = (grounding.verified.forbiddenPatterns || []).some((re) => re.test(text));
    if (violated || !text) {
      text = grounding.verified.fact;
      if (grounding.learning && grounding.verified.checkQuestion) {
        text += ' ' + grounding.verified.checkQuestion;
      }
    }
  }

  if (grounding.theory && !/\b(?:established|known\s+fact|theory|speculat|hypothes|proven|unproven)\b/i.test(text)) {
    text = 'Keep in mind this mixes established science with open theory and speculation. ' + text;
  }

  return text;
}

export function buildFallbackGroundedReply(userText, grounding) {
  if (grounding.verified) {
    let reply = grounding.correction
      ? 'Good catch—thank you for calling that out. Let me correct that: ' + grounding.verified.fact
      : grounding.verified.fact;
    if ((grounding.learning || !grounding.correction) && grounding.verified.checkQuestion) {
      reply += ' ' + grounding.verified.checkQuestion;
    }
    return reply;
  }

  if (grounding.wiki) {
    const sentences = grounding.wiki.extract.match(/[^.!?]+[.!?]+/g) || [grounding.wiki.extract];
    let picked = sentences.slice(0, 3);
    if (/\bcapital\b/i.test(userText)) {
      const capSentence = sentences.find((s) => /\bcapital\b/i.test(s));
      if (capSentence && !picked.includes(capSentence)) picked = [capSentence, ...sentences.slice(0, 2)];
    }
    const summary = picked.join(' ').trim();
    let reply = grounding.correction
      ? 'Good catch—let me double-check that. According to Wikipedia (' + grounding.wiki.title + '): ' + summary
      : grounding.theory
        ? 'Established fact from Wikipedia (' + grounding.wiki.title + '): ' + summary + ' Theory and speculation: beyond what is verified here, deeper explanations remain open hypotheses rather than proven fact.'
        : summary;
    if (grounding.learning) {
      reply += ' Quick check: what part of ' + grounding.wiki.title + ' would you like to unpack next, or want me to quiz you on it?';
    }
    return reply;
  }

  if (grounding.correction) {
    return grounding.online
      ? 'Good catch. I could not pull up a verified source for that exact point right now, so I will not guess. If you tell me the exact topic name, I can check Wikipedia for you.'
      : 'Good catch. I am offline right now so I cannot verify that against a source, and I would rather admit I am unsure than guess.';
  }

  if (grounding.theory) {
    return 'Established fact: when exploring big ideas, we should separate what science has actually observed from open hypotheses. Theory and speculation: once you tap "Load On-Device AI" above, we can brainstorm and debate theories in full depth right on your phone!';
  }

  return grounding.online
    ? 'I am not sure about that and I do not want to guess or give you false information. Tap "Load On-Device AI" to enable full conversation, or ask me a specific factual question and I will check Wikipedia for you.'
    : 'I am offline right now and my on-device AI model is not loaded yet, so I am not sure and will not guess. Once the on-device AI is downloaded, we can chat offline too.';
}
