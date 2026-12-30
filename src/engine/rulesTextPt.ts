import { frontCardId, isAdventureHalf } from './cardFaces';
import { getDynamicCardRecord } from './dynamicCards';

/**
 * Rules text in Portuguese for the catalog cards, one ability per line. Display only:
 * the engine keeps reading the English text. Cards missing here show the printed text.
 */
const SOURCE = `
llanowar-elves|{T}: Adicione {G}.
elvish-mystic|{T}: Adicione {G}.
lightning-bolt|Causa 3 de dano a qualquer alvo.
chain-lightning|Causa 3 de dano a qualquer alvo. Depois, o jogador atingido (ou quem controla a permanente atingida) pode pagar {R}{R} para copiar esta mágica e escolher um novo alvo.
shock|Causa 2 de dano a qualquer alvo.
counterspell|Anule a mágica alvo.
swords-to-plowshares|Exile a criatura alvo. Quem a controla ganha vida igual ao poder dela.
dark-ritual|Adicione {B}{B}{B}.
cultivate|Procure até dois terrenos básicos no seu grimório. Ponha um no campo de batalha virado e o outro na sua mão. Depois embaralhe.
rampant-growth|Procure um terreno básico no seu grimório e ponha-o no campo de batalha virado. Depois embaralhe.
brainstorm|Compre três cartas. Depois ponha duas cartas da sua mão no topo do seu grimório, em qualquer ordem.
fatal-push|Destrua a criatura alvo se ela tiver custo 2 ou menos.//Revolta: se uma permanente sua saiu do campo neste turno, destrua a criatura se ela tiver custo 4 ou menos.
goblin-guide|Ímpeto//Sempre que ataca, o jogador defensor revela a carta do topo do grimório dele. Se for um terreno, vai para a mão dele.
serra-angel|Voar, vigilância
shivan-dragon|Voar//{R}: Recebe +1/+0 até o fim do turno.
ornithopter|Voar
air-elemental|Voar
phantom-monster|Voar
cranial-plating|A criatura equipada recebe +1/+0 para cada artefato que você controla.//{B}{B}: Anexe este equipamento à criatura alvo que você controla.//Equipar {1}
sol-ring|{T}: Adicione {C}{C}.
primeval-titan|Atropelar//Sempre que entra em campo ou ataca, você pode procurar até dois terrenos no seu grimório e pô-los no campo de batalha virados. Depois embaralhe.
snapcaster-mage|Lampejo//Quando entra em campo, uma mágica instantânea ou feitiço alvo no seu cemitério ganha recapitular até o fim do turno: você pode conjurá-la do cemitério pelo custo de mana dela, e depois ela é exilada.
tarmogoyf|O poder é igual ao número de tipos de carta diferentes em todos os cemitérios, e a resistência é esse número mais 1.
ragavan-nimble-pilferer|Sempre que causa dano de combate a um jogador, crie uma ficha de Tesouro e exile a carta do topo do grimório dele. Você pode conjurar essa carta neste turno.//Arremetida {1}{R}: conjurada por este custo, ganha ímpeto e volta para a mão no começo da próxima etapa final.
mox-opal|Metalurgia: só funciona se você controlar três ou mais artefatos.//{T}: Adicione um mana de qualquer cor.
black-lotus-relic|{T}, sacrifique este artefato: Adicione três manas de uma cor à sua escolha.
thalia-guardian|Iniciativa//Mágicas que não são de criatura custam {1} a mais.
banishing-light|Quando entra em campo, exile a permanente alvo de um oponente que não seja terreno, até que Luz Banidora saia de campo.
oblivion-ring|Quando entra em campo, exile outra permanente alvo que não seja terreno.//Quando sai de campo, a carta exilada volta ao campo de batalha sob o controle do dono.
sun-titan-warden|Vigilância//Sempre que entra em campo ou ataca, você pode devolver ao campo uma permanente alvo de custo 3 ou menos do seu cemitério.
path-to-exile|Exile a criatura alvo. Quem a controla pode procurar um terreno básico no grimório e pô-lo no campo de batalha virado.
delver-of-secrets|No começo da sua manutenção, olhe a carta do topo do seu grimório. Você pode revelá-la. Se for mágica instantânea ou feitiço, transforme esta criatura.//Transformada: Voar
ponder-scroll|Olhe as três cartas do topo do seu grimório e devolva-as em qualquer ordem. Você pode embaralhar.//Compre uma carta.
force-of-will-echo|Você pode pagar 1 de vida e exilar uma carta azul da sua mão em vez de pagar o custo desta mágica.//Anule a mágica alvo.
vendilion-clique-scout|Lampejo, voar//Quando entra em campo, olhe a mão do jogador alvo. Você pode escolher uma carta que não seja terreno: ele a põe no fundo do grimório e compra uma carta.
murktide-regent-perim|Escavar (cada carta que você exilar do seu cemitério ao conjurar paga {1})//Voar//Entra em campo com um marcador +1/+1 para cada mágica instantânea ou feitiço exilado desta forma.//Sempre que uma mágica instantânea ou feitiço sai do seu cemitério, recebe um marcador +1/+1.
dark-confidant|No começo da sua manutenção, revele a carta do topo do seu grimório e ponha-a na sua mão. Você perde vida igual ao custo de mana dela.
thoughtseize-echo|O jogador alvo revela a mão. Escolha uma carta que não seja terreno: ele a descarta. Você perde 2 de vida.
duress|O oponente alvo revela a mão. Escolha uma carta que não seja criatura nem terreno: ele a descarta.
vampire-nighthawk|Voar, toque mortífero, vínculo com a vida
sheoldred-apocalypse|Toque mortífero//Sempre que você compra uma carta, ganha 2 de vida.//Sempre que um oponente compra uma carta, ele perde 2 de vida.
gravecrawler-ghoul|Não pode bloquear.//Você pode conjurar esta carta do cemitério enquanto controlar um Zumbi.
monastery-swiftspear|Ímpeto//Destreza (sempre que você conjura uma mágica que não é de criatura, recebe +1/+1 até o fim do turno)
lava-spike|Causa 3 de dano ao jogador ou planeswalker alvo.
eidolon-great-revel|Sempre que um jogador conjura uma mágica de custo 3 ou menos, causa 2 de dano a esse jogador.
fury-incarnation|Golpe duplo//Quando entra em campo, causa 4 de dano dividido como você quiser entre criaturas e planeswalkers alvo.//Evocar: exile uma carta vermelha da sua mão.
birds-of-paradise|Voar//{T}: Adicione um mana de qualquer cor.
questing-beast-perim|Vigilância, toque mortífero, ímpeto//Não pode ser bloqueada por criaturas com poder 2 ou menos.//O dano de combate das suas criaturas não pode ser prevenido.//Sempre que causa dano de combate a um oponente, causa a mesma quantidade a um planeswalker alvo dele.
craterhoof-behemoth|Ímpeto//Quando entra em campo, suas criaturas ganham atropelar e +X/+X até o fim do turno, onde X é o número de criaturas que você controla.
scavenging-ooze|{G}: Exile uma carta alvo de um cemitério. Se for criatura, ponha um marcador +1/+1 nesta criatura e ganhe 1 de vida.
azorius-sky-judge|Suas mágicas brancas custam {1} a menos.//Suas mágicas azuis custam {1} a menos.//As mágicas dos seus oponentes custam {1} a mais.
supreme-decree-azorius|Esta mágica não pode ser anulada.//Anule a mágica alvo que não seja de criatura.
sphinx-revelation-echo|Você ganha X de vida e compra X cartas.
orzhov-pontiff-knight|Sacrifique três criaturas brancas: Exile a criatura alvo.//Sempre que outra criatura preta sua morre, crie uma ficha de Espírito branca 1/1 com voar.
vindicate-decree|Destrua a permanente alvo.
orzhov-vault-angel|Voar//Quando morre, crie uma ficha de Clérigo branca e preta 1/1. Ela pode trazer este Anjo de volta do cemitério: {3}{W}{B}{B}, {T}, sacrificar a ficha.
rakdos-cackler-blade|Desencadear (pode entrar em campo com um marcador +1/+1; não pode bloquear enquanto tiver o marcador)
kolaghan-command-echo|Escolha dois://Devolva a criatura alvo do seu cemitério para a sua mão.//O jogador alvo descarta uma carta.//Destrua o artefato alvo.//Causa 2 de dano a qualquer alvo.
kroxa-flame-titan|Quando entra em campo, sacrifique-o, a menos que tenha escapado.//Sempre que entra em campo ou ataca, cada oponente descarta uma carta. Quem não descartou uma carta que não seja terreno perde 3 de vida.//Escapar {B}{B}{R}{R}, exilando outras cinco cartas do seu cemitério: conjure do cemitério.
simic-growth-spiral|Compre uma carta. Você pode pôr um terreno da sua mão no campo de batalha.
simic-hydroid-krasis|Quando você conjura esta mágica, ganha metade de X de vida e compra metade de X cartas, arredondando para baixo.//Voar, atropelar//Entra em campo com X marcadores +1/+1.
simic-bio-leviathan|Esta mágica não pode ser anulada.//No começo de cada manutenção, crie uma ficha de Serpente azul 3/3.//Sacrifique outra Serpente: Escolha: vire a permanente alvo e desligue as habilidades dela neste turno; ou Koma ganha indestrutível até o fim do turno.
boros-charm-flare|Escolha um://Causa 4 de dano ao jogador ou planeswalker alvo.//Suas permanentes ganham indestrutível até o fim do turno.//A criatura alvo ganha golpe duplo até o fim do turno.
boros-aurelia-vanguard|Voar, vigilância, ímpeto//Na primeira vez que ataca em cada turno, desvire todas as suas criaturas. Depois desta fase, há um combate extra.
boros-lightning-helix|Causa 3 de dano a qualquer alvo e você ganha 3 de vida.
steel-overseer-bot|{T}: Ponha um marcador +1/+1 em cada criatura artefato que você controla.
myr-enforcer-perim|Afinidade por artefatos (custa {1} a menos para cada artefato que você controla)
wurmcoil-engine-perim|Toque mortífero, vínculo com a vida//Quando morre, crie duas fichas de Wurm 3/3: uma com toque mortífero e outra com vínculo com a vida.
aether-vial-scanner|No começo da sua manutenção, você pode pôr um marcador de carga neste artefato.//{T}: Ponha em campo uma criatura da sua mão com custo igual ao número de marcadores de carga.
mana-crypt-relic|No começo da sua manutenção, jogue uma moeda. Se perder, sofra 3 de dano.//{T}: Adicione {C}{C}.
nicol-bolas-dragon-god|Tem todas as habilidades de lealdade dos outros planeswalkers em campo.//+1: Compre uma carta. Cada oponente exila uma carta da mão ou uma permanente dele.//−3: Destrua a criatura ou planeswalker alvo.//−8: Cada oponente sem criatura lendária nem planeswalker perde o jogo.
gideon-blackblade|No seu turno, é também uma criatura 4/4 indestrutível.//No seu turno, previna todo o dano que seria causado a ele.//+1: Até uma outra criatura alvo sua ganha vigilância, vínculo com a vida ou indestrutível até o fim do turno.//−6: Exile a permanente alvo que não seja terreno.
liliana-dreadhorde-general|Sempre que uma criatura sua morre, compre uma carta.//+1: Crie uma ficha de Zumbi preta 2/2.//−4: Cada jogador sacrifica duas criaturas.//−9: Cada oponente escolhe uma permanente de cada tipo e sacrifica o resto.
chandra-fire-artisan|Sempre que ela perde marcadores de lealdade, causa essa quantidade de dano a um oponente ou planeswalker alvo.//+1: Exile a carta do topo do seu grimório. Você pode jogá-la neste turno.//−7: Exile as sete cartas do topo do seu grimório. Você pode jogá-las neste turno.
sf_jace-multiverse-architect|No começo do combate no turno de cada oponente, ele pode pagar {2}. Se não pagar, as criaturas dele não podem atacar os seus Jaces neste turno.//+1: Compre duas cartas e depois coloque uma carta da sua mão no fundo do seu grimório.//−3: Exile outra criatura ou planeswalker alvo que você controla. Revele cartas do topo do seu grimório até revelar uma criatura ou planeswalker. Coloque essa carta no campo de batalha e o resto no fundo do grimório em ordem aleatória.//Jace pode ser o seu comandante.
jace-wielder-of-mysteries|Se você fosse comprar uma carta com o grimório vazio, em vez disso vence o jogo.//+1: O jogador alvo põe duas cartas do topo do grimório no cemitério. Compre uma carta.//−8: Compre sete cartas. Se o seu grimório ficar vazio, você vence o jogo.
tezzeret-master-of-the-bridge|Suas mágicas de criatura e de planeswalker custam {1} a menos para cada artefato que você controla.//+2: Causa X de dano a cada oponente e você ganha X de vida, onde X é o número de artefatos que você controla.//−3: Devolva o artefato alvo do seu cemitério para a sua mão.//−8: Exile as dez cartas do topo do seu grimório e ponha em campo todos os artefatos entre elas.
domri-anarch-of-bolas|Suas criaturas recebem +1/+0.//+1: Adicione {R} ou {G}. Suas mágicas de criatura não podem ser anuladas neste turno.//−2: A criatura alvo sua luta com a criatura alvo de um oponente.
dovin-hand-of-control|Artefatos, mágicas instantâneas e feitiços dos seus oponentes custam {1} a mais.//−1: Até o seu próximo turno, previna todo o dano causado por e a uma permanente alvo de um oponente.
god-eternal-kefnet|Voar//Você pode revelar a primeira carta que comprar em cada turno. Se for mágica instantânea ou feitiço, copie-a: você pode conjurar a cópia por {2} a menos.//Quando morre ou é exilado, você pode pô-lo no grimório do dono como a terceira carta do topo.
god-eternal-bontu|Ameaçar//Quando entra em campo, sacrifique quantas outras permanentes quiser e compre o mesmo número de cartas.//Quando morre ou é exilada, você pode pô-la no grimório do dono como a terceira carta do topo.
dreadhorde-invasion|No começo da sua manutenção, você perde 1 de vida e põe um marcador +1/+1 no seu Exército (se não tiver um, crie antes uma ficha de Exército Zumbi 0/0).//Sempre que uma ficha de Zumbi sua com poder 6 ou mais ataca, ela ganha vínculo com a vida até o fim do turno.
dreadhorde-butcher|Ímpeto//Sempre que causa dano de combate a um jogador ou planeswalker, recebe um marcador +1/+1.//Quando morre, causa dano igual ao poder dele a qualquer alvo.
spark-double|Pode entrar em campo como cópia de uma criatura ou planeswalker seu, com um marcador +1/+1 ou de lealdade a mais e sem ser lendário.
torch-the-tower|Barganha (você pode sacrificar um artefato, encantamento ou ficha ao conjurar)//Causa 2 de dano à criatura ou planeswalker alvo. Se você barganhou, causa 3 e você usa vidência 1.//Se a permanente atingida fosse morrer neste turno, é exilada.
bitter-triumph|Custo adicional: descarte uma carta ou pague 3 de vida.//Destrua a criatura ou planeswalker alvo.
deadly-precision|Custo adicional: pague {4} ou sacrifique um artefato ou criatura.//Destrua a criatura alvo.
springleaf-drum|{T}, vire uma criatura desvirada sua: Adicione um mana de qualquer cor.
blood-crypt|{T}: Adicione {B} ou {R}.//Ao entrar em campo, você pode pagar 2 de vida. Se não pagar, entra virado.
overgrown-tomb|{T}: Adicione {B} ou {G}.//Ao entrar em campo, você pode pagar 2 de vida. Se não pagar, entra virado.
stomping-ground|{T}: Adicione {R} ou {G}.//Ao entrar em campo, você pode pagar 2 de vida. Se não pagar, entra virado.
blooming-marsh|{T}: Adicione {B} ou {G}.//Entra virado, a menos que você controle dois ou menos outros terrenos.
healers-hawk|Voar, vínculo com a vida
adanto-vanguard|Enquanto ataca, recebe +2/+0.//Pague 4 de vida: Ganha indestrutível até o fim do turno.
spirited-companion|Quando entra em campo, compre uma carta.
elvish-visionary|Quando entra em campo, compre uma carta.
inspiring-overseer|Voar//Quando entra em campo, você ganha 1 de vida e compra uma carta.
banisher-priest|Quando entra em campo, exile a criatura alvo de um oponente até que esta criatura saia de campo.
skyclave-apparition|Quando entra em campo, exile até uma permanente alvo de custo 4 ou menos que você não controla, que não seja terreno nem ficha.//Quando sai de campo, o dono da carta exilada cria uma ficha de Ilusão azul X/X, onde X é o custo dela.
pacifism|Encantar criatura//A criatura encantada não pode atacar nem bloquear.
luminous-broodmoth|Voar//Sempre que uma criatura sua sem voar morre, ela volta ao campo de batalha com um marcador de voar.
baneslayer-angel|Voar, iniciativa, vínculo com a vida, proteção contra Demônios e contra Dragões
lyra-dawnbringer|Voar, iniciativa, vínculo com a vida//Seus outros Anjos recebem +1/+1 e têm vínculo com a vida.
spectral-sailor|Lampejo, voar//{3}{U}: Compre uma carta.
opt|Vidência 1 (olhe a carta do topo; você pode pô-la no fundo)//Compre uma carta.
consider|Vigiar 1 (olhe a carta do topo; você pode pô-la no cemitério)//Compre uma carta.
mana-leak|Anule a mágica alvo, a menos que quem a conjurou pague {3}.
negate|Anule a mágica alvo que não seja de criatura.
ledger-shredder|Voar//Sempre que um jogador conjura a segunda mágica dele no turno, compre uma carta e descarte uma carta. Se descartou uma que não é terreno, esta criatura recebe um marcador +1/+1.
cloudkin-seer|Voar//Quando entra em campo, compre uma carta.
brazen-borrower|Lampejo, voar//Só pode bloquear criaturas com voar.//Aventura: devolva a permanente alvo de um oponente que não seja terreno para a mão do dono.
mulldrifter|Voar//Quando entra em campo, compre duas cartas.//Evocar {2}{U}: conjurada por este custo, é sacrificada ao entrar em campo.
consecrated-sphinx|Voar//Sempre que um oponente compra uma carta, você pode comprar duas.
typhoid-rats|Toque mortífero
cut-down|Destrua a criatura alvo cuja soma de poder e resistência seja 5 ou menos.
doom-blade|Destrua a criatura alvo que não seja preta.
go-for-the-throat|Destrua a criatura alvo que não seja artefato.
gifted-aetherborn|Toque mortífero, vínculo com a vida
murder|Destrua a criatura alvo.
phyrexian-rager|Quando entra em campo, você compra uma carta e perde 1 de vida.
nighthawk-scavenger|Voar, toque mortífero, vínculo com a vida//O poder é igual a 1 mais o número de tipos de carta nos cemitérios dos seus oponentes.
murderous-rider|Vínculo com a vida//Quando morre, vai para o fundo do grimório do dono.//Aventura: destrua a criatura ou planeswalker alvo. Você perde 2 de vida.
ravenous-chupacabra|Quando entra em campo, destrua a criatura alvo de um oponente.
shriekmaw|Medo (só pode ser bloqueada por criaturas pretas ou artefato)//Quando entra em campo, destrua a criatura alvo que não seja preta nem artefato.//Evocar {1}{B}: conjurada por este custo, é sacrificada ao entrar em campo.
grave-titan|Toque mortífero//Sempre que entra em campo ou ataca, crie duas fichas de Zumbi pretas 2/2.
play-with-fire|Causa 2 de dano a qualquer alvo. Se atingiu um jogador, use vidência 1 (olhe a carta do topo; você pode pô-la no fundo).
abrade|Escolha um://Causa 3 de dano à criatura alvo.//Destrua o artefato alvo.
young-pyromancer|Sempre que você conjura uma mágica instantânea ou feitiço, crie uma ficha de Elemental vermelha 1/1.
earthshaker-khenra|Ímpeto//Quando entra em campo, a criatura alvo com poder menor ou igual ao desta não pode bloquear neste turno.//Eternizar {4}{R}{R}: exile esta carta do cemitério e crie uma cópia dela que é um Zumbi preto 4/4.
keldon-marauders|Desvanecer 2 (entra com dois marcadores de tempo, perde um no começo da sua manutenção e é sacrificada no último)//Quando entra em campo ou sai de campo, causa 1 de dano ao jogador ou planeswalker alvo.
bonecrusher-giant|Sempre que vira alvo de uma mágica, causa 2 de dano a quem a conjurou.//Aventura: o dano não pode ser prevenido neste turno. Causa 2 de dano a qualquer alvo.
flametongue-kavu|Quando entra em campo, causa 4 de dano à criatura alvo.
hellrider|Ímpeto//Sempre que uma criatura sua ataca, causa 1 de dano ao jogador ou planeswalker atacado.
glorybringer|Voar, ímpeto//Você pode exauri-lo ao atacar: ele causa 4 de dano à criatura alvo de um oponente que não seja Dragão, mas não desvira na sua próxima etapa de desvirar.
goldspan-dragon|Voar, ímpeto//Sempre que ataca ou vira alvo de uma mágica, crie uma ficha de Tesouro.//Seus Tesouros adicionam dois manas de uma cor à sua escolha em vez de um.
inferno-titan|{R}: Recebe +1/+0 até o fim do turno.//Sempre que entra em campo ou ataca, causa 3 de dano dividido como você quiser entre até três alvos.
rabid-bite|A criatura alvo sua causa dano igual ao poder dela à criatura alvo que você não controla.
reclamation-sage|Quando entra em campo, você pode destruir o artefato ou encantamento alvo.
lovestruck-beast|Só pode atacar se você controlar uma criatura 1/1.//Aventura: crie uma ficha de Humano branca 1/1.
steel-leaf-champion|Não pode ser bloqueado por criaturas com poder 2 ou menos.
tireless-tracker|Sempre que um terreno entra em campo sob seu controle, crie uma ficha de Pista ({2}, sacrificar a Pista: compre uma carta).//Sempre que você sacrifica uma Pista, recebe um marcador +1/+1.
acidic-slime|Toque mortífero//Quando entra em campo, destrua o artefato, encantamento ou terreno alvo.
thragtusk|Quando entra em campo, você ganha 5 de vida.//Quando sai de campo, crie uma ficha de Besta verde 3/3.
elder-gargaroth|Alcance, vigilância, atropelar//Sempre que ataca ou bloqueia, escolha um: crie uma ficha de Besta verde 3/3; ganhe 3 de vida; ou compre uma carta.
pelakka-wurm|Atropelar//Quando entra em campo, você ganha 7 de vida.//Quando morre, compre uma carta.
giant-spider|Alcance
`;

