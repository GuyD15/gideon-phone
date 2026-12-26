// Gideon Phone On-Device AI Engine (WebLLM / WebGPU)
// Runs completely inside Chrome on Android (Pixel 9 Pro) with zero accounts or API keys.
// Once downloaded, weights stay cached in browser storage and work offline.

export const MODEL_CATALOG = [
  {
    key: 'Qwen2.5-0.5B-Instruct',
    label: 'Qwen 2.5 0.5B (Fastest on phones — Recommended)',
    downloadSize: '~350 MB',
    vramMb: 945,
    f16Id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    f32Id: 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC',
  },
  {
    key: 'Llama-3.2-1B-Instruct',
    label: 'Llama 3.2 1B (Fast & Light)',
    downloadSize: '~700 MB',
    vramMb: 879,
    f16Id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',
    f32Id: 'Llama-3.2-1B-Instruct-q4f32_1-MLC',
  },
  {
    key: 'Llama-3.2-3B-Instruct',
    label: 'Llama 3.2 3B (Smarter — Same family as Laptop)',
    downloadSize: '~1.8 GB',
    vramMb: 2264,
    f16Id: 'Llama-3.2-3B-Instruct-q4f16_1-MLC',
    f32Id: 'Llama-3.2-3B-Instruct-q4f32_1-MLC',
  },
  {
    key: 'Qwen2.5-1.5B-Instruct',
    label: 'Qwen 2.5 1.5B (Balanced)',
    downloadSize: '~1.0 GB',
    vramMb: 1630,
    f16Id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    f32Id: 'Qwen2.5-1.5B-Instruct-q4f32_1-MLC',
  },
  {
    key: 'SmolLM2-360M-Instruct',
    label: 'SmolLM2 360M (Ultra-Light)',
    downloadSize: '~250 MB',
    vramMb: 376,
    f16Id: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
    f32Id: 'SmolLM2-360M-Instruct-q4f32_1-MLC',
  },
];

export const HISTORY_LIMIT = 4;
export const MAX_REPLY_TOKENS = 160;

export function buildSystemPrompt(prefs = {}) {
  const owner = prefs && typeof prefs.owner === 'string' ? prefs.owner.trim() : '';
  // Kept short on purpose: a long system prompt makes phone prefill slow.
  let prompt =
    'You are Gideon, a warm, friendly corgi AI companion' + (owner ? ' talking with ' + owner : '') + '. ' +
    'Answer in plain spoken English, usually 1 to 3 short sentences, no markdown. ' +
    'Never guess facts; if unsure say "I am not sure about that." ' +
    'Accuracy rules: follow any VERIFIED FACT or WIKIPEDIA REFERENCE exactly. Separate facts from theory. ' +
    'If corrected, admit it and fix it. For learning, end with one short check question.';
  if (prefs.customInstructions && prefs.customInstructions.trim()) {
    prompt += ' User preferences: ' + prefs.customInstructions.trim().slice(0, 300);
  }
  return prompt;
}

export async function detectWebGPU() {
  if (typeof navigator === 'undefined' || !navigator.gpu) {
    return { supported: false, hasF16: false, reason: 'This browser does not expose WebGPU (navigator.gpu is missing).' };
  }
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) {
      return { supported: false, hasF16: false, reason: 'No compatible WebGPU graphics adapter was found.' };
    }
    const hasF16 = Boolean(adapter.features && adapter.features.has('shader-f16'));
    return { supported: true, hasF16, reason: '' };
  } catch (e) {
    return { supported: false, hasF16: false, reason: String(e) };
  }
}

export function resolveModelId(modelKey, hasF16) {
  const entry = MODEL_CATALOG.find((m) => m.key === modelKey) || MODEL_CATALOG[0];
  return {
    entry,
    mlcModelId: hasF16 ? entry.f16Id : entry.f32Id,
  };
}

export class GideonLocalAI {
  constructor() {
    this.engine = null;
    this.loadedModelId = null;
    this.loading = false;
    this.webgpu = null;
  }

  async init(modelKey, onProgress) {
    if (this.loading) return false;
    this.loading = true;
    try {
      this.webgpu = await detectWebGPU();
      if (!this.webgpu.supported) {
        throw new Error(this.webgpu.reason || 'WebGPU is not supported in this browser.');
      }

      const { entry, mlcModelId } = resolveModelId(modelKey, this.webgpu.hasF16);
      if (this.engine && this.loadedModelId === mlcModelId) {
        return true;
      }

      if (onProgress) onProgress({ progress: 0.02, text: 'Loading WebLLM runtime...' });

      let webllm;
      try {
        webllm = await import('https://esm.run/@mlc-ai/web-llm');
      } catch {
        webllm = await import('https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm/+esm');
      }

      if (this.engine && typeof this.engine.unload === 'function') {
        try { await this.engine.unload(); } catch {}
      }

      this.engine = await webllm.CreateMLCEngine(mlcModelId, {
        initProgressCallback: (report) => {
          if (onProgress) {
            onProgress({
              progress: typeof report.progress === 'number' ? report.progress : 0,
              text: report.text || ('Downloading ' + entry.label + '...'),
            });
          }
        },
      });
      this.loadedModelId = mlcModelId;
      return true;
    } finally {
      this.loading = false;
    }
  }

  isReady() {
    return Boolean(this.engine && this.loadedModelId);
  }

  // Generates a reply. Pass { stream: true, onChunk(partialText) } to receive the
  // reply live as it is generated. History is kept compact and replies short so
  // on-device inference starts answering quickly.
  async generate(messages, groundingInstruction, prefs, options = {}) {
    if (!this.engine) {
      throw new Error('On-device AI model is not loaded yet.');
    }
    const sys = buildSystemPrompt(prefs);
    const fullSystem = groundingInstruction ? (sys + '\n\n' + groundingInstruction) : sys;
    const historyLimit = options.historyLimit || HISTORY_LIMIT;
    const chatMessages = [
      { role: 'system', content: fullSystem },
      ...(messages || []).slice(-historyLimit).map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      })),
    ];
    const maxTokens = options.maxTokens || (options.detailed ? 220 : MAX_REPLY_TOKENS);
    const onChunk = typeof options.onChunk === 'function' ? options.onChunk : null;
    const wantStream = Boolean(options.stream && onChunk);

    if (wantStream) {
      try {
        const chunks = await this.engine.chat.completions.create({
          messages: chatMessages,
          temperature: 0.35,
          max_tokens: maxTokens,
          stream: true,
        });
        let full = '';
        for await (const chunk of chunks) {
          if (options.shouldStop && options.shouldStop()) {
            try { if (typeof this.engine.interruptGenerate === 'function') await this.engine.interruptGenerate(); } catch {}
            break;
          }
          const choice = chunk && chunk.choices && chunk.choices[0];
          const delta = choice && choice.delta && typeof choice.delta.content === 'string' ? choice.delta.content : '';
          if (!delta) continue;
          full += delta;
          try { onChunk(full); } catch {}
        }
        if (full.trim()) return full.trim();
      } catch (e) {
        // Fall back to a normal (non-streaming) request below.
      }
    }

    const reply = await this.engine.chat.completions.create({
      messages: chatMessages,
      temperature: 0.35,
      max_tokens: maxTokens,
    });
    const content = reply && reply.choices && reply.choices[0] && reply.choices[0].message && reply.choices[0].message.content;
    const text = (content || '').trim();
    if (onChunk && text) { try { onChunk(text); } catch {} }
    return text;
  }
}
