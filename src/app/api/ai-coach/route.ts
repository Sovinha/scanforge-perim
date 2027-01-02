import { NextResponse } from 'next/server';
import { checkApiRateLimit } from '@/engine/rateLimit';
import { readJsonBody } from '@/engine/requestGuard';
import {
  isOpenRouterConfigured,
  OpenRouterError,
  requestOpenRouterJson,
} from '@/lib/openrouter';

export interface AiCoachRequestBody {
  won: boolean;
  opponentName: string;
  difficulty: number;
  format: string;
  turns: number;
  playerFinalLife: number;
  damageDealt: number;
  damageTaken: number;
  playerDeckName: string;
  logLines: string[];
}

export interface AiCoachResponseBody {
  source: 'LLM' | 'LOCAL_FALLBACK';
  provider: 'deepseek' | 'gemini' | 'openai' | 'openrouter' | 'local';
  summary: string;
  strengths: string[];
  mistakes: string[];
  deckTips: string[];
}

function buildLocalFallback(body: Partial<AiCoachRequestBody>): AiCoachResponseBody {
  const won = Boolean(body.won);
  const turns = body.turns ?? 5;
  return {
    source: 'LOCAL_FALLBACK',
    provider: 'local',
    summary: won
      ? `Boa vitória em ${turns} turnos contra ${body.opponentName ?? 'o oponente'}! Seu ritmo de jogo foi consistente.`
      : `Derrota em ${turns} turnos contra ${body.opponentName ?? 'o oponente'}. Foque em controlar o início de jogo e proteger seus pontos de vida.`,
    strengths: [
      won
        ? 'Conseguiu fechar o jogo antes de perder o controle da mesa.'
        : 'Chegou ao turno ' + turns + ', acumulando boa experiência contra este arquétipo.',
      'Uso disciplinado das fases principais e combate.',
    ],
    mistakes: [
      turns <= 5 && !won
        ? 'Sofreu pressão cedo demais — segure bloqueadores de custo 1–2 nos turnos iniciais.'
        : 'Avalie guardar mana aberta para instantâneas e respostas na Pilha antes de passar o turno.',
    ],
    deckTips: [
      'Mantenha uma curva equilibrada com criaturas de custo 2 e 3 + remoções baratas (Lightning Bolt, Fatal Push, Swords to Plowshares).',
      'Confira se a proporção de terrenos está entre 38% e 42% do deck.',
    ],
  };
}

function parseCoachJson(
  raw: string,
  provider: 'deepseek' | 'gemini' | 'openai' | 'openrouter',
  fallback: AiCoachResponseBody
): AiCoachResponseBody {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const parsed = JSON.parse(cleaned) as Partial<AiCoachResponseBody>;
  return {
    source: 'LLM',
    provider,
    summary:
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim().slice(0, 260)
        : fallback.summary,
    strengths: Array.isArray(parsed.strengths) && parsed.strengths.length > 0
      ? parsed.strengths.slice(0, 3).map((s) => String(s).slice(0, 160))
      : fallback.strengths,
    mistakes: Array.isArray(parsed.mistakes) && parsed.mistakes.length > 0
      ? parsed.mistakes.slice(0, 3).map((s) => String(s).slice(0, 160))
      : fallback.mistakes,
    deckTips: Array.isArray(parsed.deckTips) && parsed.deckTips.length > 0
      ? parsed.deckTips.slice(0, 3).map((s) => String(s).slice(0, 160))
      : fallback.deckTips,
  };
}

export async function POST(req: Request) {
  const rl = checkApiRateLimit(req, 'ai-coach', 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a moment.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }
  const read = await readJsonBody<Partial<AiCoachRequestBody>>(req, 40000);
  if (!read.ok) return read.response;
  const body = read.body;

  const fallback = buildLocalFallback(body);
  const deepseekKey = process.env.DEEPSEEK_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const openrouterConfigured = isOpenRouterConfigured();

  if (!deepseekKey && !geminiKey && !openaiKey && !openrouterConfigured) {
    return NextResponse.json(fallback);
  }

  const recentLog = (body.logLines ?? []).slice(-28).join('\n');
  const systemPrompt = [
    'Você é um Coach profissional de Magic: The Gathering analisando uma partida real no jogo ScanForge.',
    'Seja objetivo, construtivo e específico em português do Brasil.',
    'Responda APENAS JSON válido no formato exato:',
    '{"summary":"resumo tático em 1-2 frases","strengths":["ponto forte 1","ponto forte 2"],"mistakes":["erro ou oportunidade de melhoria 1","erro 2"],"deckTips":["sugestão prática de carta/curva 1","sugestão 2"]}',
  ].join('\n');

  const userPrompt = [
    `Resultado: ${body.won ? 'VITÓRIA' : 'DERROTA'} em ${body.turns ?? 1} turnos`,
    `Oponente: ${body.opponentName ?? 'NPC'} (${body.difficulty ?? 2}★) · Formato: ${body.format ?? '1V1'}`,
    `Deck do Jogador: ${body.playerDeckName ?? 'Deck Ativo'} · Vida Final: ${body.playerFinalLife ?? 0}`,
    `Dano Causado: ${body.damageDealt ?? 0} · Dano Recebido: ${body.damageTaken ?? 0}`,
    `ÚLTIMOS LANCES DA PARTIDA:\n${recentLog || 'Sem log detalhado.'}`,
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
              temperature: 0.45,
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
        return NextResponse.json(parseCoachJson(raw, 'gemini', fallback));
      }
    }

    if (openaiKey) {
      const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
      const res = await fetch('https://api.openai.com/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model,
          response_format: { type: 'json_object' },
          temperature: 0.45,
          max_tokens: 380,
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
        return NextResponse.json(parseCoachJson(raw, 'openai', fallback));
      }
    }

    if (openrouterConfigured) {
      const raw = await requestOpenRouterJson({
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.45,
        maxTokens: 380,
        timeoutMs: 9000,
      });
      return NextResponse.json(parseCoachJson(raw, 'openrouter', fallback));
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
          temperature: 0.45,
          max_tokens: 380,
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
        return NextResponse.json(parseCoachJson(raw, 'deepseek', fallback));
      }
    }

    return NextResponse.json(fallback);
  } catch (error) {
    if (error instanceof OpenRouterError) {
      console.error('[ai-coach] OpenRouter request failed', {
        code: error.code,
        status: error.status,
        retryAfter: error.retryAfter,
      });
    }
    return NextResponse.json(fallback);
  }
}
