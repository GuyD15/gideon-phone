// Pending-message queue for Gideon.
// Messages that arrive while Gideon is thinking or speaking are kept here (and
// already shown in the chat) so none of them is ever dropped.

export function createMessageQueue() {
  let items = [];
  return {
    push(text) {
      const clean = String(text || '').trim();
      if (!clean) return false;
      items.push(clean);
      return true;
    },
    takeAll() {
      const out = items;
      items = [];
      return out;
    },
    peek() {
      return items.slice();
    },
    clear() {
      items = [];
    },
    get size() {
      return items.length;
    },
  };
}

// Turns several queued messages into one prompt so Gideon answers all of them.
export function combineQueuedMessages(messages) {
  const list = (messages || []).map((m) => String(m || '').trim()).filter(Boolean);
  if (list.length <= 1) return list[0] || '';
  return (
    'I sent you these ' + list.length + ' messages in a row. Please read and answer every one of them, in order:\n' +
    list.map((m, i) => (i + 1) + '. ' + m).join('\n')
  );
}

// Pulls newly completed sentences out of a streaming reply.
// state: { spokenUpTo: number }. Returns an array of complete sentences not yet returned.
// Set final=true to also return the trailing partial sentence.
export function takeNewSentences(fullText, state, final = false) {
  const text = String(fullText || '');
  const out = [];
  const rest = text.slice(state.spokenUpTo || 0);
  const re = /[^.!?\n]*?(?:[.!?]+["')\]]*(?=\s|$)|\n+)/g;
  let m;
  let consumed = 0;
  while ((m = re.exec(rest)) !== null) {
    if (!m[0]) { re.lastIndex++; continue; }
    const piece = m[0].trim();
    consumed = m.index + m[0].length;
    // Avoid splitting on decimals like "3.14" or abbreviations like "e.g."
    if (piece) out.push(piece);
  }
  state.spokenUpTo = (state.spokenUpTo || 0) + consumed;
  if (final) {
    const tail = text.slice(state.spokenUpTo).trim();
    if (tail) out.push(tail);
    state.spokenUpTo = text.length;
  }
  return out;
}
