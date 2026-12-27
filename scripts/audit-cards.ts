/**
 * Batch audit of the ScanForge card catalog against the canonical Scryfall
 * manifest:
 *  - data divergences (rarity / cmc / mana_cost / colors)
 *  - PT-BR translation collisions / empty / orphan entries
 *  - engine effect coverage (SUPPORTED | PARTIAL | UNSUPPORTED)
 *
 * Writes `artifacts/card-audit.json` and prints a terminal summary.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ALL_CARDS } from '../src/engine/catalog';
import { runCardAudit, type CardAuditEntry } from '../src/engine/cardAudit';
import cardImageManifest from '../src/data/cardImageManifest.json';
import cardTranslations from '../src/data/cardTranslations.pt-BR.json';

interface TranslationAuditIssue {
  type: 'EMPTY' | 'ORPHAN' | 'DUPLICATE';
  key: string;
  detail: string;
}

interface DuplicateNameCollision {
  name: string;
  cardIds: string[];
}

function main(): void {
  console.log('=== ScanForge — Card Catalog Audit ===');

  const audit = runCardAudit();
  const entries = audit.entries;

  const manifestByCardId = (cardImageManifest as {
    byCardId: Record<string, { scryfallId?: string }>;
  }).byCardId;
  const knownScryfallIds = new Set(
    Object.values(manifestByCardId)
      .map((entry) => entry.scryfallId)
      .filter((id): id is string => Boolean(id))
  );

  const translations = (cardTranslations as {
    byScryfallId?: Record<string, { name?: string }>;
  }).byScryfallId ?? {};

  const translationIssues: TranslationAuditIssue[] = [];
  const translationNames = new Map<string, string[]>();

  for (const [scryfallId, entry] of Object.entries(translations)) {
    const name = (entry?.name ?? '').trim();
    if (!name) {
      translationIssues.push({
        type: 'EMPTY',
        key: scryfallId,
        detail: 'Tradução PT-BR com nome vazio.',
      });
    }
    if (!knownScryfallIds.has(scryfallId)) {
      translationIssues.push({
        type: 'ORPHAN',
        key: scryfallId,
        detail: 'scryfallId não existe no manifesto canônico (possível fallback antigo).',
      });
    }
    if (name) {
      const normalized = name.toLowerCase();
      translationNames.set(normalized, [
        ...(translationNames.get(normalized) ?? []),
        scryfallId,
      ]);
    }
  }

  for (const [name, ids] of translationNames.entries()) {
    if (ids.length > 1) {
      translationIssues.push({
        type: 'DUPLICATE',
        key: name,
        detail: `Mesmo nome PT-BR usado por ${ids.length} cartas: ${ids.join(', ')}`,
      });
    }
  }

  // Display-name collisions across the effective catalog (after canonical overlay).
  const displayNameToIds = new Map<string, string[]>();
  for (const card of ALL_CARDS) {
    const key = card.name.trim().toLowerCase();
    displayNameToIds.set(key, [...(displayNameToIds.get(key) ?? []), card.id]);
  }
  const duplicateDisplayNames: DuplicateNameCollision[] = [...displayNameToIds.entries()]
    .filter(([, ids]) => ids.length > 1)
    .map(([name, cardIds]) => ({ name, cardIds }));

  const dataDivergences = entries.flatMap((entry) => entry.dataDivergences);
  const canonicalCount = entries.filter((e) => e.canonical).length;

  const attention: CardAuditEntry[] = entries
    .filter(
      (entry) =>
        entry.support !== 'SUPPORTED' ||
        entry.dataDivergences.length > 0
    )
    .sort((a, b) => {
      const rank = (s: CardAuditEntry['support']) =>
        s === 'UNSUPPORTED' ? 0 : s === 'PARTIAL' ? 1 : 2;
      return rank(a.support) - rank(b.support) || a.cardId.localeCompare(b.cardId);
    });

  const report = {
    generatedAt: new Date().toISOString(),
    totals: {
      cards: ALL_CARDS.length,
      canonical: canonicalCount,
      custom: ALL_CARDS.length - canonicalCount,
    },
    supportSummary: audit.summary,
    careerQuarantineCount: audit.quarantine.length,
    careerQuarantine: audit.quarantine,
    dataDivergences,
    translationIssues,
    duplicateDisplayNames,
    attention,
    entries,
  };

  const outDir = path.join(process.cwd(), 'artifacts');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'card-audit.json');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8');

  console.log(`Cartas no catálogo: ${ALL_CARDS.length} (canônicas: ${canonicalCount}, custom: ${ALL_CARDS.length - canonicalCount})`);
  console.log(
    `Divergências de dados vs Scryfall: ${dataDivergences.length}`
  );
  console.log(
    `Traduções PT-BR: ${Object.keys(translations).length} (problemas: ${translationIssues.length})`
  );
  console.log(
    `Colisões de nome de exibição: ${duplicateDisplayNames.length}`
  );
  console.log(
    `Cobertura cardEffects: SUPPORTED=${audit.summary.SUPPORTED} · PARTIAL=${audit.summary.PARTIAL} · UNSUPPORTED=${audit.summary.UNSUPPORTED}`
  );
  console.log(`Quarentena Modo Carreira: ${audit.quarantine.length} carta(s)`);

  if (dataDivergences.length > 0) {
    console.log('\n⚠ Divergências de dados:');
    for (const d of dataDivergences.slice(0, 30)) {
      console.log(
        `  - ${d.cardId} [${d.field}] catálogo=${d.catalogValue} scryfall=${d.canonicalValue}`
      );
    }
  }
  if (translationIssues.length > 0) {
    console.log('\n⚠ Problemas de tradução PT-BR:');
    for (const t of translationIssues.slice(0, 30)) {
      console.log(`  - [${t.type}] ${t.key}: ${t.detail}`);
    }
  }
  if (duplicateDisplayNames.length > 0) {
    console.log('\n⚠ Colisões de nome de exibição:');
    for (const c of duplicateDisplayNames.slice(0, 20)) {
      console.log(`  - "${c.name}": ${c.cardIds.join(', ')}`);
    }
  }
  if (attention.length > 0) {
    console.log('\n📌 Cartas que precisam de atenção (PARTIAL/UNSUPPORTED e/ou divergentes):');
    for (const entry of attention.slice(0, 30)) {
      const reasons = [
        ...entry.supportReasons,
        ...entry.dataDivergences.map((d) => `${d.field}: ${d.catalogValue}→${d.canonicalValue}`),
      ].join(' | ');
      console.log(`  - ${entry.cardId} [${entry.support}] ${reasons}`);
    }
    if (attention.length > 30) {
      console.log(`  ... e mais ${attention.length - 30} carta(s) no relatório JSON.`);
    }
  }

  console.log(`\nRelatório salvo em ${outPath}`);

  const hardFailures =
    dataDivergences.length +
    translationIssues.length +
    (audit.quarantine.length > 0 && audit.summary.UNSUPPORTED === 0 ? 1 : 0);
  if (hardFailures > 0) {
    console.error('\nAuditoria falhou: corrija as divergências de dados/tradução acima.');
    process.exit(1);
  }
  console.log('\n=== AUDITORIA DE CATÁLOGO OK ===');
}

main();
