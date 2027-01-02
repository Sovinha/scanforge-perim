import { NextResponse } from 'next/server';
import { checkApiRateLimit } from '@/engine/rateLimit';
import { readJsonBody } from '@/engine/requestGuard';
import {
  isOpenRouterConfigured,
  OpenRouterError,
  requestOpenRouterJson,
} from '@/lib/openrouter';

export interface DeckDoctorRequestBody {
  deckName: string;
  format: string;
  totalCards: number;
  landsCount: number;
  creaturesCount: number;
  spellsCount: number;
  deckLines: string[];
  availablePoolNames: string[];
}

export interface DeckDoctorSuggestion {
  cardName: string;
  reason: string;
}

export interface DeckDoctorResponseBody {
  source: 'LLM' | 'LOCAL_FALLBACK';
  provider: 'deepseek' | 'gemini' | 'openai' | 'openrouter' | 'local';
  grade: 'S' | 'A' | 'B' | 'C';
  summary: string;
  cuts: DeckDoctorSuggestion[];
  additions: DeckDoctorSuggestion[];
}

function buildFallback(
  body: Partial<DeckDoctorRequestBody>
): DeckDoctorResponseBody {
  const total = body.totalCards ?? 0;
  const lands = body.landsCount ?? 0;
  const landRatio = total > 0 ? lands / total : 0;
  const pool = body.availablePoolNames ?? [];
  const pickPool = (name: string) =>
    pool.find((p) => p.toLowerCase() === name.toLowerCase()) ?? pool[0];

  const additions: DeckDoctorSuggestion[] = [];
  if (landRatio < 0.34) {
    additions.push({
      cardName: 'Sol Ring',
      reason: 'Acelera mana cedo e compensa base de terrenos baixa.',
    });
  }
  const bolt = pickPool('Lightning Bolt');
  if (bolt) {
    additions.push({
      cardName: bolt,
      reason: 'Remoção eficiente de custo 1 e alcance letal.',
    });
  }
  const swords = pickPool('Swords to Plowshares');
  if (swords && additions.length < 2) {
    additions.push({
      cardName: swords,
      reason: 'Exila qualquer criatura ameaçadora por apenas 1 mana.',
    });
  }

  return {
    source: 'LOCAL_FALLBACK',
    provider: 'local',
    grade: total >= 40 && landRatio >= 0.33 && landRatio <= 0.45 ? 'A' : 'B',
    summary:
      landRatio < 0.33
        ? `Seu deck está com poucos terrenos (${lands}/${total}). Recomenda-se ~38%–42% de terrenos para evitar travar a mana.`
        : `Estrutura sólida (${total} cartas, ${lands} terrenos). Pequenos ajustes de remoção e curva podem elevar ainda mais a consistência.`,
    cuts: [],
    additions: additions.slice(0, 3),
  };
}

function parseDoctorJson(
  raw: string,
  provider: 'deepseek' | 'gemini' | 'openai' | 'openrouter',
  fallback: DeckDoctorResponseBody,
  allowedPool: string[]
): DeckDoctorResponseBody {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const parsed = JSON.parse(cleaned) as Partial<DeckDoctorResponseBody>;
  const allowedGrades = new Set(['S', 'A', 'B', 'C']);
  const grade = (
    parsed.grade && allowedGrades.has(parsed.grade)
      ? parsed.grade
      : fallback.grade
  ) as DeckDoctorResponseBody['grade'];

  const matchPool = (name: string) =>
    allowedPool.find((p) => p.toLowerCase() === name.trim().toLowerCase());

  const additions = Array.isArray(parsed.additions)
    ? parsed.additions
        .map((a) => {
          const exact = a?.cardName ? matchPool(String(a.cardName)) : undefined;
          return exact
            ? { cardName: exact, reason: String(a.reason ?? '').slice(0, 120) }
            : null;
        })
        .filter((x): x is DeckDoctorSuggestion => Boolean(x))
        .slice(0, 3)
    : fallback.additions;

  const cuts = Array.isArray(parsed.cuts)
    ? parsed.cuts
        .filter((c) => c && typeof c.cardName === 'string' && c.cardName.trim())
        .map((c) => ({
          cardName: String(c.cardName).trim(),
          reason: String(c.reason ?? '').slice(0, 120),
        }))
        .slice(0, 3)
    : [];

  return {
    source: 'LLM',
    provider,
    grade,
    summary:
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim().slice(0, 240)
        : fallback.summary,
    cuts,
    additions: additions.length > 0 ? additions : fallback.additions,
  };
}

