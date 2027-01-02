import { NextResponse } from 'next/server';
import { checkApiRateLimit } from '@/engine/rateLimit';
import { readJsonBody } from '@/engine/requestGuard';
import {
  getOpenRouterModel,
  isOpenRouterConfigured,
  OpenRouterError,
  requestOpenRouterJson,
} from '@/lib/openrouter';

export interface AiMoveRequestBody {
  turn: number;
  phase: string;
  difficulty: number;
  mode?: 'DUEL' | 'RANKED' | 'STORY';
  storyTitle?: string;
  storyLore?: string;
  bossName: string;
  bossLife: number;
  playerLife: number;
  availableMana?: number;
  bossHand?: string[];
  bossBoard: string[];
  playerBoard: string[];
  stackTop?: string;
  learnedMemory?: string;
}

export type AiProviderName =
  | 'deepseek'
  | 'gemini'
  | 'openai'
  | 'openrouter'
  | 'local';
export type AiActionHint =
  | 'AGGRESSIVE'
  | 'DEFENSIVE'
  | 'TEMPO'
  | 'HOLD_INTERACTION'
  | 'PASS';
export type AiAttackPlan = 'ALL_IN' | 'SAFE_ONLY' | 'HOLD_BLOCKERS';

export interface AiMoveResponseBody {
  source: 'LLM' | 'LOCAL_FALLBACK';
  provider: AiProviderName;
  commentary: string;
  actionHint: AiActionHint;
  preferredCardName?: string;
  attackPlan: AiAttackPlan;
}

const FALLBACK_LINES = [
  'Interessante… mas minha resposta já está pronta na Pilha.',
  'Cada terreno seu que vira é um passo mais perto da sua derrota.',
  'A curva está a meu favor. Pense bem antes de declarar bloqueadores.',
  'Sinal crítico detectado na sua mesa. Preparando contra-ataque.',
  'Boa jogada, mas ainda controlo o ritmo do combate.',
];

function getActiveProvider(): {
  configured: boolean;
  provider: AiProviderName;
  model: string;
} {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    return {
      configured: true,
      provider: 'gemini',
      model: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
    };
  }
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    return {
      configured: true,
      provider: 'openai',
      model: process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
    };
  }
  if (isOpenRouterConfigured()) {
    return {
      configured: true,
      provider: 'openrouter',
      model: getOpenRouterModel(),
    };
  }
  const deepseekKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (deepseekKey) {
    return {
      configured: true,
      provider: 'deepseek',
      model: process.env.DEEPSEEK_MODEL?.trim() || 'deepseek-chat',
    };
  }
  return {
    configured: false,
    provider: 'local',
    model: 'tactical-fallback-v1',
  };
}

function getDifficultyDirective(difficulty: number): string {
  if (difficulty <= 1) {
    return 'NÍVEL 1★ (Novato): Jogue de forma simples e direta, cometendo escolhas previsíveis. Evite combos complexos e prefira SAFE_ONLY.';
  }
  if (difficulty === 2) {
    return 'NÍVEL 2★ (Aprendiz): Respeite a curva de mana e jogue criaturas cedo, mas faça ataques moderados sem calcular trocas profundas.';
  }
  if (difficulty === 3) {
    return 'NÍVEL 3★ (Tático): Jogue corretamente conforme as regras de Magic — priorize remoção em ameaças maiores, proteja sua vida se estiver baixa e ataque apenas em trocas favoráveis (SAFE_ONLY) ou letais.';
  }
  if (difficulty === 4) {
    return 'NÍVEL 4★ (Veterano): Otimize sequência de turnos, mantenha bloqueadores quando em desvantagem de mesa, pressione com evasão (Voar/Atropelar) e use memória de partidas anteriores contra este jogador.';
  }
  if (difficulty === 5) {
    return 'NÍVEL 5★ (Mestre): Jogue como competidor de torneio MTG — avalie letal, preserve mágicas instantâneas/anulações (HOLD_INTERACTION) quando necessário, elimine a maior ameaça e adapte-se ao estilo do jogador.';
  }
  return 'NÍVEL 6★ Ω (Grão-Mestre Ômega): Precisão máxima de Magic: The Gathering. Calcule corrida de vida, explore fraquezas aprendidas na memória, maximize valor de cada carta e pressione impiedosamente.';
}

