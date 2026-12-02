import { probeAIHealth } from './aiService';
import firebaseConfig from '../../../firebase-applet-config.json';

export interface IntegrationHealthSnapshot {
  timestamp: string;
  serverStatus: 'online';
  firebaseConfigured: boolean;
  firebaseProjectId: string;
  gemini: {
    configured: boolean;
    reachable: boolean;
    error?: string;
  };
  ollama: {
    baseUrl?: string;
    reachable: boolean;
    models?: string[];
    error?: string;
  };
  publicBoards: Array<{
    name: string;
    endpoint: string;
    reachable: boolean;
    statusCode?: number;
    note?: string;
  }>;
  restrictedPortals: Array<{
    name: string;
    status: 'blocked';
    note: string;
  }>;
}

async function probeUrl(url: string): Promise<{ reachable: boolean; statusCode?: number; note?: string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: { 'User-Agent': 'PersonalAICareerAssistant/1.0' },
    });
    clearTimeout(timer);
    return { reachable: res.ok, statusCode: res.status };
  } catch (err: any) {
    return { reachable: false, note: err?.message || 'Network request failed' };
  }
}

export async function getIntegrationHealthSnapshot(ollamaBaseUrl?: string): Promise<IntegrationHealthSnapshot> {
  const [aiStatus, remotive, arbeitnow] = await Promise.all([
    probeAIHealth(ollamaBaseUrl),
    probeUrl('https://remotive.com/api/remote-jobs?limit=1'),
    probeUrl('https://www.arbeitnow.com/api/job-board-api'),
  ]);

  return {
    timestamp: new Date().toISOString(),
    serverStatus: 'online',
    firebaseConfigured: Boolean(firebaseConfig.projectId && firebaseConfig.firestoreDatabaseId),
    firebaseProjectId: firebaseConfig.projectId,
    gemini: {
      configured: aiStatus.geminiConfigured,
      reachable: aiStatus.geminiReachable,
      error: aiStatus.geminiError,
    },
    ollama: {
      baseUrl: aiStatus.ollamaBaseUrl,
      reachable: aiStatus.ollamaReachable,
      models: aiStatus.ollamaModels,
      error: aiStatus.ollamaError,
    },
    publicBoards: [
      {
        name: 'Remotive Remote API',
        endpoint: 'https://remotive.com/api/remote-jobs',
        ...remotive,
      },
      {
        name: 'Arbeitnow Job API',
        endpoint: 'https://www.arbeitnow.com/api/job-board-api',
        ...arbeitnow,
      },
    ],
    restrictedPortals: [
      {
        name: 'LinkedIn',
        status: 'blocked',
        note: 'Requires partner API; automated scraping blocked. Use Manual Job URL Import.',
      },
      {
        name: 'Naukri',
        status: 'blocked',
        note: 'Requires partner API; automated scraping blocked. Use Manual Job URL Import.',
      },
      {
        name: 'Indeed',
        status: 'blocked',
        note: 'Requires publisher/partner API; automated scraping blocked. Use Manual Job URL Import.',
      },
    ],
  };
}
