import { HAS } from './grants';
import type { CardDef } from './types';
import { getDynamicCardOracleText } from './dynamicCards';
import { getCanonicalOracleText } from './cardCanonical';

/**
 * Decoupled full rules text lookup by rulesId for the DuelBoard inspection panel
 * and Deckbuilder. Keeps rules copy inside src/engine/ separate from React UI.
 */
const RULES_TEXT_BY_ID: Record<string, string> = {
  LAND_ADD_W: '{T}: Adicione {W} à sua reserva de mana. Terreno básico de Planície.',
  LAND_ADD_U: '{T}: Adicione {U} à sua reserva de mana. Terreno básico de Ilha.',
  LAND_ADD_B: '{T}: Adicione {B} à sua reserva de mana. Terreno básico de Pântano.',
  LAND_ADD_R: '{T}: Adicione {R} à sua reserva de mana. Terreno básico de Montanha.',
  LAND_ADD_G: '{T}: Adicione {G} à sua reserva de mana. Terreno básico de Floresta.',
  TAP_ADD_G: '{T}: Adicione {G}. Acelera sua curva de mana a partir do turno 2.',
  DEAL_3_ANY_TARGET:
    'Causa 3 pontos de dano a qualquer alvo (criatura ou Planeswalker).',
  COUNTER_TARGET_SPELL:
    'Anule a mágica alvo na pilha ou compre 2 cards de resposta tática.',
  EXILE_CREATURE_GAIN_POWER_LIFE:
    'Exile a criatura alvo. O controlador dela ganha pontos de vida iguais ao poder dela.',
  ADD_BBB: 'Adicione {B}{B}{B} à sua reserva de mana até o final da fase atual.',
  SEARCH_TWO_BASIC_LANDS:
    'Procure até dois cards de terreno básico no seu grimório e coloque-os no campo de batalha virados.',
  DRAW_3_PUT_2_TOP:
    'Compre cards de vantagem tática para filtrar sua mão.',
  DESTROY_CREATURE_CMC_2_OR_4:
    'Destrua a criatura alvo. Ignora resistência normal (mas marcadores de Escudo ainda protegem!).',
  ATTACK_REVEAL_OPPONENT_TOP_LAND:
    'Ímpeto. Trigger de Ataque: pressiona desde o Turno 1 revelando informação do topo do grimório.',
  VANILLA_KEYWORDS:
    'Voar, Vigilância. Não vira ao atacar e só pode ser bloqueada por criaturas com Voar ou Alcance.',
  PAY_R_PLUS_1_0:
    'Voar. {R}: Shivan Dragon recebe +1/+0 até o final do turno.',
  ARTIFACT_CREATURE_FLYER:
    'Voar. Criatura artefato de custo {0}, ideal para ativar Metalcraft e sinergias de Affinity.',
  EQUIPPED_PLUS_X_0_PER_ARTIFACT:
    'A criatura equipada recebe +1/+0 para cada artefato que você controla.',
  TAP_ADD_CC: '{T}: Adicione {C}{C} à sua reserva de mana.',
  ETB_OR_ATTACK_TUTOR_2_LANDS:
    'Atropelar. Trigger ETB e Ataque: busca terrenos básicos direto para o campo virados.',
  ETB_GRANT_FLASHBACK_GRAVEYARD:
    'Lampejo. Trigger ETB: compra 1 card de vantagem instantânea ao entrar no campo.',
  CDA_CARD_TYPES_IN_GRAVEYARDS:
    'O poder de Tarmogoyf é igual ao número de tipos de card entre todos os cemitérios, e sua resistência é igual a esse número mais 1.',
  COMBAT_DAMAGE_TREASURE_AND_EXILE_PLAY:
    'Ímpeto. Trigger de Dano de Combate: gera {R} de Tesouro e coloca 1 marcador de Carga em Ragavan.',
  METALCRAFT_TAP_ADD_ANY_COLOR:
    'Metalurgia — {T}: Adicione mana se você controlar três ou mais artefatos.',
  SACRIFICE_ADD_THREE_ANY_COLOR:
    'Relíquia de Perim. {T}, Sacrifique Black Lotus: Adicione {R}{R}{R} à sua reserva.',

  // War of the Spark (A Guerra da Centelha) Automatic Triggers & Counters
  WOTS_BOLAS_DRAGON_GOD:
    'Voar. Entra com 4 marcadores de Lealdade. Trigger ETB: drena 2 HP de cada inimigo e compra 1 carta. Trigger de Manutenção: ganha +1 Lealdade e drena 1 HP de cada inimigo.',
  WOTS_GIDEON_BLACKBLADE:
    'Vigilância. Entra com 1 marcador de Escudo (impede a próxima destruição!) e 4 Lealdade. Trigger de Ataque: coloca um marcador +1/+1 em uma criatura atacante.',
  WOTS_LILIANA_DREADHORDE:
    'Planeswalker (Entra com 6 de Lealdade). Sempre que uma criatura que você controla morrer, compre 1 card. +1: Crie uma ficha de Zumbi preta 2/2. -4: Cada jogador sacrifica duas criaturas. -9: Cada oponente sacrifica permanentes excedentes.',
  WOTS_CHANDRA_FIRE_ARTISAN:
    'Ímpeto. Entra com 4 Lealdade. Trigger de Conjuração: toda vez que você conjurar uma Instantânea ou Feitiço, Chandra ganha +1 Lealdade e causa 1 de dano ao inimigo.',
  WOTS_JACE_MYSTERIES:
    'Entra com 4 Lealdade. Trigger ETB: compre 2 cartas. Trigger de Manutenção: ganha +1 Lealdade e filtra 1 carta extra.',
  WOTS_TEZZERET_BRIDGE:
    'Entra com 5 Lealdade. Trigger ETB: causa dano igual ao número de artefatos que você controla (mín. 2) a cada oponente e você ganha essa quantidade de vida.',
  WOTS_DOMRI_ANARCH:
    'Ímpeto. Entra com 3 Lealdade. Trigger ETB: coloca um marcador +1/+1 em cada criatura que você controla.',
  WOTS_DOVIN_CONTROL:
    'Voar. Entra com 1 marcador de Escudo e 5 Lealdade. Trigger ETB: compre 1 carta e ganhe +2 de vida.',
  WOTS_KEFNET_ETERNAL:
    'Voar. Trigger de Conjuração: sempre que você conjurar uma Instantânea ou Feitiço, coloque um marcador +1/+1 em Kefnet.',
  WOTS_BONTU_ETERNAL:
    'Toque Mortífero. Trigger ETB: drena 2 de vida de um oponente e compre 1 carta.',
  WOTS_DREADHORDE_INVASION:
    'Artefato Encantado da Horda. Trigger de Manutenção: perca 1 de vida e Arregimente 1 (invoca ou coloca +1/+1 no seu Exército de Zumbis).',
  WOTS_DREADHORDE_BUTCHER:
    'Ímpeto. Trigger de Dano de Combate: ganha um marcador +1/+1. Trigger de Morte: causa dano igual ao seu poder ao oponente!',
  WOTS_SPARK_DOUBLE:
    'Voar. Entra no campo de batalha com um marcador +1/+1 adicional (cópia aprimorada de centelha).',

  // Popular Staple Cards (Standard / Pauper / Modern / Commander)
  DURESS_DISCARD_NONCREATURE:
    'O oponente alvo revela a mão. Você escolhe um card não-criatura e não-terreno e o descarta.',
  TORCH_DEAL_2_OR_3:
    'Causa 2 de dano à criatura ou alvo escolhido (ou 3 de dano se você controlar um artefato).',
  BITTER_TRIUMPH_DESTROY:
    'Pague 3 pontos de vida: destrua a criatura alvo.',
  DESTROY_TARGET_CREATURE:
    'Destrua a criatura alvo.',
  TAP_ADD_ANY_COLOR:
    '{T}: Adicione um mana de qualquer cor à sua reserva.',
  SHOCK_LAND_BR:
    'Terreno Duplo (Pântano / Montanha). {T}: Adicione {B} ou {R}.',
  SHOCK_LAND_BG:
    'Terreno Duplo (Pântano / Floresta). {T}: Adicione {B} ou {G}.',
  SHOCK_LAND_RG:
    'Terreno Duplo (Montanha / Floresta). {T}: Adicione {R} ou {G}.',
  FAST_LAND_BG:
    'Terreno Duplo (Pântano / Floresta). Entra virado a menos que você controle dois ou menos outros terrenos. {T}: Adicione {B} ou {G}.',
  DAMAGE_3_CREATURE_OR_ARTIFACT:
    'Escolha um — Abrade causa 3 pontos de dano à criatura alvo; ou destrua o artefato alvo.',
  ETB_CREATE_TWO_ZOMBIES:
    'Toque Mortífero. Quando Grave Titan entra no campo de batalha ou ataca, crie duas fichas de criatura preta 2/2 do tipo Zumbi.',
  ETB_DESTROY_ARTIFACT_OR_LAND:
    'Toque Mortífero. Quando Acidic Slime entra no campo de batalha, destrua o artefato, encantamento ou terreno alvo.',
  ETB_GAIN_5_LIFE:
    'Quando Thragtusk entra no campo de batalha, você ganha 5 pontos de vida.',
  ETB_GAIN_7_LIFE:
    'Atropelar. Quando Pelakka Wurm entra no campo de batalha, você ganha 7 pontos de vida.',
};