function getFallback(body: Partial<AiMoveRequestBody>): AiMoveResponseBody {
  const aiLife = body.bossLife ?? 20;
  const playerLife = body.playerLife ?? 20;
  const diff = body.difficulty ?? 2;
  const actionHint: AiActionHint =
    aiLife <= 10
      ? 'DEFENSIVE'
      : playerLife <= 10
        ? 'AGGRESSIVE'
        : 'TEMPO';
  const attackPlan: AiAttackPlan =
    aiLife <= 8
      ? 'HOLD_BLOCKERS'
      : playerLife <= 10 || diff <= 2
        ? 'ALL_IN'
        : 'SAFE_ONLY';
  const idx = (body.turn ?? 1) % FALLBACK_LINES.length;
  return {
    source: 'LOCAL_FALLBACK',
    provider: 'local',
    commentary: FALLBACK_LINES[idx],
    actionHint,
    attackPlan,
  };
}

function parseAiJson(
  rawText: string,
  provider: Exclude<AiProviderName, 'local'>,
  fallback: AiMoveResponseBody,
  allowedHandNames: string[]
): AiMoveResponseBody {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned) as {
    commentary?: string;
    actionHint?: string;
    preferredCardName?: string | null;
    attackPlan?: string;
  };

  const allowedHints = new Set<AiActionHint>([
    'AGGRESSIVE',
    'DEFENSIVE',
    'TEMPO',
    'HOLD_INTERACTION',
    'PASS',
  ]);
  const allowedPlans = new Set<AiAttackPlan>([
    'ALL_IN',
    'SAFE_ONLY',
    'HOLD_BLOCKERS',
  ]);

  const actionHint: AiActionHint =
    parsed.actionHint && allowedHints.has(parsed.actionHint as AiActionHint)
      ? (parsed.actionHint as AiActionHint)
      : fallback.actionHint;

  const attackPlan: AiAttackPlan =
    parsed.attackPlan && allowedPlans.has(parsed.attackPlan as AiAttackPlan)
      ? (parsed.attackPlan as AiAttackPlan)
      : fallback.attackPlan;

  let preferredCardName: string | undefined;
  if (
    typeof parsed.preferredCardName === 'string' &&
    parsed.preferredCardName.trim()
  ) {
    const candidate = parsed.preferredCardName.trim().toLowerCase();
    const matched = allowedHandNames.find((n) => n.toLowerCase() === candidate);
    if (matched) preferredCardName = matched;
  }

  return {
    source: 'LLM',
    provider,
    commentary:
      typeof parsed.commentary === 'string' && parsed.commentary.trim()
        ? parsed.commentary.trim().slice(0, 120)
        : fallback.commentary,
    actionHint,
    preferredCardName,
    attackPlan,
  };
}

export async function GET() {
  return NextResponse.json(getActiveProvider());
}

