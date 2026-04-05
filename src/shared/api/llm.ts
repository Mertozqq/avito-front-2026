import axios from 'axios';

import { env } from '@/shared/config/env';
import type { ItemCategory } from '@/shared/types/items';

type AiRequestInput = {
  category: ItemCategory;
  title: string;
  price: number | null;
  description: string;
  params: Record<string, string>;
};

type OllamaGenerateResponse = {
  response: string;
};

type OpenAiCompatibleResponse = {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
};

type DescriptionSuggestion = {
  description: string;
};

type PriceSuggestion = {
  price: number;
  reasoning?: string;
};

const llmHttpClient = axios.create({
  baseURL: env.llm.baseUrl,
  timeout: 45000,
});

const categoryLabels: Record<ItemCategory, string> = {
  auto: 'Авто',
  electronics: 'Электроника',
  real_estate: 'Недвижимость',
};

const buildContextPayload = (input: AiRequestInput) => {
  return JSON.stringify(
    {
      category: categoryLabels[input.category],
      title: input.title,
      currentPrice: input.price,
      description: input.description || null,
      characteristics: Object.fromEntries(
        Object.entries(input.params).filter(([, value]) => value.trim().length > 0),
      ),
    },
    null,
    2,
  );
};

const extractJsonObject = (rawText: string): string => {
  const trimmedText = rawText.trim();
  const firstBraceIndex = trimmedText.indexOf('{');
  const lastBraceIndex = trimmedText.lastIndexOf('}');

  if (firstBraceIndex === -1 || lastBraceIndex === -1 || lastBraceIndex < firstBraceIndex) {
    throw new Error('LLM did not return JSON.');
  }

  return trimmedText.slice(firstBraceIndex, lastBraceIndex + 1);
};

const parseJsonResponse = <T>(rawText: string): T => {
  return JSON.parse(extractJsonObject(rawText)) as T;
};

const getOpenAiCompatibleMessageText = (responseData: OpenAiCompatibleResponse): string => {
  const content = responseData.choices?.[0]?.message?.content;

  if (typeof content === 'string') {
    return content;
  }

  if (Array.isArray(content)) {
    return content
      .map((part) => part.text ?? '')
      .join('')
      .trim();
  }

  throw new Error('LLM did not return a message.');
};

const buildDescriptionPrompt = (input: AiRequestInput) => {
  return `
Ты помогаешь улучшать объявления на русском языке для маркетплейса.
На входе структура объявления. Нельзя придумывать несуществующие факты и характеристики.
Если описание уже есть, улучши его. Если описания нет, создай новое.
Нужен короткий, живой и продающий текст на русском языке: 2-4 предложения, без markdown, без списков, без эмодзи.
Ответь строго JSON-объектом формата {"description":"..."}.

Данные объявления:
${buildContextPayload(input)}
`.trim();
};

const buildPricePrompt = (input: AiRequestInput) => {
  return `
Ты оцениваешь рыночную цену объявления в рублях для российского маркетплейса.
Используй только переданные данные и здравую рыночную оценку. Верни целое число без копеек.
Если текущая цена есть, можешь предложить более реалистичную. Не делай оценку заведомо абсурдной.
Ответь строго JSON-объектом формата {"price":123456,"reasoning":"короткое объяснение"}.

Данные объявления:
${buildContextPayload(input)}
`.trim();
};

const requestViaOllama = async <T>(prompt: string): Promise<T> => {
  const response = await llmHttpClient.post<OllamaGenerateResponse>('/api/generate', {
    model: env.llm.model,
    prompt,
    stream: false,
    format: 'json',
  });

  return parseJsonResponse<T>(response.data.response);
};

const requestViaOpenAiCompatible = async <T>(prompt: string): Promise<T> => {
  const response = await llmHttpClient.post<OpenAiCompatibleResponse>(
    '/chat/completions',
    {
      model: env.llm.model,
      messages: [
        {
          role: 'system',
          content: 'Always respond with a single valid JSON object and nothing else.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.4,
    },
    {
      headers: env.llm.apiKey
        ? {
            Authorization: `Bearer ${env.llm.apiKey}`,
          }
        : undefined,
    },
  );

  return parseJsonResponse<T>(getOpenAiCompatibleMessageText(response.data));
};

const requestLlm = async <T>(prompt: string): Promise<T> => {
  if (env.llm.provider === 'openai-compatible') {
    return requestViaOpenAiCompatible<T>(prompt);
  }

  return requestViaOllama<T>(prompt);
};

export const generateDescriptionSuggestion = async (
  input: AiRequestInput,
): Promise<DescriptionSuggestion> => {
  const response = await requestLlm<DescriptionSuggestion>(buildDescriptionPrompt(input));

  if (!response.description || !response.description.trim()) {
    throw new Error('LLM returned an empty description.');
  }

  return {
    description: response.description.trim(),
  };
};

export const generatePriceSuggestion = async (
  input: AiRequestInput,
): Promise<PriceSuggestion> => {
  const response = await requestLlm<PriceSuggestion>(buildPricePrompt(input));

  if (!Number.isFinite(response.price) || response.price <= 0) {
    throw new Error('LLM returned an invalid price.');
  }

  return {
    price: Math.round(response.price),
    reasoning: response.reasoning?.trim(),
  };
};
