export type KeywordIconId =
  | 'FLYING'
  | 'REACH'
  | 'TRAMPLE'
  | 'FIRST_STRIKE'
  | 'VIGILANCE'
  | 'DEATHTOUCH'
  | 'LIFELINK'
  | 'HASTE'
  | 'FLASH'
  | 'PROWESS'
  | 'INDESTRUCTIBLE'
  | 'MENACE'
  | 'HEXPROOF'
  | 'SHIELD'
  | 'AMASS'
  | 'DEFENDER';

export interface KeywordGlossaryEntry {
  id: KeywordIconId;
  labelPt: string;
  descriptionPt: string;
}

const KEYWORD_DEFINITIONS: Record<KeywordIconId, KeywordGlossaryEntry> = {
  FLYING: {
    id: 'FLYING',
    labelPt: 'Voar',
    descriptionPt:
      'Esta criatura só pode ser bloqueada por criaturas com voar ou alcance.',
  },
  REACH: {
    id: 'REACH',
    labelPt: 'Alcance',
    descriptionPt: 'Uma criatura com alcance pode bloquear criaturas com voar.',
  },
  TRAMPLE: {
    id: 'TRAMPLE',
    labelPt: 'Atropelar',
    descriptionPt:
      'Esta criatura pode causar seu dano de combate excedente ao jogador ou planeswalker que estiver atacando.',
  },
  FIRST_STRIKE: {
    id: 'FIRST_STRIKE',
    labelPt: 'Iniciativa',
    descriptionPt:
      'Esta criatura causa dano de combate antes de criaturas sem iniciativa.',
  },
  VIGILANCE: {
    id: 'VIGILANCE',
    labelPt: 'Vigilância',
    descriptionPt: 'Atacar não faz com que esta criatura seja virada.',
  },
  DEATHTOUCH: {
    id: 'DEATHTOUCH',
    labelPt: 'Toque Mortífero',
    descriptionPt:
      'Qualquer quantidade de dano que esta criatura causar a outra criatura é suficiente para destruí-la.',
  },
  LIFELINK: {
    id: 'LIFELINK',
    labelPt: 'Vínculo com a Vida',
    descriptionPt:
      'O dano causado por esta criatura também faz você ganhar aquela mesma quantidade de pontos de vida.',
  },
  HASTE: {
    id: 'HASTE',
    labelPt: 'Ímpeto',
    descriptionPt:
      'Esta criatura pode atacar e ativar habilidades de virar assim que entra no campo de batalha.',
  },
  FLASH: {
    id: 'FLASH',
    labelPt: 'Lampejo',
    descriptionPt:
      'Você pode conjurar esta mágica a qualquer momento em que puder conjurar uma mágica instantânea.',
  },
  PROWESS: {
    id: 'PROWESS',
    labelPt: 'Destreza',
    descriptionPt:
      'Toda vez que você conjurar uma mágica que não seja de criatura, esta criatura recebe +1/+1 até o final do turno.',
  },
  INDESTRUCTIBLE: {
    id: 'INDESTRUCTIBLE',
    labelPt: 'Indestrutível',
    descriptionPt:
      'Efeitos de destruição e dano letal não destroem esta permanente.',
  },
  MENACE: {
    id: 'MENACE',
    labelPt: 'Ameaçar',
    descriptionPt:
      'Esta criatura só pode ser bloqueada por duas ou mais criaturas.',
  },
  HEXPROOF: {
    id: 'HEXPROOF',
    labelPt: 'Resistência a Magia',
    descriptionPt:
      'Esta permanente não pode ser alvo de mágicas ou habilidades que seus oponentes controlam.',
  },
  SHIELD: {
    id: 'SHIELD',
    labelPt: 'Marcador de Escudo',
    descriptionPt:
      'Se esta permanente fosse ser destruída ou sofrer dano, em vez disso remova um marcador de escudo dela.',
  },
  AMASS: {
    id: 'AMASS',
    labelPt: 'Arregimentar',
    descriptionPt:
      'Coloque marcadores +1/+1 em um Exército que você controla (ou crie um Exército Zumbi primeiro).',
  },
  DEFENDER: {
    id: 'DEFENDER',
    labelPt: 'Defensor',
    descriptionPt: 'Esta criatura não pode atacar.',
  },
};

const ALIAS_MAP: Record<string, KeywordIconId> = {
  flying: 'FLYING',
  voar: 'FLYING',
  reach: 'REACH',
  alcance: 'REACH',
  trample: 'TRAMPLE',
  atropelar: 'TRAMPLE',
  'first strike': 'FIRST_STRIKE',
  iniciativa: 'FIRST_STRIKE',
  vigilance: 'VIGILANCE',
  vigilância: 'VIGILANCE',
  vigilancia: 'VIGILANCE',
  deathtouch: 'DEATHTOUCH',
  'toque mortífero': 'DEATHTOUCH',
  'toque mortifero': 'DEATHTOUCH',
  lifelink: 'LIFELINK',
  'vínculo com a vida': 'LIFELINK',
  'vinculo com a vida': 'LIFELINK',
  haste: 'HASTE',
  ímpeto: 'HASTE',
  impeto: 'HASTE',
  flash: 'FLASH',
  lampejo: 'FLASH',
  prowess: 'PROWESS',
  destreza: 'PROWESS',
  indestructible: 'INDESTRUCTIBLE',
  indestrutível: 'INDESTRUCTIBLE',
  indestrutivel: 'INDESTRUCTIBLE',
  menace: 'MENACE',
  ameaçar: 'MENACE',
  ameacar: 'MENACE',
  hexproof: 'HEXPROOF',
  'resistência a magia': 'HEXPROOF',
  shield: 'SHIELD',
  escudo: 'SHIELD',
  amass: 'AMASS',
  arregimentar: 'AMASS',
  defender: 'DEFENDER',
  defensor: 'DEFENDER',
};

export function resolveCardKeywordEntries(
  keywords: string[],
  options?: { hasShieldCounter?: boolean; rulesId?: string }
): KeywordGlossaryEntry[] {
  const seen = new Set<KeywordIconId>();
  const out: KeywordGlossaryEntry[] = [];

  for (const raw of keywords) {
    const id = ALIAS_MAP[raw.trim().toLowerCase()];
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(KEYWORD_DEFINITIONS[id]);
    }
  }

  if (options?.hasShieldCounter && !seen.has('SHIELD')) {
    seen.add('SHIELD');
    out.push(KEYWORD_DEFINITIONS.SHIELD);
  }

  if (
    (options?.rulesId === 'WOTS_DREADHORDE_INVASION' ||
      options?.rulesId === 'WOTS_LILIANA_DREADHORDE') &&
    !seen.has('AMASS')
  ) {
    seen.add('AMASS');
    out.push(KEYWORD_DEFINITIONS.AMASS);
  }

  return out;
}