const RULES_PT: ReadonlyMap<string, string[]> = new Map(
  SOURCE.trim()
    .split('\n')
    .map((row) => {
      const bar = row.indexOf('|');
      return [row.slice(0, bar), row.slice(bar + 1).split('//')] as const;
    })
);

const KEYWORD_PT: Record<string, string> = {
  flying: 'voar',
  reach: 'alcance',
  trample: 'atropelar',
  'first strike': 'iniciativa',
  'double strike': 'golpe duplo',
  vigilance: 'vigilância',
  deathtouch: 'toque mortífero',
  lifelink: 'vínculo com a vida',
  haste: 'ímpeto',
  menace: 'ameaçar',
  hexproof: 'resistência a magia',
  indestructible: 'indestrutível',
  flash: 'lampejo',
  defender: 'defensor',
  prowess: 'destreza',
  shroud: 'manto',
  fear: 'medo',
};

/** "Flying, haste (reminder)" becomes "Voar, ímpeto". Anything else returns null. */
export function translateKeywordLine(line: string): string | null {
  const words = line
    .replace(/\([^)]*\)/g, '')
    .split(',')
    .map((w) => KEYWORD_PT[w.trim().toLowerCase()]);
  if (words.length === 0 || words.some((w) => !w)) return null;
  const text = words.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The front of a two-sided card; both halves of any other, the Adventure one with its label. */
