import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

function loadEnvFile(filePath) {
  try {
    if (!fs.existsSync(filePath)) return;
    const content = fs.readFileSync(filePath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let value = line.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (key && process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  } catch (err) {
    console.error('[env] falha ao ler .env.local:', err.message);
  }
}

loadEnvFile(path.resolve(process.cwd(), '.env.local'));

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_ALLOWED_USER_ID = process.env.TELEGRAM_ALLOWED_USER_ID;
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_BASE_URL = (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/+$/, '');
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat';
const SITE_URL = (process.env.SITE_URL || 'https://143-95-215-217.sslip.io').replace(/\/+$/, '');

const missing = [];
if (!TELEGRAM_BOT_TOKEN) missing.push('TELEGRAM_BOT_TOKEN');
if (!TELEGRAM_ALLOWED_USER_ID) missing.push('TELEGRAM_ALLOWED_USER_ID');
if (!DEEPSEEK_API_KEY) missing.push('DEEPSEEK_API_KEY');
if (missing.length > 0) {
  console.error(`[config] variáveis obrigatórias ausentes: ${missing.join(', ')}`);
  process.exit(1);
}

const TELEGRAM_API = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}`;
const MAX_MESSAGE_LENGTH = 3900;
const POLL_TIMEOUT = 30;
const ERROR_BACKOFF_MS = 3000;

const SYSTEM_PROMPT = [
  "Você é o assistente técnico mobile do projeto ScanForge: Planeswalker's Perim.",
  'Stack: Next.js App Router, TypeScript, Tailwind CSS e um motor de regras de Magic: The Gathering (regras 2026).',
  'Responda sempre em português, de forma clara, objetiva e concisa, adequada para leitura em celular.',
  'Quando relevante, sugira comandos, trechos de código ou passos de depuração práticos.',
  'Se não tiver certeza de algo sobre o projeto, diga isso explicitamente em vez de inventar.',
].join(' ');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function telegramCall(method, payload) {
  const res = await fetch(`${TELEGRAM_API}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok || !data || data.ok === false) {
    const desc = data && data.description ? data.description : `HTTP ${res.status}`;
    throw new Error(`Telegram ${method} falhou: ${desc}`);
  }
  return data.result;
}

function splitMessage(text, maxLen = MAX_MESSAGE_LENGTH) {
  const chunks = [];
  let remaining = String(text ?? '');
  if (remaining.length === 0) return [''];
  while (remaining.length > maxLen) {
    let cut = remaining.lastIndexOf('\n', maxLen);
    if (cut < Math.floor(maxLen * 0.5)) {
      cut = remaining.lastIndexOf(' ', maxLen);
    }
    if (cut < Math.floor(maxLen * 0.5)) {
      cut = maxLen;
    }
    chunks.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut).replace(/^\n+/, '');
  }
  if (remaining.length > 0) chunks.push(remaining);
  return chunks;
}

async function sendMessage(chatId, text) {
  const chunks = splitMessage(text);
  for (const chunk of chunks) {
    await telegramCall('sendMessage', {
      chat_id: chatId,
      text: chunk,
      disable_web_page_preview: true,
    });
  }
}

async function sendChatAction(chatId, action = 'typing') {
  try {
    await telegramCall('sendChatAction', { chat_id: chatId, action });
  } catch (err) {
    console.error('[telegram] sendChatAction falhou:', err.message);
  }
}

function formatUptime(seconds) {
  const s = Math.floor(seconds);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const parts = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  parts.push(`${sec}s`);
  return parts.join(' ');
}

async function handleStart(chatId) {
  const text = [
    'ScanForge: Planeswalker\'s Perim — bot de operações',
    '',
    'Comandos disponíveis:',
    '/start ou /help — mostra esta ajuda',
    '/status — verifica o site, últimos commits, memória e uptime',
    '/logs — últimas 30 linhas dos logs do PM2',
    '/tarefa <descrição> — adiciona uma tarefa à fila segura (TELEGRAM_TASKS.md)',
    '/tarefas — lista todas as tarefas pendentes na fila',
    '/limpar — limpa a fila de tarefas',
    '/aplicar <arquivo> <ordem> — edita arquivo em src/ com DeepSeek, testa typecheck+build e faz rollback automático se der erro',
    '',
    'Qualquer outra mensagem de texto é enviada ao assistente DeepSeek.',
  ].join('\n');
  await sendMessage(chatId, text);
}