const TOKEN_KEYWORD_PT: Record<string, string> = {
  flying: 'Voar',
  deathtouch: 'Toque Mortífero',
  lifelink: 'Vínculo com a Vida',
  vigilance: 'Vigilância',
  haste: 'Ímpeto',
  trample: 'Atropelar',
  'first strike': 'Iniciativa',
  'double strike': 'Golpe Duplo',
  reach: 'Alcance',
  menace: 'Ameaça',
  hexproof: 'Resistência a Magias',
  indestructible: 'Indestrutível',
  prowess: 'Destreza',
  defender: 'Defensor',
  legendary: 'Lendária',
};

/** "Ward {2}", "Can't Be Blocked By Power 2 Or Less": keywords with a value of their own. */
function phraseKeyword(keyword: string): string {
  const low = keyword.toLowerCase();
  let m = low.match(/^ward (\{.+\})$/);
  if (m) return `Salvaguarda ${m[1].toUpperCase()}`;
  if ((m = low.match(/^ward—pay (\d+) life$/))) return `Salvaguarda (pagar ${m[1]} de vida)`;
  if ((m = low.match(/^can't be blocked by power (\d+) or (less|greater)$/))) return `não pode ser bloqueada por criaturas com poder ${m[1]} ou ${m[2] === 'less' ? 'menos' : 'mais'}`;
  if ((m = low.match(/^can't be blocked except by (.+)$/))) return `só pode ser bloqueada por criaturas com ${TOKEN_KEYWORD_PT[m[1]] ?? m[1]}`;
  if (low === 'is a creature') return 'é uma criatura agora';
  if (low === 'all colors') return 'tem todas as cores';
  if (low === "can't be blocked by lesser power") return 'não pode ser bloqueada por criaturas com poder menor';
  if (low === 'stays tapped') return 'não desvira na etapa de desvirar';
  if (low === 'must be blocked') return 'precisa ser bloqueada, se possível';
  if (low === 'must attack') return 'ataca a cada combate, se puder';
  if (low === 'lure') return 'toda criatura que puder bloqueá-la precisa bloquear';
  if (low === 'no abilities') return 'as habilidades ativadas dela não podem ser ativadas';
  if (low === "can't attack alone") return 'não pode atacar sozinha';
  if (low === "can't block alone") return 'não pode bloquear sozinha';
  if (/^must block /.test(low)) return 'precisa bloquear a criatura escolhida, se puder';
  if (/^can't block /.test(low)) return 'não pode bloquear a criatura escolhida';
  if ((m = low.match(/^needs (\d) blockers$/))) return `só pode ser bloqueada por ${m[1]} ou mais criaturas`;
  if ((m = low.match(/^needs defender with: (.+)$/))) return `só ataca quem controla ${m[1]}`;
  if ((m = low.match(/^can't be blocked (by|but by): (.+)$/))) return m[1] === 'by' ? `não pode ser bloqueada por ${m[2]}` : `só pode ser bloqueada por ${m[2]}`;
  if (low === "can't be blocked by more than one") return 'não pode ser bloqueada por mais de uma criatura';
  return keyword;
}

export function localizeTokenKeywords(keywords: string[]): string[] {
  return keywords
    .filter((k) => k.toLowerCase() !== 'artifact')
    .map((k) => (k.startsWith(HAS) ? `“${k.slice(HAS.length).replace(/~/g, 'this creature')}”` : undefined) ?? TOKEN_KEYWORD_PT[k.toLowerCase()] ?? phraseKeyword(k));
}

function getTokenRulesText(card: CardDef): string {
  const keywords = localizeTokenKeywords(card.keywords);
  if (card.type === 'LAND') {
    return 'Ficha de terreno. {T}: Adicione um mana de qualquer cor à sua reserva.';
  }
  if (card.type === 'ARTIFACT' && !card.power && !card.toughness) {
    return `Ficha de artefato. ${card.name} entra em campo e pode ser usada como recurso de mana.`;
  }
  const parts = [`Ficha de criatura ${card.power ?? 0}/${card.toughness ?? 0}`];
  if (keywords.length > 0) parts.push(keywords.join(', '));
  return `${parts.join(' — ')}.`;
}

const KEYWORD_PT: Record<string, string> = {
  flying: 'Voar',
  vigilance: 'Vigilância',
  haste: 'Ímpeto',
  trample: 'Atropelar',
  lifelink: 'Vínculo com a vida',
  deathtouch: 'Toque mortífero',
  'first strike': 'Iniciativa',
  'double strike': 'Golpe duplo',
  reach: 'Alcance',
  menace: 'Ameaça',
  hexproof: 'Resistência a magia',
  indestructible: 'Indestrutível',
  defender: 'Defensor',
  legendary: 'Lendária',
  flash: 'Lampejo',
  prowess: 'Destreza',
};

export function getCardRulesText(card: CardDef): string {
  const dynOracle = getDynamicCardOracleText(card.id);
  if (dynOracle) return dynOracle;
  // Canonical Scryfall oracle text is the single source of truth for official
  // cards; the PT-BR rules table is only a fallback for custom/non-official cards.
  const canonicalOracle = getCanonicalOracleText(card.id);
  if (canonicalOracle) return canonicalOracle;
  if (card.id.startsWith('token-') || card.regionTag === 'TOKEN') {
    return getTokenRulesText(card);
  }
  if (card.rulesId === 'VANILLA_KEYWORDS') {
    const names = card.keywords
      .map((k) => KEYWORD_PT[k.toLowerCase().replace(/_/g, ' ')])
      .filter(Boolean);
    return names.join(', ') || 'Criatura sem habilidades.';
  }
  return (
    RULES_TEXT_BY_ID[card.rulesId] ??
    `Efeito de regra (${card.rulesId}). Palavras-chave: ${card.keywords.join(', ') || 'Nenhuma'}.`
  );
}

/**
 * DISPLAY-ONLY localization of the official (English) Oracle text. Never feed
 * this back into engine parsers — they rely on the raw Oracle wording.
 * Currently localizes mana production phrasing: "Add {R}" -> "Adiciona {R}".
 */
export function localizeRulesTextForDisplay(text: string): string {
  return text
    .replace(/\bAdd\s+(?=\{)/g, 'Adiciona ')
    .replace(/Adiciona (\{[^}]+\}) or (\{[^}]+\})/g, 'Adiciona $1 ou $2')
    .replace(/\bWhen (this creature) enters(?: the battlefield)?/g, 'Quando $1 entra em campo')
    .replace(/\bWhenever you cast\b/g, 'Sempre que você conjura');
}
