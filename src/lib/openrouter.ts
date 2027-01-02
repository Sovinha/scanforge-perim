import 'server-only';

export const DEFAULT_OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
export const DEFAULT_OPENROUTER_MODEL = 'deepseek/deepseek-v4-flash';

type OpenRouterRole = 'system' | 'user' | 'assistant';

export interface OpenRouterMessage {
  role: OpenRouterRole;
  content: string;
}

export interface OpenRouterJsonRequest {
  messages: readonly OpenRouterMessage[];
  maxTokens: number;
  temperature?: number;
  timeoutMs?: number;
}

export type OpenRouterErrorCode =
  | 'http'
  | 'rate_limit'
  | 'timeout'
  | 'network'
  | 'invalid_response';

export class OpenRouterError extends Error {
  constructor(
    message: string,
    readonly code: OpenRouterErrorCode,
    readonly status: number | null = null,
    readonly retryAfter: string | null = null
  ) {
    super(message);
    this.name = 'OpenRouterError';
  }
}

export function isOpenRouterConfigured(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY?.trim());
}

export function getOpenRouterModel(): string {
  return process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;
}

/**
 * Parses a JSON object from an LLM response, tolerating markdown fences or
 * stray trailing tokens emitted after the closing brace.
 */
export function parseLlmJsonObject<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    if (start === -1) throw new SyntaxError('No JSON object found in LLM response');
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < cleaned.length; i += 1) {
      const ch = cleaned[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        depth += 1;
      } else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          return JSON.parse(cleaned.slice(start, i + 1)) as T;
        }
      }
    }
    throw new SyntaxError('Unterminated JSON object in LLM response');
  }
}

export async function requestOpenRouterJson(
  request: OpenRouterJsonRequest
): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new OpenRouterError(
      'OPENROUTER_API_KEY is not configured',
      'network'
    );
  }

  if (!Number.isInteger(request.maxTokens) || request.maxTokens < 1) {
    throw new RangeError('maxTokens must be a positive integer');
  }

  const baseUrl =
    process.env.OPENROUTER_BASE_URL?.trim() || DEFAULT_OPENROUTER_BASE_URL;
  const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
  const referer = process.env.OPENROUTER_HTTP_REFERER?.trim();
  const title = process.env.OPENROUTER_X_TITLE?.trim();
  if (referer) headers['HTTP-Referer'] = referer;
  if (title) headers['X-Title'] = title;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: getOpenRouterModel(),
        messages: request.messages,
        response_format: { type: 'json_object' },
        reasoning: { enabled: false },
        temperature: request.temperature,
        max_tokens: request.maxTokens,
      }),
      signal: AbortSignal.timeout(request.timeoutMs ?? 9000),
    });
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === 'TimeoutError' || error.name === 'AbortError');
    throw new OpenRouterError(
      timedOut
        ? 'OpenRouter request timed out'
        : 'OpenRouter network request failed',
      timedOut ? 'timeout' : 'network'
    );
  }

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const errorBody: unknown = await response.json();
      if (
        typeof errorBody === 'object' &&
        errorBody !== null &&
        'error' in errorBody &&
        typeof errorBody.error === 'object' &&
        errorBody.error !== null &&
        'message' in errorBody.error &&
        typeof errorBody.error.message === 'string'
      ) {
        detail = errorBody.error.message.slice(0, 240);
      }
    } catch {
      // The status code is enough to classify a non-JSON error response.
    }
    throw new OpenRouterError(
      `OpenRouter request failed (${detail})`,
      response.status === 429 ? 'rate_limit' : 'http',
      response.status,
      response.headers.get('Retry-After')
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new OpenRouterError(
      'OpenRouter returned an invalid JSON response',
      'invalid_response',
      response.status
    );
  }

  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('choices' in payload) ||
    !Array.isArray(payload.choices)
  ) {
    throw new OpenRouterError(
      'OpenRouter response did not contain completion choices',
      'invalid_response',
      response.status
    );
  }

  const firstChoice: unknown = payload.choices[0];
  if (
    typeof firstChoice !== 'object' ||
    firstChoice === null ||
    !('message' in firstChoice) ||
    typeof firstChoice.message !== 'object' ||
    firstChoice.message === null ||
    !('content' in firstChoice.message) ||
    typeof firstChoice.message.content !== 'string'
  ) {
    throw new OpenRouterError(
      'OpenRouter response did not contain JSON completion content',
      'invalid_response',
      response.status
    );
  }

  return firstChoice.message.content;
}