function dynamicLines(cardId: string): string[] | undefined {
  const record = getDynamicCardRecord(cardId);
  if (!record?.textPt) return undefined;
  const [front, other] = record.textPt.split('\n//\n');
  if (!other || record.back) return front.split('\n').filter(Boolean);
  const label = /adventure/i.test(record.typeLine) ? 'Aventura: ' : '';
  return [...front.split('\n'), ...other.split('\n').map((l) => label + l)].filter((l) => l && l !== label);
}

/** True when the Portuguese text is ours, not an official printing. */
export const isRulesTextAuto = (cardId: string): boolean => !RULES_PT.has(frontCardId(cardId)) && Boolean(getDynamicCardRecord(cardId)?.textAuto);

export function getRulesLinesPt(cardId: string): string[] | undefined {
  const lines = RULES_PT.get(frontCardId(cardId)) ?? dynamicLines(cardId);
  if (!isAdventureHalf(cardId)) return lines;
  if (!RULES_PT.has(frontCardId(cardId))) return lines;
  const half = lines?.filter((line) => line.startsWith('Aventura: ')).map((line) => line.slice(10));
  return half?.length ? half.map((line) => line.charAt(0).toUpperCase() + line.slice(1)) : undefined;
}

/** Ids with a translation, for the consistency test. */
export const RULES_PT_IDS: ReadonlyArray<string> = [...RULES_PT.keys()];
