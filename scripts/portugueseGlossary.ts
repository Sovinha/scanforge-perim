/** Words that no Portuguese printing has. Names of mechanics that only exist in English stay in English, as the card shows them. */
export const NEW_TYPES: Record<string, string> = {
  Robot: 'Robô', Hero: 'Herói', Villain: 'Vilão', Alien: 'Alienígena', Spacecraft: 'Espaçonave', Officer: 'Oficial', Cadet: 'Cadete', Ensign: 'Alferes',
  Klingon: 'Klingon', Borg: 'Borg', Romulan: 'Romulano', Vulcan: 'Vulcano', Synth: 'Sintético', Dalek: 'Dalek', Cyberman: 'Cyberman', Moogle: 'Mogri', Clown: 'Palhaço',
  Mutant: 'Mutante', Hound: 'Cão', Dog: 'Cão', Planet: 'Planeta', Captain: 'Capitão', Flagbearer: 'Porta-estandarte', Doctor: 'Doutor',
};

export const GLOSSARY: Record<string, string> = {
  perpetually: 'perpetuamente', conjure: 'materialize', conjures: 'materializa', seek: 'busque', seeks: 'busca', boon: 'dádiva', 'one-time': 'de uso único',
  intensity: 'intensidade', intensify: 'intensifique', intensifies: 'intensifica', duplicate: 'duplicata', duplicates: 'duplicatas', spellbook: 'livro de mágicas',
  incorporates: 'incorpora', specialize: 'especialize', prepared: 'preparada', 'becomes prepared': 'torna-se preparada', 'enters prepared': 'entra preparada',
  'turned': 'virado', "turn's": 'do turno', draft: 'drafte', drafted: 'draftou', drafts: 'drafta', sticker: 'adesivo', stickers: 'adesivos', stickered: 'com adesivo',
  attackers: 'atacantes', declared: 'declarados', team: 'equipe', "team's": 'da equipe', size: 'tamanho', door: 'porta', doors: 'portas', 'this door': 'esta porta', tied: 'empatados',
  gift: 'presente', promised: 'prometido', companion: 'companheiro', controllers: 'controladores', flip: 'jogue', flips: 'joga', select: 'selecione',
  her: 'dela', his: 'dele', he: 'ele', "he's": 'ele é', me: 'mim', my: 'meu', 'six-sided': 'de seis lados', convert: 'converta', converts: 'converte', common: 'comum',
  "hasn't": 'não tiver', "couldn't": 'não poderia', "didn't": 'não', cleanup: 'limpeza', plan: 'plano', plans: 'planos', prismatic: 'prismático', produce: 'produzir', resolved: 'resolvida',
  fully: 'totalmente', open: 'abra', opens: 'abre', text: 'texto', tide: 'maré', exchange: 'troque', "land's": 'do terreno', true: 'verdadeiro', bid: 'lance', bidding: 'lances', bidder: 'ofertante',
  ante: 'aposta', faces: 'faces', fade: 'desvanecimento', booster: 'booster', pack: 'pacote', replacing: 'substituindo', zone: 'zona', activation: 'ativação', activations: 'ativações',
  high: 'alto', word: 'palavra', words: 'palavras', move: 'mova', moves: 'move', right: 'direita', left: 'esquerda', recruit: 'recrute', command: 'comando', legend: 'lenda', rule: 'regra', apply: 'aplique',
  fourth: 'quarta', haunts: 'assombra', plague: 'praga', art: 'arte', symbols: 'símbolos', symbol: 'símbolo', offer: 'oferta', quality: 'qualidade', forever: 'para sempre', having: 'tendo',
  fungus: 'fungo', split: 'divida', repeat: 'repita', how: 'como', start: 'comece', council: 'conselho', dream: 'sonho', offering: 'oferenda', rolled: 'rolado', rolls: 'rola', roll: 'role', followed: 'seguidas',
  continuously: 'continuamente', stack: 'pilha', modes: 'modos', mode: 'modo', guessed: 'adivinhou', guesses: 'adivinha', guess: 'adivinhe', healing: 'cura', delay: 'atraso', death: 'morte', wind: 'vento',
  scream: 'grito', whichever: 'o que', mire: 'lodo', "ability's": 'da habilidade', unique: 'único', worth: 'no valor de', above: 'acima', visit: 'visite', visited: 'visitou', lightning: 'relâmpago', breath: 'sopro',
  fire: 'fogo', chorus: 'coro', expansion: 'expansão', magnet: 'ímã', regenerates: 'se regenera', else: 'mais', direction: 'direção', blessing: 'bênção', pain: 'dor', battle: 'batalha', cry: 'grito', peace: 'paz',
  prevalent: 'predominante', ownership: 'posse', topmost: 'do topo', infection: 'infecção', sacrificing: 'sacrificar', including: 'incluindo', memory: 'memória', whether: 'se', wins: 'vence', won: 'venceu',
  numbers: 'números', either: 'um dos', results: 'resultados', result: 'resultado', pressure: 'pressão', nonsnow: 'não da neve', originally: 'originalmente', printed: 'impresso', sector: 'setor', nonblue: 'não azul',
  intervention: 'intervenção', come: 'venha', comes: 'vem', pool: 'reserva', over: 'sobre', unless: 'a menos que', choosing: 'escolher', part: 'parte', activating: 'ativar', support: 'apoie', wrong: 'errado', ends: 'termina',
  stands: 'permanece', simultaneously: 'simultaneamente', max: 'máxima', unlocked: 'destrancada', longer: 'mais', wreck: 'destroço', sleep: 'sono', shell: 'casca', contract: 'contrato', elixir: 'elixir', mine: 'mina',
  yours: 'seu', ingredient: 'ingrediente', credit: 'crédito', hourglass: 'ampulheta', depletion: 'esgotamento', speed: 'velocidade', process: 'processe', disappear: 'desaparecer', 'instances': 'ocorrências', instance: 'ocorrência',
  "planeswalker's": 'do planeswalker', "enchantment's": 'do encantamento', "equipment's": 'do equipamento', "token's": 'da ficha', "artifact's": 'do artefato', hatchling: 'filhote', pin: 'alfinete', fuse: 'pavio', currency: 'moeda',
  offspring: 'cria', 'start your engines': 'liguem seus motores', 'starting intensity': 'intensidade inicial', unlock: 'destrancar', 'unlock this door': 'destrancar esta porta', plainswalk: 'travessia de planícies', plainscycling: 'reciclar planície',
  'gain control': 'ganhe o controle', otherwise: 'caso contrário', evenly: 'igualmente', assemble: 'monte', perform: 'execute', playing: 'jogar', vowels: 'vogais', letters: 'letras', letter: 'letra', travel: 'viagem', begun: 'começou',
};

/** Mechanics and other proper terms without a Portuguese name. */
export const KEEP = new Set(
  ('station warp blight blights blighted earthbend airbend waterbend firebending earthbending airbending waterbending teamwork empower mayhem sneak harness harnessed exhaust power-up vivid eerie infusion opus repartee ' +
    'increment paradigm converge flurry renew mobilize harmonize endure endures behold beheld freerunning job select void warped heist assimilate assimilated expend expends forage valiant saddle saddles web-slinging tiered ' +
    'rad ki banding rampage heartwood horsemanship contraption contraptions gorm tardis kinship bobbleheads mox storied specialize conspire monstrosity freerunning cycling landcycling clash clashes').split(' ')
);