async function handleStatus(chatId) {
  const lines = [];

  try {
    const res = await fetch(`${SITE_URL}/duel`, { method: 'GET' });
    lines.push(`Site: ${SITE_URL}/duel -> HTTP ${res.status}`);
  } catch (err) {
    lines.push(`Site: ${SITE_URL}/duel -> ERRO (${err.message})`);
  }

  try {
    const { stdout } = await execFileAsync('git', ['log', '-3', '--oneline'], {
      cwd: process.cwd(),
      timeout: 10000,
    });
    const commits = stdout.trim() || '(sem commits)';
    lines.push('', 'Últimos commits:', commits);
  } catch (err) {
    lines.push('', `Últimos commits: ERRO (${err.message})`);
  }

  const mem = process.memoryUsage();
  const freeMb = (mem.heapTotal - mem.heapUsed) / (1024 * 1024);
  const usedMb = mem.heapUsed / (1024 * 1024);
  const rssMb = mem.rss / (1024 * 1024);
  lines.push(
    '',
    `Memória Node: heap usado ${usedMb.toFixed(1)} MB / livre ${freeMb.toFixed(1)} MB / RSS ${rssMb.toFixed(1)} MB`,
    `Uptime do processo: ${formatUptime(process.uptime())}`,
  );

  await sendMessage(chatId, lines.join('\n'));
}

async function handleLogs(chatId) {
  try {
    const { stdout, stderr } = await execFileAsync(
      'pm2',
      ['logs', 'scanforge-perim', '--nostream', '--lines', '30'],
      { cwd: process.cwd(), timeout: 15000, maxBuffer: 1024 * 1024 },
    );
    const output = `${stdout || ''}${stderr || ''}`.trim();
    await sendMessage(chatId, output ? output.slice(-MAX_MESSAGE_LENGTH) : '(sem logs)');
  } catch (err) {
    await sendMessage(chatId, `Falha ao obter logs do PM2: ${err.message}`);
  }
}

async function askDeepSeek(userText) {
  const res = await fetch(`${DEEPSEEK_BASE_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userText },
      ],
      stream: false,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`DeepSeek HTTP ${res.status}: ${body.slice(0, 300)}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error('DeepSeek retornou resposta vazia');
  return content.trim();
}

const TASKS_FILE = path.resolve(process.cwd(), 'TELEGRAM_TASKS.md');

function readTasksList() {
  try {
    if (!fs.existsSync(TASKS_FILE)) return [];
    return fs
      .readFileSync(TASKS_FILE, 'utf8')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.startsWith('- [ ] ') || l.startsWith('- [x] '));
  } catch {
    return [];
  }
}

async function handleAddTask(chatId, desc) {
  if (!desc) {
    await sendMessage(
      chatId,
      'Uso: /tarefa <descrição>\nExemplo: /tarefa Refazer tela inicial com logo nova e artes de Magic'
    );
    return;
  }
  const existing = readTasksList();
  const nextNum = existing.length + 1;
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const line = `- [ ] #${nextNum} (${stamp} UTC) — ${desc}\n`;
  if (!fs.existsSync(TASKS_FILE)) {
    fs.writeFileSync(
      TASKS_FILE,
      '# Fila de Tarefas do Telegram — ScanForge: Planeswalker\'s Perim\n\n',
      'utf8'
    );
  }
  fs.appendFileSync(TASKS_FILE, line, 'utf8');
  await sendMessage(
    chatId,
    `✅ Tarefa #${nextNum} adicionada à fila segura!\n\n"${desc}"\n\nQuando abrir o Antigravity no PC, é só pedir: "executa a fila do Telegram".`
  );
}

async function handleListTasks(chatId) {
  const tasks = readTasksList();
  if (tasks.length === 0) {
    await sendMessage(chatId, 'Fila vazia! Envie /tarefa <descrição> para adicionar uma ordem.');
    return;
  }
  await sendMessage(
    chatId,
    `📋 Fila de Tarefas (${tasks.length}):\n\n${tasks.join('\n')}`
  );
}

let isApplying = false;

function stripCodeFences(raw) {
  let out = String(raw || '').trim();
  const match = out.match(/^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/);
  if (match) out = match[1];
  return out;
}

