import type { CardDef } from './types';
import { getCardRulesText } from './cardRules';
import { getCardScripts, getUnscriptedText } from './cardScripts';
import { getDynamicCardRecord } from './dynamicCards';
import { isLegendaryCardId, isPlaneswalkerCard } from './officialMtgRules';
import { localizeTokenSubtype } from './tokenArt';

export type OracleActionKind =
  | 'TAP_ENEMY_CREATURE'
  | 'GRANT_TEMP_KEYWORD'
  | 'PREVENT_PLAYER_DAMAGE_UNTIL_NEXT_TURN'
  | 'EXILE_OPPONENT_HAND_NONLAND'
  | 'DISCARD_OPPONENT_HAND_NONLAND'
  | 'REVEAL_OPPONENT_HAND'
  | 'COUNTER_SPELL'
  | 'PUMP_CREATURE'
  | 'SHRINK_CREATURE'
  | 'DEAL_DAMAGE'
  | 'DESTROY_PERMANENT'
  | 'DESTROY_ARTIFACT'
  | 'DESTROY_ENCHANTMENT'
  | 'DESTROY_CREATURE'
  | 'DESTROY_ALL_CREATURES'
  | 'EXILE_CREATURE'
  | 'EXILE_CREATURE_OR_ARTIFACT'
  | 'EXILE_NONLAND_PERMANENT'
  | 'EXILE_ALL_CREATURES'
  | 'EXILE_OPPONENT_CREATURE_AND_GRAVEYARD'
  | 'DESTROY_OWN_LAND'
  | 'CREATE_CREATURE_TOKEN'
  | 'CREATE_LAND_TOKEN_ANY_COLOR'
  | 'CREATE_TREASURE_TOKEN'
  | 'DRAW_CARD'
  | 'GAIN_LIFE'
  | 'ADD_PLUS_ONE'
  | 'BOUNCE_CREATURE'
  | 'BLINK_CREATURE'
  | 'SCRY_OR_SURVEIL'
  | 'SEARCH_LIBRARY';

export interface OracleEffectAction {
  kind: OracleActionKind;
  amount?: number;
  powerMod?: number;
  toughnessMod?: number;
  stunCounters?: number;
  keyword?: string;
  keywords?: string[];
  tokenSubtype?: string;
  tokenName?: string;
  tokenPower?: number;
  tokenToughness?: number;
  /** True when the token count is defined by the spell's X value (e.g. "Create X ... tokens"). */
  scaleWithX?: boolean;
  /** True when the exiled permanent must have mana value X or less (e.g. March of Otherworldly Light). */
  maxManaValueX?: boolean;
  /** True when the target must be tapped (e.g. "Exile target tapped creature"). */
  tappedOnly?: boolean;
  tapped?: boolean;
  canTargetPlayer?: boolean;
  /** "Target player/opponent/planeswalker": creatures are never legal targets. */
  playerOnly?: boolean;
  kickerPowerMod?: number;
  kickerToughnessMod?: number;
  kickerRequiresSacrifice?: boolean;
  tutorFilter?: 'land' | 'creature' | 'any';
  tutorToBattlefield?: boolean;
}

export interface OracleSpellMode {
  label: string;
  text: string;
  actions: OracleEffectAction[];
}

/** Printed text for the readers in this file, without the lines cardScripts.ts already runs. */
export function getFullOracleText(card: CardDef): string {
  return getUnscriptedText(card, getCardRulesText(card) ?? '');
}

/**
 * Official MTG Flash (Lampejo) check (Rule 702.8):
 * Returns true for Instants AND any Creature/Artifact/Enchantment with Flash / Lampejo.
 */