export async function POST(req: Request) {
  const rl = checkApiRateLimit(req, 'ai-deck-doctor', 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a moment.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }
  const read = await readJsonBody<Partial<DeckDoctorRequestBody>>(req, 40000);
  if (!read.ok) return read.response;
  const body = read.body;

  const fallback = buildFallback(body);
  const deepseekKey = process.env.DEEPSEEK_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const openrouterConfigured = isOpenRouterConfigured();

  if (!deepseekKey && !geminiKey && !openaiKey && !openrouterConfigured) {
    return NextResponse.json(fallback);
  }

  const pool = (body.availablePoolNames ?? []).slice(0, 90);
  const systemPrompt = [
    'Você é o Deck Doctor profissional de Magic: The Gathering no jogo ScanForge.',
    'Analise o deck do jogador e sugira até 3 adições (USANDO APENAS NOMES EXATOS DA LISTA DE CARTAS DISPONÍVEIS) e até 2 cortes opcionais.',
    'Responda APENAS JSON válido em português do Brasil no formato exato:',
    '{"grade":"S|A|B|C","summary":"análise objetiva em 1-2 frases","cuts":[{"cardName":"Nome exato de carta no deck","reason":"motivo curto"}],"additions":[{"cardName":"Nome exato da lista disponível","reason":"motivo curto"}]}',
  ].join('\n');

  const userPrompt = [
    `Deck: ${body.deckName ?? 'Deck Ativo'} | Formato: ${body.format ?? 'STANDARD'}`,
    `Total: ${body.totalCards ?? 0} cartas (${body.creaturesCount ?? 0} criat, ${body.spellsCount ?? 0} mág, ${body.landsCount ?? 0} terr)`,
    `LISTA ATUAL:\n${(body.deckLines ?? []).slice(0, 45).join('\n') || 'vazio'}`,
    `CARTAS OFICIAIS DISPONÍVEIS PARA ADICIONAR:\n${pool.join(', ')}`,
  ].join('\n');

  try {
    if (geminiKey) {
      const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
      const is25 = /gemini-2\.5/i.test(model);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.4,
              maxOutputTokens: 512,
              ...(is25 ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
            },
          }),
          signal: AbortSignal.timeout(9000),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const raw = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        return NextResponse.json(parseDoctorJson(raw, 'gemini', fallback, pool));
      }
    }

    if (openrouterConfigured && !openaiKey) {
      const raw = await requestOpenRouterJson({
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.4,
        maxTokens: 360,
        timeoutMs: 9000,
      });
      return NextResponse.json(
        parseDoctorJson(raw, 'openrouter', fallback, pool)
      );
    }

    if (deepseekKey) {
      const model = process.env.DEEPSEEK_MODEL?.trim() || 'deepseek-chat';
      const res = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${deepseekKey}`,
        },
        body: JSON.stringify({
          model,
          response_format: { type: 'json_object' },
          temperature: 0.4,
          max_tokens: 360,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(9000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = data.choices?.[0]?.message?.content ?? '';
        return NextResponse.json(parseDoctorJson(raw, 'deepseek', fallback, pool));
      }
    }

    return NextResponse.json(fallback);
  } catch (error) {
    if (error instanceof OpenRouterError) {
      console.error('[ai-deck-doctor] OpenRouter request failed', {
        code: error.code,
        status: error.status,
        retryAfter: error.retryAfter,
      });
    }
    return NextResponse.json(fallback);
  }
}
