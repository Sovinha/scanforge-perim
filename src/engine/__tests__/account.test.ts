// Conta e progresso: as rotas de verdade, gravando numa pasta temporária.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scanforge-conta-'));
process.env.SCANFORGE_DATA_DIR = dir;
process.env.SESSION_SECRET ??= 'segredo-so-do-teste-com-mais-de-32-letras';

async function main() {
  const auth = await import('@/app/api/auth/route');
  const cloud = await import('@/app/api/cloud-save/route');
  const { applySyncData, decideSync, hasProgress, hashSyncData, packSyncData, readSyncData, summarizeSyncData, unpackSyncData } = await import('../cloudSync');

  let ip = 0;
  /** A browser: keeps its own cookie and its own address. */
  const device = () => {
    let cookie = '';
    ip += 1;
    const headers = { 'Content-Type': 'application/json', 'x-real-ip': `10.0.0.${ip}`, 'x-forwarded-for': `10.0.0.${ip}` };
    const go = async (route: { GET: (r: Request) => Promise<Response>; POST: (r: Request) => Promise<Response> }, body?: unknown) => {
      const init = { headers: { ...headers, cookie } };
      const res = body ? await route.POST(new Request('http://localhost/api', { method: 'POST', body: JSON.stringify(body), ...init })) : await route.GET(new Request('http://localhost/api', init));
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      return { status: res.status, ...((await res.json()) as Record<string, any>) } as Record<string, any>;
    };
    return { auth: (b?: unknown) => go(auth, b), save: (b?: unknown) => go(cloud, b) };
  };

  const a = device();
  const b = device();
  let code = '';
  const main = (state: object) => JSON.stringify({ state, version: 0 });
  const storage = (limit = Infinity) => {
    const map = new Map<string, string>();
    return {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if ([...map.values()].join('').length + v.length > limit) throw new Error('cheio');
        map.set(k, v);
      },
      removeItem: (k: string) => void map.delete(k),
    } as unknown as Storage;
  };

  const tests: Array<[string, () => Promise<void> | void]> = [
    ['Criar conta entrega o código e já entra', async () => {
      const r = await a.auth({ action: 'register', username: 'Ana_1', password: 'senha-da-ana' });
      assert.equal(r.status, 200, r.error);
      assert.match(r.recoveryCode, /^[A-Z0-9-]{16,}$/);
      code = r.recoveryCode;
      assert.equal((await a.auth()).user.displayName, 'Ana_1');
      assert.equal(JSON.stringify(r.user).includes('Hash'), false);
      assert.equal((await b.auth({ action: 'register', username: 'ana_1', password: 'outra-senha' })).status, 409);
      assert.equal((await b.auth({ action: 'register', username: 'bia', password: 'curta' })).status, 400);
    }],
    ['Progresso salvo num aparelho chega no outro', async () => {
      const data = { 'scanforge-perim-save-v2': main({ xp: 10, gold: 77 }), 'scanforge-career-v1': '{"wins":3,"season":{"index":2}}' };
      const packed = await packSyncData(data);
      assert.ok(packed.startsWith('g:'));
      const r = await a.save({ username: 'ana_1', data: packed, summary: summarizeSyncData(data), baseRev: 0 });
      assert.equal(r.status, 200, r.error);
      assert.equal(r.save.rev, 1);
      assert.equal((await b.save()).status, 401);
      assert.equal((await b.auth({ action: 'login', username: 'ANA_1', password: 'senha-da-ana' })).status, 200);
      const got = await b.save();
      assert.deepEqual(await unpackSyncData(got.data), data);
      assert.equal(got.save.summary.careerSeason, 2);
      assert.equal(got.save.summary.gold, 77);
    }],
    ['Dois aparelhos: quem está atrasado não apaga o outro', async () => {
      assert.equal((await b.save({ username: 'ana_1', data: 'j:{"b":1}', baseRev: 1 })).status, 200);
      const late = await a.save({ username: 'ana_1', data: 'j:{"a":1}', baseRev: 1 });
      assert.equal(late.status, 409);
      assert.equal(late.conflict, true);
      assert.equal((await a.save()).data, 'j:{"b":1}');
      const forced = await a.save({ username: 'ana_1', data: 'j:{"a":1}', baseRev: 2, force: true });
      assert.equal(forced.save.rev, 3);
      assert.equal((await b.save()).data, 'j:{"a":1}');
    }],
    ['Aba de outra conta e save estragado são recusados', async () => {
      assert.equal((await a.save({ username: 'bia', data: 'j:{"x":1}', baseRev: 3 })).status, 401);
      assert.equal((await a.save({ username: 'ana_1', data: '<script>', baseRev: 3 })).status, 400);
      assert.equal((await a.save()).data, 'j:{"a":1}');
    }],
    ['Trocar a senha derruba os outros aparelhos', async () => {
      assert.equal((await a.auth({ action: 'change-password', password: 'errada-errada', newPassword: 'nova-senha-1' })).status, 401);
      assert.equal((await a.auth({ action: 'change-password', password: 'senha-da-ana', newPassword: 'nova-senha-1' })).status, 200);
      assert.ok((await a.auth()).user);
      assert.equal((await b.auth()).user, null);
      assert.equal((await b.auth({ action: 'login', username: 'ana_1', password: 'senha-da-ana' })).status, 401);
    }],
    ['O código recupera a conta uma vez só', async () => {
      const c = device();
      assert.equal((await c.auth({ action: 'recover', username: 'ana_1', code: 'AAAA-AAAA-AAAA-AAAA', newPassword: 'nova-senha-2' })).status, 401);
      const r = await c.auth({ action: 'recover', username: 'ana_1', code: ` ${code.toLowerCase()} `, newPassword: 'nova-senha-2' });
      assert.equal(r.status, 200, r.error);
      assert.notEqual(r.recoveryCode, code);
      assert.equal((await a.auth()).user, null);
      assert.equal((await c.save()).data, 'j:{"a":1}', 'o progresso continua lá');
      assert.equal((await c.auth({ action: 'recover', username: 'ana_1', code, newPassword: 'nova-senha-3' })).status, 401);
      await c.auth({ action: 'logout' });
      assert.equal((await c.auth()).user, null);
    }],
    ['Tentativas de senha têm limite por conta', async () => {
      let last = 0;
      for (let i = 0; i < 12; i += 1) last = (await device().auth({ action: 'login', username: 'ana_1', password: `chute-${i}-xx` })).status;
      assert.equal(last, 429);
    }],
    ['O que fazer quando aparelho e conta se encontram', () => {
      const mark = (username: string, rev: number, hash: string) => ({ username, rev, hash });
      const at = (m: ReturnType<typeof mark> | null, hash: string, progress: boolean, serverRev: number) => decideSync({ username: 'ana', mark: m, hash, progress, serverRev });
      assert.equal(at(null, 'x', true, 0), 'UPLOAD');
      assert.equal(at(null, 'x', false, 4), 'DOWNLOAD');
      assert.equal(at(null, 'x', true, 4), 'ASK');
      assert.equal(at(mark('ana', 4, 'x'), 'x', true, 4), 'NOTHING');
      assert.equal(at(mark('ana', 4, 'x'), 'y', true, 4), 'UPLOAD');
      assert.equal(at(mark('ana', 3, 'x'), 'x', true, 4), 'DOWNLOAD');
      assert.equal(at(mark('ana', 3, 'x'), 'y', true, 4), 'ASK');
      assert.equal(at(mark('bia', 3, 'x'), 'x', true, 0), 'CLEAR');
      assert.equal(at(mark('bia', 3, 'x'), 'x', true, 4), 'DOWNLOAD');
      assert.equal(at(mark('bia', 3, 'x'), 'y', true, 4), 'ASK');
    }],
    ['Trocar o save do aparelho: tudo ou nada', () => {
      const s = storage(60);
      s.setItem('scanforge-career-v1', 'antigo');
      s.setItem('scanforge-outra-coisa', 'fica');
      assert.throws(() => applySyncData(s, { 'scanforge-career-v1': 'n'.repeat(80) }));
      assert.deepEqual(readSyncData(s), { 'scanforge-career-v1': 'antigo' });
      applySyncData(s, { 'scanforge-tower-run-v1': 'novo' });
      assert.deepEqual(readSyncData(s), { 'scanforge-tower-run-v1': 'novo' });
      assert.equal(s.getItem('scanforge-outra-coisa'), 'fica');
      assert.notEqual(hashSyncData({ 'scanforge-career-v1': 'a' }), hashSyncData({ 'scanforge-tower-run-v1': 'a' }));
    }],
    ['Só abrir o site não conta como progresso', () => {
      assert.equal(hasProgress({}), false);
      assert.equal(hasProgress({ 'scanforge-perim-save-v2': main({ xp: 0, decks: [{ id: 'deck-starter-perim' }] }) }), false);
      assert.equal(hasProgress({ 'scanforge-perim-save-v2': main({ decks: [{ id: 'meu' }] }) }), true);
      assert.equal(hasProgress({ 'scanforge-perim-save-v2': '{quebrado' }), false);
    }],
  ];
  let failed = 0;
  for (const [name, run] of tests) {
    try {
      await run();
      console.log(`✔ ${name}`);
    } catch (error) {
      failed += 1;
      console.log(`✘ ${name}\n   ${(error as Error).message.split('\n').slice(0, 8).join('\n   ')}`);
    }
  }
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(failed === 0 ? `\n✔ ${tests.length} testes de conta` : `\n✘ ${failed} de ${tests.length} falharam`);
  if (failed > 0) process.exit(1);
}
void main();
