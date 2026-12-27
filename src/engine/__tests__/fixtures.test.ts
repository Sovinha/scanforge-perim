import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { runArenaFixture, type ArenaFixture } from '../fixtureRunner';
import { validateAgainstSchema } from '../fixtureSchemaValidate';
import { CARDS_BY_ID } from '../catalog';

function runFixtureTests(): void {
  console.log('=== ScanForge Camada 1 Fixtures Runner ===');

  const dir = path.join(process.cwd(), 'src', 'engine', '__tests__', 'fixtures');
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort();

  assert.ok(files.length > 0, 'Deve haver fixtures JSON em __tests__/fixtures');

  const schemaPath = path.join(process.cwd(), 'scripts', 'ai', 'fixture.schema.json');
  const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
  let failures = 0;
  const dynamicIdsRegisteredByFixtures = new Set<string>();

  // Self-check: the schema validator must reject typos / missing required fields.
  const sample = JSON.parse(fs.readFileSync(path.join(dir, files[0]), 'utf8'));
  const badOp = JSON.parse(JSON.stringify(sample));
  badOp.actions[0].op = 'palyLand';
  assert.ok(
    validateAgainstSchema(schema, badOp).length > 0,
    'Validador deve rejeitar op inválido (typo)'
  );
  const missingField = JSON.parse(JSON.stringify(sample));
  delete missingField.assertions;
  assert.ok(
    validateAgainstSchema(schema, missingField).length > 0,
    'Validador deve rejeitar campo obrigatório ausente'
  );

  for (const file of files) {
    const fixture = JSON.parse(
      fs.readFileSync(path.join(dir, file), 'utf8')
    ) as ArenaFixture;
    for (const rec of fixture.registerCards ?? []) {
      dynamicIdsRegisteredByFixtures.add(rec.card.id);
    }

    // 0. Validate against fixture.schema.json BEFORE instantiating a duel.
    const schemaErrors = validateAgainstSchema(schema, fixture);
    if (schemaErrors.length > 0) {
      failures += 1;
      console.error(`✘ Fixture ${file} inválida contra fixture.schema.json:`);
      for (const e of schemaErrors) console.error(`   - ${e}`);
      continue;
    }

    const runs = [0, 1, 2].map(() =>
      runArenaFixture(fixture, { strictAudit: true })
    );
    const res = runs[0];

    const problems: string[] = [];
    const digest = (r: typeof res) =>
      JSON.stringify({
        passed: r.passed,
        audit: { e: r.audit.errorCount, s: r.audit.suspectCount },
        assertions: r.assertions.map((a) => [a.path, a.op, a.actual, a.passed]),
      });
    const baseDigest = digest(res);
    if (runs.slice(1).some((r) => digest(r) !== baseDigest)) {
      problems.push('Resultado não determinístico entre 3 execuções');
    }
    if (!res.audit.passed) {
      for (const f of res.audit.findings) {
        if (f.severity === 'ERROR' || f.severity === 'SUSPECT') {
          problems.push(`[${f.severity}] ${f.category}: ${f.summary}`);
        }
      }
    }
    for (const a of res.assertions) {
      if (!a.passed) {
        problems.push(
          `assert ${a.path} ${a.op} esperado=${JSON.stringify(a.expected)} atual=${JSON.stringify(a.actual)} — ${a.message}`
        );
      }
    }

    if (problems.length > 0) {
      failures += 1;
      console.error(`✘ Fixture ${fixture.id} falhou (${file}):`);
      for (const p of problems) console.error(`   - ${p}`);
    } else {
      console.log(
        `✔ Fixture ${fixture.id} OK (${res.actionsExecuted} ação(ões), ${res.assertions.length} assertion(s), ${res.oracleNotes.length} oracleNote(s), 3x determinístico)`
      );
    }
  }

  // Isolation: fixture-only dynamic cards must not leak into the live catalog.
  for (const id of dynamicIdsRegisteredByFixtures) {
    assert.equal(
      CARDS_BY_ID.has(id),
      false,
      `Carta dinâmica '${id}' vazou no catálogo após rodar as fixtures`
    );
  }

  if (failures > 0) {
    console.error(`=== ${failures} FIXTURE(S) FALHARAM ===`);
    process.exit(1);
  }
  console.log('=== TODAS AS FIXTURES DA CAMADA 1 PASSARAM ===');
}

runFixtureTests();