export async function POST(req: Request) {
  const rl = checkApiRateLimit(req, 'ai-move', 35, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a moment.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }
  const read = await readJsonBody<Partial<AiMoveRequestBody>>(req, 30000);
  if (!read.ok) return read.response;
  const body = read.body;

  const fallback = getFallback(body);
  const status = getActiveProvider();
  if (!status.configured) {
    return NextResponse.json(fallback);
  }

  const difficulty = Math.max(1, Math.min(6, body.difficulty ?? 2));
  const handNames = (body.bossHand ?? []).slice(0, 10);
  const modeLabel =
    body.mode === 'STORY'
      ? `MODO HISTÓRIA (${body.storyTitle ?? 'Campanha'})`
      : body.mode === 'RANKED'
        ? 'MODO RANKED COMPETITIVO'
        : 'DUELO LIVRE';

  const systemPrompt = [
    `Você é ${body.bossName ?? 'Planeswalker Rival'}, um jogador de Magic: The Gathering em ScanForge (${modeLabel}).`,
    body.storyLore ? `CONTEXTO DA HISTÓRIA ATUAL: ${body.storyLore.slice(0, 260)}` : '',
    getDifficultyDirective(difficulty),
    `REGRAS FUNDAMENTAIS DE MAGIC QUE VOCÊ DEVE RESPEITAR:`,
    `1. Nunca desperdice Counterspell com a pilha vazia; segure mana se quiser anular mágicas (HOLD_INTERACTION).`,
    `2. Não faça ataques suicidas contra bloqueadores maiores a menos que tenha letal, Voar/evasão, Iniciativa ou Toque Mortífero (use SAFE_ONLY ou HOLD_BLOCKERS quando estiver atrás).`,
    `3. Priorize conjurar cartas jogáveis da sua mão que maximizem o uso da sua mana disponível.`,
    `4. Se estiver com pouca vida (<=10) e o oponente tiver criaturas, priorize DEFENSIVE + HOLD_BLOCKERS ou remoção.`,
    `Responda APENAS JSON válido no formato exato:`,
    `{"commentary":"fala curta no personagem em português (máx 90 chars)","actionHint":"AGGRESSIVE|DEFENSIVE|TEMPO|HOLD_INTERACTION|PASS","preferredCardName":"nome exato de uma carta da sua mão para priorizar ou null","attackPlan":"ALL_IN|SAFE_ONLY|HOLD_BLOCKERS"}`,
  ].join('\n');

  const userPrompt = [
    `Turno: ${body.turn ?? 1} | Fase: ${body.phase ?? 'MAIN_1'} | Mana estimada: ${body.availableMana ?? 0}`,
    `Sua Vida: ${body.bossLife ?? 20} | Vida do Jogador: ${body.playerLife ?? 20}`,
    `Cartas na sua Mão: ${handNames.join(', ') || 'nenhuma'}`,
    `Seu Campo: ${(body.bossBoard ?? []).slice(0, 10).join(', ') || 'vazio'}`,
    `Campo do Jogador: ${(body.playerBoard ?? []).slice(0, 10).join(', ') || 'vazio'}`,
    body.stackTop ? `Topo da Pilha: ${body.stackTop}` : 'Pilha vazia',
    body.learnedMemory
      ? `MEMÓRIA APRENDIDA DE PARTIDAS ANTERIORES:\n${body.learnedMemory}`
      : 'Sem histórico prévio contra este jogador.',
  ].join('\n');

  try {
    if (status.provider === 'deepseek') {
      const apiKey = process.env.DEEPSEEK_API_KEY!.trim();
      const res = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: status.model,
          response_format: { type: 'json_object' },
          temperature: difficulty >= 5 ? 0.35 : 0.65,
          max_tokens: 160,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(5500),
      });

      if (!res.ok) return NextResponse.json(fallback);

      const data = (await res.json()) as {
        choices?: Array<{
          message?: { content?: string };
        }>;
      };
      const rawText = data.choices?.[0]?.message?.content ?? '';
      return NextResponse.json(
        parseAiJson(rawText, 'deepseek', fallback, handNames)
      );
    }

    if (status.provider === 'gemini') {
      const apiKey = process.env.GEMINI_API_KEY!.trim();
      const is25 = /gemini-2\.5/i.test(status.model);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(status.model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: difficulty >= 5 ? 0.35 : 0.65,
              maxOutputTokens: 240,
              ...(is25 ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
            },
          }),
          signal: AbortSignal.timeout(6500),
        }
      );

      if (!res.ok) return NextResponse.json(fallback);

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      return NextResponse.json(
        parseAiJson(rawText, 'gemini', fallback, handNames)
      );
    }

    if (status.provider === 'openai') {
      const apiKey = process.env.OPENAI_API_KEY!.trim();
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: status.model,
          response_format: { type: 'json_object' },
          temperature: difficulty >= 5 ? 0.35 : 0.65,
          max_tokens: 160,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(5500),
      });

      if (!res.ok) return NextResponse.json(fallback);

      const data = (await res.json()) as {
        choices?: Array<{
          message?: { content?: string };
        }>;
      };
      const rawText = data.choices?.[0]?.message?.content ?? '';
      return NextResponse.json(
        parseAiJson(rawText, 'openai', fallback, handNames)
      );
    }

    if (status.provider === 'openrouter') {
      const rawText = await requestOpenRouterJson({
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: difficulty >= 5 ? 0.35 : 0.65,
        maxTokens: 160,
        timeoutMs: 5500,
      });
      return NextResponse.json(
        parseAiJson(rawText, 'openrouter', fallback, handNames)
      );
    }

    return NextResponse.json(fallback);
  } catch (error) {
    if (error instanceof OpenRouterError) {
      console.error('[ai-move] OpenRouter request failed', {
        code: error.code,
        status: error.status,
        retryAfter: error.retryAfter,
      });
    }
    return NextResponse.json(fallback);
  }
}
