import { GoogleGenAI } from '@google/genai';

export const FAST_GEMINI_MODEL = 'gemini-4-hydrogen';
export const REASONING_GEMINI_MODEL = 'gemini-4-neon';
export const EMBEDDING_GEMINI_MODEL = 'gemini-embedding-2';

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export interface AIStatusResult {
  geminiConfigured: boolean;
  geminiReachable: boolean;
  geminiError?: string;
  ollamaBaseUrl?: string;
  ollamaReachable: boolean;
  ollamaModels?: string[];
  ollamaError?: string;
}

export async function generateStructuredJson<T>(params: {
  prompt: string;
  model?: string;
  temperature?: number;
}): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const client = getGeminiClient();
  if (!client) {
    return { ok: false, error: 'GEMINI_API_KEY is not configured on the server.' };
  }

  try {
    const response = await client.models.generateContent({
      model: params.model || FAST_GEMINI_MODEL,
      contents: params.prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: params.temperature ?? 0.2,
      },
    });

    const raw = response.text?.trim();
    if (!raw) {
      return { ok: false, error: 'Gemini returned an empty response.' };
    }

    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
    const parsed = JSON.parse(cleaned) as T;
    return { ok: true, data: parsed };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Failed to generate structured response from Gemini.',
    };
  }
}

export async function generateText(params: {
  prompt: string;
  model?: string;
  temperature?: number;
}): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const client = getGeminiClient();
  if (!client) {
    return { ok: false, error: 'GEMINI_API_KEY is not configured on the server.' };
  }

  try {
    const response = await client.models.generateContent({
      model: params.model || FAST_GEMINI_MODEL,
      contents: params.prompt,
      config: {
        temperature: params.temperature ?? 0.3,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      return { ok: false, error: 'Gemini returned an empty text response.' };
    }
    return { ok: true, text };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Gemini text generation failed.',
    };
  }
}

export async function generateEmbedding(
  text: string,
  ollamaConfig?: { baseUrl?: string; embeddingModel?: string }
): Promise<{ ok: true; values: number[]; provider: 'gemini' | 'ollama' } | { ok: false; error: string }> {
  const trimmed = text.trim().slice(0, 8000);
  if (!trimmed) {
    return { ok: false, error: 'Cannot generate embedding for empty text.' };
  }

  // Optional explicit Ollama embedding if configured by user
  if (ollamaConfig?.baseUrl) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`${ollamaConfig.baseUrl.replace(/\/$/, '')}/api/embeddings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: ollamaConfig.embeddingModel || 'nomic-embed-text',
          prompt: trimmed,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (res.ok) {
        const json = (await res.json()) as { embedding?: number[] };
        if (Array.isArray(json.embedding) && json.embedding.length > 0) {
          return { ok: true, values: json.embedding, provider: 'ollama' };
        }
      }
    } catch {
      // Fall through to Gemini embedding if configured
    }
  }

  const client = getGeminiClient();
  if (!client) {
    return {
      ok: false,
      error: 'Embedding service unavailable: GEMINI_API_KEY is not configured and Ollama is unreachable.',
    };
  }

  try {
    const response = await client.models.embedContent({
      model: EMBEDDING_GEMINI_MODEL,
      contents: trimmed,
    });

    const values = response.embeddings?.[0]?.values;
    if (!Array.isArray(values) || values.length === 0) {
      return { ok: false, error: 'Gemini embedding API returned no vector values.' };
    }
    return { ok: true, values, provider: 'gemini' };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Failed to generate embedding vector.',
    };
  }
}

export function cosineSimilarity(vecA: number[], vecB: number[]): number | null {
  if (!vecA?.length || !vecB?.length || vecA.length !== vecB.length) {
    return null;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return null;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export async function probeAIHealth(ollamaBaseUrl?: string): Promise<AIStatusResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const result: AIStatusResult = {
    geminiConfigured: Boolean(apiKey),
    geminiReachable: false,
    ollamaBaseUrl: ollamaBaseUrl || process.env.OLLAMA_BASE_URL || undefined,
    ollamaReachable: false,
  };

  if (apiKey) {
    try {
      const client = getGeminiClient()!;
      const res = await client.models.generateContent({
        model: FAST_GEMINI_MODEL,
        contents: 'Reply with OK',
      });
      result.geminiReachable = Boolean(res.text);
    } catch (err: any) {
      result.geminiReachable = false;
      result.geminiError = err?.message || 'Gemini probe failed';
    }
  } else {
    result.geminiError = 'GEMINI_API_KEY environment variable is not set.';
  }

  if (result.ollamaBaseUrl) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`${result.ollamaBaseUrl.replace(/\/$/, '')}/api/tags`, {
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as { models?: Array<{ name: string }> };
        result.ollamaReachable = true;
        result.ollamaModels = (data.models || []).map((m) => m.name);
      } else {
        result.ollamaError = `HTTP ${res.status}`;
      }
    } catch (err: any) {
      result.ollamaError = err?.message || 'Ollama endpoint unreachable';
    }
  } else {
    result.ollamaError = 'No Ollama endpoint configured.';
  }

  return result;
}
