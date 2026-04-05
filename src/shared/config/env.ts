const fallbackApiBaseUrl = '/api';
const readEnvString = (key: string) => {
  const value = (import.meta.env as Record<string, unknown>)[key];

  return typeof value === 'string' ? value : undefined;
};

const configuredApiBaseUrl = readEnvString('VITE_API_BASE_URL');
const fallbackLlmBaseUrl = '/ollama';
const configuredLlmBaseUrl = readEnvString('VITE_LLM_BASE_URL');
const configuredLlmProvider = readEnvString('VITE_LLM_PROVIDER');
const configuredLlmModel = readEnvString('VITE_LLM_MODEL');
const configuredLlmApiKey = readEnvString('VITE_LLM_API_KEY');

const llmProvider =
  configuredLlmProvider === 'openai-compatible' ? 'openai-compatible' : 'ollama';

export const env = {
  apiBaseUrl:
    typeof configuredApiBaseUrl === 'string' && configuredApiBaseUrl.trim().length > 0
      ? configuredApiBaseUrl.trim()
      : fallbackApiBaseUrl,
  llm: {
    provider: llmProvider,
    baseUrl:
      typeof configuredLlmBaseUrl === 'string' && configuredLlmBaseUrl.trim().length > 0
        ? configuredLlmBaseUrl.trim()
        : fallbackLlmBaseUrl,
    model:
      typeof configuredLlmModel === 'string' && configuredLlmModel.trim().length > 0
        ? configuredLlmModel.trim()
        : 'llama3',
    apiKey:
      typeof configuredLlmApiKey === 'string' && configuredLlmApiKey.trim().length > 0
        ? configuredLlmApiKey.trim()
        : '',
  },
} as const;