async function askDeepSeekCodeEdit(relPath, currentContent, instruction) {
  const res = await fetch(`${DEEPSEEK_BASE_URL.replace(/\/$/, '')}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      messages: [
        {
          role: 'system',
          content:
            'Você é um engenheiro TypeScript/Next.js sênior editando um arquivo real em produção. ' +
            'Retorne EXCLUSIVAMENTE o conteúdo COMPLETO atualizado do arquivo, sem markdown, sem crases, sem explicações antes ou depois. ' +
            'Preserve imports, tipos e compatibilidade com o projeto ScanForge: Planeswalker\'s Perim.',
        },
        {
          role: 'user',
          content: `ARQUIVO: ${relPath}\n\nINSTRUÇÃO:\n${instruction}\n\nCONTEÚDO ATUAL:\n${currentContent}`,
        },
      ],
      stream: false,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`DeepSeek HTTP ${res.status}: ${body.slice(0, 260)}`);
  }
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error('DeepSeek retornou resposta vazia.');
  return stripCodeFences(content);
}

const PAGE_ALIASES = {
  inicio: 'src/app/page.tsx',
  inicial: 'src/app/page.tsx',
  home: 'src/app/page.tsx',
  mapa: 'src/components/overworld/AtlasOfPerim.tsx',
  atlas: 'src/components/overworld/AtlasOfPerim.tsx',
  play: 'src/components/overworld/AtlasOfPerim.tsx',
  mercado: 'src/app/shop/page.tsx',
  loja: 'src/app/shop/page.tsx',
  shop: 'src/app/shop/page.tsx',
  booster: 'src/components/shop/BoosterOpeningTheater.tsx',
  torre: 'src/app/tower/page.tsx',
  tower: 'src/app/tower/page.tsx',
  carta: 'src/components/duel/ArenaPermanentTile.tsx',
  tile: 'src/components/duel/ArenaPermanentTile.tsx',
  pilha: 'src/components/duel/CombatStageFx.tsx',
  duelo: 'src/components/duel/CombatStageFx.tsx',
  css: 'src/app/globals.css',
  estilo: 'src/app/globals.css',
  animacoes: 'src/app/globals.css',
  decks: 'src/app/deckbuilder/page.tsx',
  deckbuilder: 'src/app/deckbuilder/page.tsx',
  draft: 'src/app/draft/page.tsx',
};

function resolveTargetAlias(token) {
  const clean = token.trim().replace(/\\/g, '/');
  if (clean.startsWith('src/')) return clean;
  const key = clean
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return PAGE_ALIASES[key] ?? null;
}

async function handleApplyEdit(chatId, argsText) {
  if (isApplying) {
    await sendMessage(chatId, '⏳ Já existe um /aplicar em andamento. Aguarde concluir!');
    return;
  }
  const spaceIdx = argsText.indexOf(' ');
  if (spaceIdx < 0) {
    await sendMessage(
      chatId,
      'Uso: /aplicar <página> <ordem>\n\nAtalhos fáceis (não precisa saber o caminho!):\ninicio, mapa, mercado, booster, torre, carta, pilha, decks, draft, css\n\nExemplo:\n/aplicar inicio Deixe o título dourado e adicione subtítulo épico'
    );
    return;
  }
  const rawTarget = argsText.slice(0, spaceIdx).trim();
  const relPath = resolveTargetAlias(rawTarget);
  const instruction = argsText.slice(spaceIdx + 1).trim();
  if (!relPath || !relPath.startsWith('src/') || relPath.includes('..') || !instruction) {
    await sendMessage(
      chatId,
      `🚫 Página "${rawTarget}" não reconhecida.\n\nUse um atalho fácil:\ninicio, mapa, mercado, booster, torre, carta, pilha, decks, draft, css\n\nOu um caminho dentro de src/.`
    );
    return;
  }

  const rootDir = process.cwd();
  const absPath = path.resolve(rootDir, relPath);
  if (!absPath.startsWith(path.resolve(rootDir, 'src') + path.sep)) {
    await sendMessage(chatId, '🚫 Caminho fora de src/ bloqueado.');
    return;
  }
  if (!fs.existsSync(absPath)) {
    await sendMessage(chatId, `🚫 Arquivo não encontrado: ${relPath}`);
    return;
  }

  isApplying = true;
  const originalContent = fs.readFileSync(absPath, 'utf8');
  try {
    await sendMessage(
      chatId,
      `🛠️ Iniciando /aplicar em ${relPath}...\n1/3 Gerando código com DeepSeek...`
    );
    await sendChatAction(chatId, 'typing');
    const updatedContent = await askDeepSeekCodeEdit(relPath, originalContent, instruction);
    if (!updatedContent || updatedContent.length < 20) {
      throw new Error('Código retornado vazio ou curto demais.');
    }

    fs.writeFileSync(absPath, updatedContent, 'utf8');

    await sendMessage(chatId, '2/3 Validando TypeScript (`npm run typecheck`)...');
    await execFileAsync('npm', ['run', 'typecheck'], {
      cwd: rootDir,
      timeout: 120000,
    });

    await sendMessage(chatId, '3/3 Gerando build de produção (`npm run build`)...');
    await execFileAsync('npm', ['run', 'build'], {
      cwd: rootDir,
      timeout: 240000,
      env: { ...process.env, NODE_OPTIONS: '--max-old-space-size=1536' },
    });

    await execFileAsync('pm2', ['restart', 'scanforge-perim'], {
      cwd: rootDir,
      timeout: 30000,
    });
    await execFileAsync('git', ['add', relPath], { cwd: rootDir, timeout: 15000 }).catch(() => {});
    await execFileAsync(
      'git',
      ['commit', '-m', `feat(telegram): apply edit to ${relPath}`],
      { cwd: rootDir, timeout: 15000 }
    ).catch(() => {});

    await sendMessage(
      chatId,
      `✅ No ar!\nArquivo atualizado: ${relPath}\nTypecheck + Build OK e site reiniciado.\n${SITE_URL}`
    );
  } catch (err) {
    // Automatic rollback — live site stays completely untouched!
    fs.writeFileSync(absPath, originalContent, 'utf8');
    const detail = String(err?.stderr || err?.stdout || err?.message || err).slice(0, 900);
    await sendMessage(
      chatId,
      `❌ Falhou — rollback automático aplicado em ${relPath} (site intacto!):\n\n${detail}`
    );
  } finally {
    isApplying = false;
  }
}

async function handleClearTasks(chatId) {
  fs.writeFileSync(
    TASKS_FILE,
    '# Fila de Tarefas do Telegram — ScanForge: Planeswalker\'s Perim\n\n',
    'utf8'
  );
  await sendMessage(chatId, '🧹 Fila de tarefas limpa!');
}

async function handleMessage(msg) {
  const chatId = msg.chat.id;
  const text = (msg.text || '').trim();
  if (!text) return;

  const command = text.split(/\s+/)[0].toLowerCase().split('@')[0];

  if (command === '/start' || command === '/help') {
    await handleStart(chatId);
    return;
  }
  if (command === '/status') {
    await handleStatus(chatId);
    return;
  }
  if (command === '/logs') {
    await handleLogs(chatId);
    return;
  }
  if (command === '/tarefa') {
    const desc = text.slice(text.indexOf(' ') >= 0 ? text.indexOf(' ') + 1 : text.length).trim();
    await handleAddTask(chatId, desc);
    return;
  }
  if (command === '/tarefas') {
    await handleListTasks(chatId);
    return;
  }
  if (command === '/limpar') {
    await handleClearTasks(chatId);
    return;
  }
  if (command === '/aplicar') {
    const args = text.slice(text.indexOf(' ') >= 0 ? text.indexOf(' ') + 1 : text.length).trim();
    await handleApplyEdit(chatId, args);
    return;
  }

  await sendChatAction(chatId, 'typing');
  try {
    const reply = await askDeepSeek(text);
    await sendMessage(chatId, reply);
  } catch (err) {
    console.error('[deepseek] erro:', err.message);
    await sendMessage(chatId, `Erro ao consultar o DeepSeek: ${err.message}`);
  }
}

let offset = 0;
let stopping = false;

async function pollLoop() {
  console.log('[bot] iniciado, aguardando mensagens...');
  while (!stopping) {
    try {
      const updates = await telegramCall('getUpdates', {
        offset,
        timeout: POLL_TIMEOUT,
        allowed_updates: ['message'],
      });

      if (Array.isArray(updates)) {
        for (const update of updates) {
          if (typeof update.update_id === 'number') {
            offset = update.update_id + 1;
          }
          const msg = update.message;
          if (!msg || !msg.from) continue;
          if (String(msg.from.id) !== String(TELEGRAM_ALLOWED_USER_ID)) {
            continue;
          }
          try {
            await handleMessage(msg);
          } catch (err) {
            console.error('[handler] erro:', err.message);
          }
        }
      }
    } catch (err) {
      console.error('[poll] erro:', err.message);
      await sleep(ERROR_BACKOFF_MS);
    }
  }
}

process.on('SIGINT', () => {
  stopping = true;
  console.log('[bot] encerrando (SIGINT)...');
  process.exit(0);
});
process.on('SIGTERM', () => {
  stopping = true;
  console.log('[bot] encerrando (SIGTERM)...');
  process.exit(0);
});
process.on('unhandledRejection', (reason) => {
  console.error('[unhandledRejection]', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[uncaughtException]', err);
});

pollLoop();