export function hasFlashSpeed(card: CardDef): boolean {
  if (card.type === 'INSTANT') return true;
  if (
    card.keywords.some((k) => {
      const low = k.toLowerCase();
      return low === 'flash' || low === 'lampejo';
    })
  ) {
    return true;
  }
  const oracle = getFullOracleText(card);
  return /(?:^|\n)\s*(?:flash|lampejo)(?:\b|\s*,|\s*\()/i.test(oracle);
}

/**
 * Parses a clause or sentence block (EN or PT-BR) into structured executable Oracle actions.
 */
const TOKEN_NON_SUBTYPE_WORDS = new Set([
  'creature',
  'creatures',
  'token',
  'tokens',
  'criatura',
  'criaturas',
  'ficha',
  'fichas',
  'white',
  'blue',
  'black',
  'red',
  'green',
  'colorless',
  'branca',
  'branco',
  'preta',
  'preto',
  'azul',
  'vermelha',
  'vermelho',
  'verde',
  'incolor',
]);

function cleanTokenSubtypeWords(rawWords: string[]): string | undefined {
  const picked: string[] = [];
  for (const raw of rawWords) {
    const word = raw.replace(/[^A-Za-zÀ-ÿ'-]/g, '');
    if (!word) break;
    if (TOKEN_NON_SUBTYPE_WORDS.has(word.toLowerCase())) {
      if (picked.length > 0) break;
      continue;
    }
    picked.push(word);
    if (picked.length === 2) break;
  }
  return picked.length > 0 ? picked.join(' ') : undefined;
}

/**
 * Extracts the creature subtype from a token-creation clause in English or Portuguese
 * (e.g. "white Human Soldier creature token" -> "Human Soldier",
 * "fichas de criatura preta 2/2 do tipo Zumbi" -> "Zumbi").
 */
function extractTokenSubtypeFromText(text: string): string | undefined {
  const enMatch = text.match(
    /([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]*(?:\s+[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]*){0,3})\s+creature\s+tokens?\b/i
  );
  if (enMatch) {
    const words = enMatch[1].trim().split(/\s+/).reverse();
    const picked: string[] = [];
    for (const word of words) {
      if (TOKEN_NON_SUBTYPE_WORDS.has(word.toLowerCase())) break;
      if (!/^[A-ZÀ-Ý]/.test(word)) break;
      picked.unshift(word);
      if (picked.length === 2) break;
    }
    if (picked.length > 0) return picked.join(' ');
  }

  const ptTypeMatch = text.match(/do tipo\s+([A-Za-zÀ-ÿ'-]+(?:\s+[A-Za-zÀ-ÿ'-]+)?)/i);
  if (ptTypeMatch) {
    const clean = cleanTokenSubtypeWords(ptTypeMatch[1].split(/\s+/));
    if (clean) return clean;
  }
  const ptTokenMatch = text.match(
    /(?:ficha|fichas)\s+de\s+(?:criatura\s+)?([A-Za-zÀ-ÿ'-]+(?:\s+[A-Za-zÀ-ÿ'-]+)?)/i
  );
  if (ptTokenMatch) {
    const clean = cleanTokenSubtypeWords(ptTokenMatch[1].split(/\s+/));
    if (clean) return clean;
  }
  return undefined;
}

export function parseOracleActionsFromText(rawText: string): OracleEffectAction[] {
  const actions: OracleEffectAction[] = [];
  const text = rawText.trim();
  if (!text) return actions;
  const low = text.toLowerCase();

  // 1. Counterspell
  if (
    /counter target (?:spell|noncreature|instant|sorcery|creature|artifact)/i.test(low) ||
    /anule a mágica alvo/i.test(low)
  ) {
    actions.push({ kind: 'COUNTER_SPELL' });
  }

  // 2. Tap target creature (+ optional stun counter)
  if (
    /tap (?:up to one |target )?(?:creature|permanent)/i.test(low) ||
    /vire (?:até uma |a )?criatura alvo/i.test(low)
  ) {
    const stunMatch =
      low.match(/(?:put|place)\s+(?:a|an|(\d+)|two|three)\s+stun counter/i) ??
      low.match(/coloque\s+(?:um|(\d+)|dois|três)\s+marcador(?:es)?\s+de\s+atordoamento/i);
    let stunCounters = 0;
    if (stunMatch) {
      const n = stunMatch[1] ? Number.parseInt(stunMatch[1], 10) : low.includes('two') || low.includes('dois') ? 2 : 1;
      stunCounters = Math.max(1, n || 1);
    }
    actions.push({ kind: 'TAP_ENEMY_CREATURE', stunCounters });
  }

  // 3. Grant temporary keyword (Double Strike, Hexproof, Indestructible, Flying, First Strike, Lifelink, Trample, Vigilance)
  const kwMap: Array<[RegExp, string]> = [
    [/(?:gains?|ganha|has|tem)\s+double strike|golpe duplo/i, 'Double Strike'],
    [/(?:gains?|ganha)\s+hexproof|resistência a magia/i, 'Hexproof'],
    [/(?:gains?|ganha)\s+indestructible|indestrutível/i, 'Indestructible'],
    [/(?:gains?|ganha)\s+flying|voar/i, 'Flying'],
    [/(?:gains?|ganha)\s+first strike|iniciativa/i, 'First Strike'],
    [/(?:gains?|ganha)\s+lifelink|vínculo com a vida/i, 'Lifelink'],
    [/(?:gains?|ganha)\s+trample|atropelar/i, 'Trample'],
    [/(?:gains?|ganha)\s+vigilance|vigilância/i, 'Vigilance'],
  ];
  for (const [rx, kw] of kwMap) {
    if (rx.test(low)) {
      actions.push({ kind: 'GRANT_TEMP_KEYWORD', keyword: kw });
      break;
    }
  }

  // 3b. Prevent all damage that would be dealt to you until your next turn (e.g. Morningtide's Light)
  if (
    /prevent all damage that would be dealt to you|previna todo o dano que seria causado a você/i.test(
      low.replace(/\n/g, ' ')
    )
  ) {
    actions.push({ kind: 'PREVENT_PLAYER_DAMAGE_UNTIL_NEXT_TURN' });
  }

  // 4. Look at / reveal opponent's hand (Reveal always emitted + Exile/Discard when present)
  const flatLow = low.replace(/\n/g, ' ');
  const hasReveal =
    /(?:look at|olhe a|reveals? (?:their|his or her) hand|revela a mão).*?(?:opponent's hand|mão do oponente|reveals? (?:their|his or her) hand|revela a mão)/i.test(
      flatLow
    ) ||
    /(?:look at|olhe a).*?(?:opponent's hand|mão do oponente)/i.test(flatLow) ||
    /(?:target (?:opponent|player)|(?:oponente|jogador) alvo).*?(?:reveals? their hand|revela a mão)/i.test(
      flatLow
    );
  if (hasReveal) {
    if (/(?:exile|exilar)/i.test(flatLow)) {
      actions.push({ kind: 'EXILE_OPPONENT_HAND_NONLAND' });
    } else if (/(?:discard|descart)/i.test(flatLow)) {
      actions.push({ kind: 'DISCARD_OPPONENT_HAND_NONLAND' });
    } else {
      actions.push({ kind: 'REVEAL_OPPONENT_HAND' });
    }
  }

  // 5. Shrink / -X/-Y (with optional Kicker / Bargain / Reforçar upgrade!)
  const shrinkMatches = Array.from(low.matchAll(/gets?\s*-(\d+)\/-(\d+)|recebe\s*-(\d+)\/-(\d+)/gi));
  if (shrinkMatches.length > 0) {
    const first = shrinkMatches[0];
    const p1 = -(Number.parseInt(first[1] ?? first[3] ?? '2', 10) || 2);
    const t1 = -(Number.parseInt(first[2] ?? first[4] ?? '2', 10) || 2);
    const hasKickerSac =
      /(?:kicker|bargain|reforçar|additional cost).*?(?:sacrifice|sacrifique)/i.test(
        low.replace(/\n/g, ' ')
      );
    let kickerPowerMod: number | undefined;
    let kickerToughnessMod: number | undefined;
    if (shrinkMatches.length >= 2 && hasKickerSac) {
      const second = shrinkMatches[1];
      kickerPowerMod = -(Number.parseInt(second[1] ?? second[3] ?? '6', 10) || 6);
      kickerToughnessMod = -(Number.parseInt(second[2] ?? second[4] ?? '6', 10) || 6);
    }
    actions.push({
      kind: 'SHRINK_CREATURE',
      powerMod: p1,
      toughnessMod: t1,
      kickerPowerMod,
      kickerToughnessMod,
      kickerRequiresSacrifice: hasKickerSac,
    });
  }

  // 6. Pump / +X/+Y until end of turn
  const pumpMatch = low.match(/(?:gets?|recebe)\s*\+(\d+)\/\+(\d+)/i);
  if (pumpMatch) {
    actions.push({
      kind: 'PUMP_CREATURE',
      powerMod: Number.parseInt(pumpMatch[1], 10) || 1,
      toughnessMod: Number.parseInt(pumpMatch[2], 10) || 1,
    });
  }

  // 7. Damage (e.g. "deals 6 damage to target creature", "causa 6 pontos de dano à criatura alvo")
  const dmgMatch =
    low.match(/deals?\s+(\d+)\s+damage/i) ??
    low.match(/causa\s+(\d+)\s+(?:pontos?\s+de\s+)?dano/i);
  if (dmgMatch) {
    const amount = Number.parseInt(dmgMatch[1], 10) || 2;
    const canTargetPlayer =
      /any target|target player|target opponent|qualquer alvo|jogador alvo|oponente alvo/i.test(
        low
      );
    const playerOnly =
      canTargetPlayer &&
      !/any target|qualquer alvo|target creature|criatura alvo/i.test(low);
    actions.push({
      kind: 'DEAL_DAMAGE',
      amount,
      canTargetPlayer,
      ...(playerOnly ? { playerOnly: true } : {}),
    });
  }

  // 8. Destroy own land (e.g. Efeito Gênesis: "Destrua o terreno alvo que você controla")
  if (
    /destroy target land you control|destrua o terreno alvo que você controla/i.test(low)
  ) {
    actions.push({ kind: 'DESTROY_OWN_LAND' });
  }

  // 8b. Blink ("Exile target creature you control, then return it to the battlefield...")
  if (
    /exile target .*?creature you control,? then return (?:it|that card) to the battlefield|exile a criatura alvo que você controla.*?devolv/i.test(
      low
    )
  ) {
    actions.push({ kind: 'BLINK_CREATURE' });
  }

  // 9. Destroy artifact / enchantment / board wipe / creature / exile creature
  if (
    /target opponent exiles? a creature they control|oponente alvo exila uma criatura que controla/i.test(
      low
    )
  ) {
    actions.push({ kind: 'EXILE_OPPONENT_CREATURE_AND_GRAVEYARD' });
  }
  if (/(?:destroy|destrua) (?:target )?permanent\b|destrua o permanente alvo/i.test(low)) {
    actions.push({ kind: 'DESTROY_PERMANENT' });
  }
  if (/destroy target artifact|destrua o artefato alvo/i.test(low)) {
    actions.push({ kind: 'DESTROY_ARTIFACT' });
  }
  if (/destroy target enchantment|destrua o encantamento alvo/i.test(low)) {
    actions.push({ kind: 'DESTROY_ENCHANTMENT' });
  }
  if (/exile all creatures|exile todas as criaturas/i.test(low)) {
    actions.push({ kind: 'EXILE_ALL_CREATURES' });
  } else if (/destroy all creatures|destrua todas as criaturas/i.test(low)) {
    actions.push({ kind: 'DESTROY_ALL_CREATURES' });
  } else if (
    /exile (?:another |a |an |up to one )?target nonland permanent|exile target nonland permanent|exile (?:outra |uma )?(?:alvo )?permanente não de terreno/i.test(
      low
    )
  ) {
    actions.push({ kind: 'EXILE_NONLAND_PERMANENT' });
  } else if (
    /exile target (?:artifact or creature|creature or artifact)|exile (?:a |o )?(?:artefato ou criatura|criatura ou artefato) alvo/i.test(
      low
    )
  ) {
    actions.push({
      kind: 'EXILE_CREATURE_OR_ARTIFACT',
      maxManaValueX: /\bmana value x\b|valor de mana x\b/i.test(low),
    });
  } else if (
    /exile target (?:tapped |attacking |blocking |attacking or blocking )?creature|exile a criatura alvo/i.test(
      low
    ) &&
    !low.includes('from a graveyard') &&
    !low.includes('then return') &&
    !low.includes('you control')
  ) {
    actions.push({
      kind: 'EXILE_CREATURE',
      ...(/exile target tapped creature|exile a criatura virada alvo/i.test(low)
        ? { tappedOnly: true }
        : {}),
    });
  } else if (/destroy target creature|destrua a criatura alvo/i.test(low)) {
    actions.push({ kind: 'DESTROY_CREATURE' });
  }

  // 10. Bounce creature
  if (
    /return (?:up to one |another )?target (?:artifact, creature, or enchantment|nonland permanent|creature).*?to its owner'?s? hand|devolva .*?(?:criatura|permanente).*?mão/i.test(
      low
    )
  ) {
    actions.push({ kind: 'BOUNCE_CREATURE' });
  }

  // 11. Create Land Token with "{T}: Add one mana of any color" (e.g. Efeito Gênesis -> Novo Planeta)
  if (
    /(?:create|crie).*?(?:land token|ficha de terreno)/i.test(low)
  ) {
    const namedMatch =
      text.match(/named\s+([A-Z][\w\s'-]{1,24}?)(?:,|\.| with)/i) ??
      text.match(/com o nome\s+([A-ZÀ-Ú][\wÀ-ú\s'-]{1,24}?)(?:,|\.| com)/i);
    actions.push({
      kind: 'CREATE_LAND_TOKEN_ANY_COLOR',
      tokenName: namedMatch?.[1]?.trim() || 'Novo Planeta',
      tapped: /tapped|virad[oa]/i.test(low),
    });
  } else if (/(?:create|crie).*?(?:treasure token|ficha de tesouro)/i.test(low)) {
    const count = /two|dois|2\s+/i.test(low) ? 2 : 1;
    actions.push({ kind: 'CREATE_TREASURE_TOKEN', amount: count });
  } else if (
    /(?:create|crie).*?(?:token|ficha)/i.test(low) &&
    !low.includes('land token') &&
    !low.includes('ficha de terreno')
  ) {
    const ptMatch = low.match(/(\d+)\/(\d+)/);
    const countMatch = low.match(/(?:create|crie)\s+(a|an|one|two|three|four|um|uma|dois|duas|três|quatro|x|\d+)\b/i);
    const cTok = (countMatch?.[1] ?? '1').toLowerCase();
    const scaleWithX = cTok === 'x';
    const count =
      cTok === 'four' || cTok === 'quatro'
        ? 4
        : cTok === 'three' || cTok === 'três'
          ? 3
          : cTok === 'two' || cTok === 'dois' || cTok === 'duas'
            ? 2
            : cTok === 'a' || cTok === 'an' || cTok === 'one' || cTok === 'um' || cTok === 'uma' || scaleWithX
              ? 1
              : Math.min(8, Math.max(1, Number.parseInt(cTok, 10) || 1));
    const p = ptMatch ? Number.parseInt(ptMatch[1], 10) : 1;
    const t = ptMatch ? Number.parseInt(ptMatch[2], 10) : 1;
    const rawSubtype = extractTokenSubtypeFromText(text);
    const tokenSubtype = rawSubtype
      ? rawSubtype.replace(/\b\w/g, (ch) => ch.toUpperCase())
      : undefined;
    const tokenKeywords: string[] = [];
    const withMatches = low.matchAll(/\bwith\s+([^.,;]+)/gi);
    for (const wm of withMatches) {
      const clause = wm[1].toLowerCase();
      const kwList: Array<[RegExp, string]> = [
        [/flying|voar/, 'Flying'],
        [/deathtouch|toque mort[ií]fero/, 'Deathtouch'],
        [/lifelink|v[ií]nculo com a vida/, 'Lifelink'],
        [/vigilance|vigil[aâ]ncia/, 'Vigilance'],
        [/haste|[ií]mpeto/, 'Haste'],
        [/trample|atropelar/, 'Trample'],
        [/first strike|iniciativa/, 'First Strike'],
        [/reach|alcance/, 'Reach'],
        [/menace|ameaça/, 'Menace'],
        [/hexproof|resist[eê]ncia a magias/, 'Hexproof'],
        [/indestructible|indestrut[ií]vel/, 'Indestructible'],
      ];
      for (const [rx, kw] of kwList) {
        if (rx.test(clause) && !tokenKeywords.includes(kw)) tokenKeywords.push(kw);
      }
    }
    const localizedSubtype = tokenSubtype ? localizeTokenSubtype(tokenSubtype) : '';
    actions.push({
      kind: 'CREATE_CREATURE_TOKEN',
      amount: count,
      tokenPower: p,
      tokenToughness: t,
      tokenSubtype,
      tokenName: localizedSubtype ? `Ficha ${localizedSubtype} ${p}/${t}` : `Ficha ${p}/${t}`,
      keywords: tokenKeywords,
      tapped: /tapped|virad[oa]/i.test(low),
      ...(scaleWithX ? { scaleWithX: true } : {}),
      ...(tokenKeywords[0] ? { keyword: tokenKeywords[0] } : {}),
    });
  }

  // 12. +1/+1 counter
  if (/\+1\/\+1 counter|marcador \+1\/\+1/i.test(low)) {
    const count = /two|dois/i.test(low) ? 2 : 1;
    actions.push({ kind: 'ADD_PLUS_ONE', amount: count });
  }

  // 13. Scry / Surveil
  const scryMatch = low.match(/(?:scry|surveil|vidência|vigiar)\s+(\d+)/i);
  if (scryMatch) {
    actions.push({
      kind: 'SCRY_OR_SURVEIL',
      amount: Number.parseInt(scryMatch[1], 10) || 1,
    });
  }

  // 14. Draw card(s)
  const drawMatch =
    low.match(/draw\s+(a|one|two|three|\d+)\s+cards?/i) ??
    low.match(/compre\s+(um|uma|dois|duas|três|\d+)\s+cards?/i);
  if (drawMatch) {
    const tok = drawMatch[1].toLowerCase();
    const qty =
      tok === 'two' || tok === 'dois' || tok === 'duas'
        ? 2
        : tok === 'three' || tok === 'três'
          ? 3
          : tok === 'a' || tok === 'one' || tok === 'um' || tok === 'uma'
            ? 1
            : Math.min(4, Math.max(1, Number.parseInt(tok, 10) || 1));
    actions.push({ kind: 'DRAW_CARD', amount: qty });
  }

  // 15. Gain life
  const healMatch =
    low.match(/gain\s+(\d+)\s+life/i) ??
    low.match(/ganhe?\s+(\d+)\s+(?:pontos?\s+de\s+)?vida/i);
  if (healMatch) {
    actions.push({
      kind: 'GAIN_LIFE',
      amount: Number.parseInt(healMatch[1], 10) || 2,
    });
  }

  // 16. Search library / Tutor (e.g., Demonic Tutor, Cultivate, Rampant Growth)
  if (/search your library for|procure em seu grimório/i.test(low)) {
    const isLand = /\b(?:basic\s+)?(?:land|plains|island|swamp|mountain|forest|terreno|planície|ilha|pântano|montanha|floresta)\b/i.test(low);
    const isCreature = /\b(?:creature|criatura)\b/i.test(low);
    const tutorFilter: 'land' | 'creature' | 'any' = isLand
      ? 'land'
      : isCreature
        ? 'creature'
        : 'any';
    const tutorToBattlefield = /onto the battlefield|no campo de batalha/i.test(low);
    actions.push({
      kind: 'SEARCH_LIBRARY',
      amount: 1,
      tutorFilter,
      tutorToBattlefield,
      tapped: /tapped|virad[oa]/i.test(low),
    });
  }

  return actions;
}

/**
 * Extracts ETB ("When ... enters" / "Quando ... entra/entrar") actions from a creature/artifact Oracle text.
 */
export function parseOracleEtbEffects(card: CardDef): OracleEffectAction[] {
  const oracle = getFullOracleText(card);
  if (!oracle) return [];
  const dyn = getDynamicCardRecord(card.id);
  const names = [card.name, dyn?.exactName ?? '']
    .flatMap((n) => {
      const low = n.toLowerCase().trim();
      if (!low) return [];
      const front = low.split('//')[0]?.trim() || low;
      const short = front.split(',')[0]?.trim();
      return [low, front, short].filter(Boolean) as string[];
    })
    .filter(Boolean);
  const lines = oracle.split('\n').map((l) => l.trim()).filter(Boolean);
  const etbLines = lines.filter((l) => {
    const low = l.toLowerCase();
    if (!/^(?:when|whenever|quando)\b/.test(low)) return false;
    if (!/\b(?:enters|entra|entrar)\b/.test(low)) return false;
    // Only self-referential ETB triggers ("When this creature/land enters",
    // "When Hornet Queen enters", "Quando esta criatura entrar"). Triggers like
    // "Whenever an Equipment you control enters" must NOT fire on this card's own ETB.
    if (
      /\b(?:this|este|esta|esse|essa)\s+(?:creature|permanent|land|enchantment|artifact|card|class|saga|criatura|permanente|terreno|encantamento|artefato|carta|classe)\b/.test(
        low
      )
    ) {
      return true;
    }
    if (names.some((n) => low.includes(n))) return true;
    return false;
  });
  if (etbLines.length === 0) return [];
  return parseOracleActionsFromText(etbLines.join(' '));
}

/**
 * Parses Modal ("Choose one — • ...") or single-mode Instant/Sorcery spells from Oracle text.
 */
export function parseOracleSpellModes(card: CardDef): OracleSpellMode[] {
  const oracle = getFullOracleText(card);
  if (!oracle) return [];

  const bulletLines = oracle
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('•') || l.startsWith('* ') || l.startsWith('- '));

  if (bulletLines.length >= 2) {
    const modes: OracleSpellMode[] = [];
    for (const line of bulletLines) {
      const cleaned = line.replace(/^[•*-]\s*/, '').trim();
      const dashIdx = cleaned.indexOf('—');
      const label =
        dashIdx > 0 && dashIdx < 40 ? cleaned.slice(0, dashIdx).trim() : cleaned.slice(0, 28);
      const body = dashIdx > 0 && dashIdx < 40 ? cleaned.slice(dashIdx + 1).trim() : cleaned;
      const actions = parseOracleActionsFromText(body);
      if (actions.length > 0) {
        modes.push({ label, text: body, actions });
      }
    }
    if (modes.length > 0) return modes;
  }

  const actions = parseOracleActionsFromText(oracle);
  if (actions.length > 0) {
    return [{ label: card.name, text: oracle, actions }];
  }
  return [];
}

/**
 * Returns true ONLY if the spell is a pure counterspell (no alternative non-counter mode).
 * Modal spells like "Considere a Primeira Diretriz" return false because they can be cast
 * even with an empty stack using their alternate mode!
 */
export function isPureCounterspell(card: CardDef): boolean {
  if (card.rulesId === 'COUNTER_TARGET_SPELL') return true;
  const scripted = card.type === 'INSTANT' || card.type === 'SORCERY' ? getCardScripts(card).spell : null;
  if (scripted) return scripted.every((m) => m.script.ops.some((o) => o.op === 'COUNTER_SPELL'));
  const modes = parseOracleSpellModes(card);
  if (modes.length === 0) return false;
  return modes.every((m) => m.actions.some((a) => a.kind === 'COUNTER_SPELL'));
}

/** "Reveal cards from the top of your library until you reveal a creature card" (Polymorph and kin). */
export interface RevealUntil {
  accepts: (card: CardDef) => boolean;
  /** Everything not put onto the battlefield is shuffled in; otherwise it goes to the bottom. */
  shuffles: boolean;
}

export function parseRevealUntil(text: string): RevealUntil | null {
  const low = text.toLowerCase();
  const what = low.match(/reveals? cards from the top of (?:your|their) library until (?:you|they) reveal (?:a|that many) ([a-z ]*?)cards?\b/)?.[1];
  if (!what || !/onto the battlefield/.test(low)) return null;
  return {
    accepts: (card) =>
      !(what.includes('nonlegendary') && isLegendaryCardId(card.id)) &&
      (isPlaneswalkerCard(card) ? what.includes('planeswalker') : what.includes('creature') && card.type === 'CREATURE'),
    shuffles: /shuffles? (?:the rest|all other)/.test(low),
  };
}
