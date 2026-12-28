/**
 * Story codex: what a player needs to know to enjoy a chapter without having
 * followed twenty years of Magic lore. Texts stop before the events of the
 * chapters in which each character shows up, so reading them spoils nothing.
 */

export interface StoryTerm {
  term: string;
  text: string;
}

export interface StoryEraCodex {
  /** Where the world stands when the era opens. */
  opening: string;
  terms: StoryTerm[];
}

export const STORY_ERA_CODEX: Record<string, StoryEraCodex> = {
  'exp-antiquities-1994': {
    opening:
      'Dominária ainda não conhece Planeswalkers famosos nem grandes guerras mágicas. No continente de Terisiare, reinos disputam as ruínas dos thran, um povo de artífices que desapareceu há milhares de anos. Dois irmãos órfãos chegam ao acampamento da arqueóloga Tocasia para aprender a escavar.',
    terms: [
      { term: 'Thran', text: 'Civilização antiga que construiu máquinas movidas por pedras de poder. Sumiu sem deixar explicação, só ruínas.' },
      { term: 'Pedras de Koilos', text: 'Uma pedra thran partida ao meio. A metade de Urza fortalece criaturas e máquinas; a de Mishra as enfraquece.' },
      { term: 'Phyrexia', text: 'Um mundo de camadas metálicas onde carne é vista como defeito. Foi trancado longe de Dominária, até alguém mexer no selo.' },
      { term: 'Fallaji', text: 'Tribos nômades do deserto de Terisiare, unidas sob um líder chamado Qadir.' },
      { term: 'Sylex', text: 'Uma tigela de cobre coberta de inscrições. Usada por quem entende a magia da terra, acaba com qualquer guerra e com quase todo o resto.' },
    ],
  },
  'exp-weatherlight-1997': {
    opening:
      'Milhares de anos depois da Guerra dos Irmãos, Urza ainda se prepara para o retorno de Phyrexia. Ele juntou artefatos, linhagens e um navio capaz de cruzar planos. Agora a capitã desse navio foi sequestrada, e a tripulação precisa decidir se entra em território inimigo.',
    terms: [
      { term: 'Bons Ventos', text: 'O navio Weatherlight, que viaja entre planos. É uma das peças do plano de Urza.' },
      { term: 'O Legado', text: 'Coleção de artefatos espalhados por Urza. Separados são curiosidades; juntos formam uma arma.' },
      { term: 'Rath', text: 'Plano artificial feito de pedra-fluxo, que cresce até poder se sobrepor a Dominária e despejar um exército nela.' },
      { term: 'Evincar', text: 'O governador de Rath, escolhido por Phyrexia.' },
      { term: 'Coalizão', text: 'A aliança de reinos rivais de Dominária contra a invasão. O símbolo dela reúne as cinco cores de mana.' },
    ],
  },
  'exp-mending-2003': {
    opening:
      'Phyrexia caiu, mas as guerras deixaram rachaduras no tempo. Enquanto isso, outros planos vivem as próprias crises: um mundo de metal vigiado por um guardião enlouquecido, uma guerra entre mortais e espíritos e uma cidade sem fim onde a lei mágica começa a falhar.',
    terms: [
      { term: 'Centelha', text: 'O dom raro que permite a alguém viajar entre planos. Antes da Emenda, também dava poder quase divino e imortalidade.' },
      { term: 'Óleo reluzente', text: 'O líquido que carrega Phyrexia. Uma gota basta para corromper um mundo inteiro, sem pressa.' },
      { term: 'Kami', text: 'Os espíritos de Kamigawa. Cada coisa do mundo tem o seu, do rio à montanha.' },
      { term: 'Pacto das Guildas', text: 'Feitiço que obriga as dez guildas de Ravnica a conviver, cada uma com um papel na cidade.' },
      { term: 'Fendas temporais', text: 'Feridas abertas em Dominária por desastres antigos. Por elas escapam mana, épocas e pessoas do passado.' },
    ],
  },
  'exp-eldrazi-phyrexia-2008': {
    opening:
      'Depois da Emenda, Planeswalkers envelhecem, sangram e morrem. Nicol Bolas, que já foi um deus, não aceita essa perda e mexe peças em vários planos para recuperar o que tinha. Cada mundo que ele toca fica mais perto de quebrar.',
    terms: [
      { term: 'Fragmentos de Alara', text: 'Cinco mundos que um dia foram um só: Bant, Esper, Grixis, Jund e Naya. Cada um cresceu sem duas das cores de mana.' },
      { term: 'Maelstrom', text: 'A tempestade de energia que nasce onde os cinco fragmentos voltam a se encontrar.' },
      { term: 'Eldrazi', text: 'Criaturas das Eternidades Cegas, o vazio entre planos. Não odeiam ninguém: apenas consomem mundos.' },
      { term: 'Hedros', text: 'Pedras gigantes flutuantes de Zendikar. Parecem ruínas, mas formam a prisão dos Eldrazi.' },
      { term: 'Helvault', text: 'Um monólito de prata em Innistrad onde o arcanjo Avacyn prendia os demônios que não podia destruir.' },
    ],
  },
  'exp-gatewatch-2015': {
    opening:
      'Os Eldrazi estão soltos em Zendikar e nenhum Planeswalker sozinho dá conta deles. Pela primeira vez, alguns decidem trabalhar juntos e prometem proteger mundos que nem são os seus. Eles ainda não sabem quem está por trás de cada crise.',
    terms: [
      { term: 'Sentinelas', text: 'O grupo formado por Gideon, Jace, Chandra e Nissa. Cada membro faz um juramento em voz alta ao entrar.' },
      { term: 'Linhas ley', text: 'Os caminhos por onde a mana corre dentro de um plano. Nissa consegue senti-las e desenhar com elas.' },
      { term: 'Éter', text: 'A energia que alimenta as invenções de Kaladesh. Quem controla o éter controla a cidade.' },
      { term: 'Ponte Planar', text: 'Um portal que transporta objetos entre planos. Seres vivos não sobrevivem à travessia, mas quem já morreu não se importa.' },
      { term: 'Lazotep', text: 'Mineral azul de Amonkhet usado para revestir os mortos escolhidos e transformá-los nos Eternos.' },
    ],
  },
  'exp-war-of-the-spark': {
    opening:
      'Bolas passou anos juntando as peças: a Ponte Planar de Kaladesh, o exército morto de Amonkhet, o contrato que prende Liliana e aliados no comando de guildas de Ravnica. Um farol acaba de chamar Planeswalkers de todo o Multiverso para a mesma cidade.',
    terms: [
      { term: 'Farol Interplanar', text: 'Um sinal que chega a todo Planeswalker, em qualquer plano. Foi construído como pedido de socorro e virou isca.' },
      { term: 'Sol Imortal', text: 'Artefato que impede Planeswalkers de deixar o plano. Com ele ligado, Ravnica é uma gaiola.' },
      { term: 'Horda Medonha', text: 'O exército dos Eternos de Amonkhet. Um toque deles arranca a Centelha de um Planeswalker e o mata.' },
      { term: 'Feitiço dos Anciões', text: 'O ritual com que Bolas recolhe as Centelhas arrancadas e soma ao próprio poder.' },
      { term: 'Lâmina Negra', text: 'Espada que já matou um dragão ancião. Gideon aposta que ela serve para mais um.' },
    ],
  },
  'exp-march-of-machine': {
    opening:
      'Elesh Norn unificou Nova Phyrexia e plantou uma árvore cujos galhos alcançam todos os planos. O grupo enviado para impedir isso falhou, e vários heróis voltaram transformados. A invasão começa em todos os lugares no mesmo dia.',
    terms: [
      { term: 'Rompe-Reinos', text: 'Realmbreaker, a Árvore da Invasão. Cresceu de uma semente da Árvore do Mundo de Kaldheim.' },
      { term: 'Pretores', text: 'Os cinco líderes de Nova Phyrexia, um por cor. Concordam sobre a perfeição e discordam sobre todo o resto.' },
      { term: 'Compleição', text: 'O processo que troca carne e vontade por metal e obediência a Phyrexia.' },
      { term: 'Zhalfir', text: 'O reino natal de Teferi, que ele tirou do tempo para proteger da invasão antiga e nunca conseguiu trazer de volta.' },
      { term: 'Halo', text: 'Essência angelical de Nova Capenna. É uma das poucas coisas que o óleo de Phyrexia não corrompe.' },
    ],
  },
  'exp-reality-fracture-2026': {
    opening:
      'Phyrexia foi vencida, mas a árvore deixou passagens abertas entre os planos. Quase todos os Planeswalkers perderam a Centelha, e gente comum agora atravessa mundos a pé. Comércio, fuga e monstros usam os mesmos caminhos.',
    terms: [
      { term: 'Caminhos dos Presságios', text: 'Os Omenpaths: passagens entre planos que qualquer pessoa pode cruzar. Abrem e fecham sem aviso.' },
      { term: 'A Casa', text: 'Duskmourn, um plano inteiro engolido por uma mansão que cresce e se alimenta de medo.' },
      { term: 'Tempestades dracônicas', text: 'Fenômenos de Tarkir de onde nascem dragões. Depois da invasão, ficaram violentas e fora de controle.' },
      { term: 'Loot', text: 'Criatura jovem e rara que enxerga o traçado dos Caminhos dos Presságios. Muita gente quer esse mapa.' },
      { term: 'Eclipse de Lorwyn', text: 'Lorwyn vive em dia constante e Shadowmoor em noite constante. O eclipse mistura os dois no mesmo lugar.' },
    ],
  },
  'exp-universes-beyond-2025': {
    opening:
      'Fora da linha do tempo principal, o scanner de Perim começa a captar ecos de mundos que não pertencem ao Multiverso de Magic. Cada fenda traz um vilão e as regras do lugar de onde ele veio.',
    terms: [
      { term: 'Universes Beyond', text: 'A linha de Magic que adapta outros universos em cartas. As histórias deles não mexem na cronologia de Magic.' },
      { term: 'Um Anel', text: 'O anel em que Sauron guardou parte do próprio poder. Quem o usa ganha força e perde a vontade aos poucos.' },
      { term: 'Nazgûl', text: 'Nove reis humanos escravizados pelos anéis que aceitaram. O Rei-Bruxo comanda os outros oito.' },
      { term: 'Radiação', text: 'Nas cartas de Fallout, contadores de radiação tiram cartas do grimório e pontos de vida a cada turno.' },
      { term: 'Fluxo Vital', text: 'Em Final Fantasy VII, a energia que corre dentro do planeta e carrega a memória de quem já viveu.' },
    ],
  },
};

/** Who each story character is, keyed by character id. */
export const STORY_CHARACTER_BIO: Record<string, string> = {
  // A Guerra dos Irmãos
  'ant-mishra':
    'O irmão mais novo. Impulsivo, carismático e cansado de ficar à sombra de Urza. Aprende no deserto o que as ruínas não ensinam: como fazer pessoas seguirem você.',
  'ant-urza':
    'O irmão mais velho por uma questão de meses. Metódico e distante, entende máquinas melhor do que entende gente. Quase todo erro da vida dele começa com a certeza de estar certo.',
  'ant-tawnos':
    'Fabricante de brinquedos que virou aprendiz de Urza em Yotia. É o lado humano da oficina: cria autômatos com o mesmo cuidado com que fazia bonecos para crianças.',
  'ant-ashnod':
    'Aprendiz e braço direito de Mishra. Trata seres vivos como matéria-prima e chama isso de pesquisa. Curiosamente, tem um respeito antigo por Tawnos, do outro lado da guerra.',
  'ant-titania':
    'A voz da ilha de Argoth. Protege a última floresta intacta do continente e não faz diferença entre os irmãos: para ela, os dois são lenhadores.',

  // Weatherlight
  'wlt-volrath':
    'Governador de Rath, que muda de forma quando quer. Antes disso foi Vuel, irmão de criação de Gerrard, e nunca perdoou a infância que tiveram.',
  'wlt-ertai':
    'Mago prodígio de Tolaria, com ego maior que o talento. Ficou para trás em Rath abrindo o portal para o navio escapar. Ninguém voltou para buscá-lo, e Phyrexia notou.',
  'wlt-tsabo':
    'General phyrexiana com corpo de aranha de metal. Coleciona rendições e gosta de conhecer a mente de cada comandante que derrota.',
  'wlt-crovax':
    'Já foi tripulante do Bons Ventos. Perdeu a família e o anjo que o protegia, herdou uma maldição de vampiro e aceitou o trono de Rath.',
  'wlt-multani':
    'O espírito da floresta de Yavimaya, feito de raízes e folhas. Ensinou a tripulação do Bons Ventos e agora luta com cada árvore da ilha.',
  'wlt-urza':
    'Quatro mil anos depois da guerra com o irmão, é um Planeswalker que só pensa em destruir Phyrexia. Para isso já sacrificou alunos, amigos e povos inteiros.',
  'wlt-yawgmoth':
    'Foi um médico thran exilado por seus métodos. Encontrou Phyrexia, moldou-a e virou seu deus. Planeja voltar a Dominária há nove mil anos.',
  'wlt-gerrard':
    'Herdeiro criado para comandar a guerra contra Phyrexia, embora ninguém tenha perguntado se ele queria. Fugiu do navio uma vez. Desta vez ficou.',

  // Novos Planos
  'mnd-memnarch':
    'Foi feito por Karn para cuidar de Mirrodin. Uma gota de óleo que limpou do chão mudou seus pensamentos, e agora ele quer uma Centelha como a do criador.',
  'mnd-konda':
    'Senhor da maior fortaleza de Kamigawa. Roubou parte do maior dos espíritos para nunca morrer. Conseguiu, e o resto do plano pagou por isso.',
  'mnd-szadek':
    'Vampiro fundador da Casa Dimir, a guilda que oficialmente não existe. O Pacto das Guildas o obriga a ser inimigo da cidade, e ele leva o papel a sério.',
  'mnd-savra':
    'Sacerdotisa elfa que quer reinar sobre os Golgari. Aceitou ajuda de alguém que nunca cobra barato.',
  'mnd-agrus-kos':
    'Policial veterano da Legião Boros, perto da aposentadoria e sem paciência para política. Segue uma pista até o fim, mesmo quando mandam parar.',
  'mnd-bolas-old':
    'Um dos primeiros dragões e um dos seres mais antigos ainda vivos. Foi derrotado séculos atrás em Madara, e as fendas do tempo devolveram a ele uma saída.',
  'mnd-jeska':
    'Guerreira de Otária que já foi Phage e parte de Karona. Acabou de despertar como Planeswalker e carrega a culpa das outras vidas. Bolas sabe disso.',
  'mnd-teferi':
    'Mago do tempo que tirou o próprio reino da história para salvá-lo da guerra. Quer consertar as fendas, mesmo sabendo qual é o preço.',

  // Eldrazi e Nova Phyrexia
  'epx-bolas-alara':
    'Sem os poderes de deus que tinha antes da Emenda, Bolas envelhece pela primeira vez. Colocou seitas em cada fragmento de Alara e espera a guerra que elas vão causar.',
  'epx-kozilek':
    'Um dos três titãs Eldrazi. Por onde passa, a gravidade e a lógica deixam de valer e o chão vira espirais de cristal negro.',
  'epx-ulamog':
    'O titã da fome. O que ele toca vira pó branco sem mana nenhuma. Não tem planos nem raiva, apenas avança.',
  'epx-nissa':
    'Elfa de Zendikar, orgulhosa do seu povo e desconfiada dos outros. Consegue ouvir o plano, e o plano está assustado.',
  'epx-sheoldred':
    'Pretora do preto em Nova Phyrexia. Prefere sussurrar a mandar e mantém espiões entre todos os outros pretores.',
  'epx-griselbrand':
    'O demônio mais poderoso de Innistrad e um dos quatro donos do contrato de Liliana. Enfrentou Avacyn e desapareceu junto com ela.',
  'epx-olivia':
    'Matriarca da linhagem Voldaren, famosa pelas festas de sangue. Entediada há séculos, vê a noite sem anjos como uma boa ocasião.',
  'epx-mikaeus':
    'Era o Lunarca, líder da igreja de Avacyn, e escondia da população que o arcanjo tinha sumido. Morreu em Thraben e voltou sem fé.',
  'epx-thalia':
    'Capitã dos cátaros que guardam o Helvault. Defende pessoas antes de defender a igreja, o que nem sempre agrada à igreja.',

  // Sentinelas
  'gw-ulamog':
    'O mesmo titã solto anos atrás, agora maior. Já devorou o continente de Bala Ged e caminha para o Portal do Mar, a última grande cidade livre.',
  'gw-ob-nixilis':
    'Foi um conquistador Planeswalker até virar demônio e perder a Centelha, preso em Zendikar. Quer de volta o que era e não se importa se o plano acabar no processo.',
  'gw-chandra':
    'Piromante de Kaladesh, impulsiva e leal. Fugiu de casa quando soldados do Consulado mataram o pai dela e a separaram da mãe.',
  'gw-emrakul':
    'A maior dos três titãs. Sua presença torce corpos e pensamentos: quem reza para ela acha que está sendo salvo.',
  'gw-tezzeret':
    'Artífice com um braço de metal de Esper, ambicioso e ressentido. Trabalha para Bolas desde que perdeu tudo e serve como juiz-chefe da Feira dos Inventores.',
  'gw-bolas-akh':
    'Em Amonkhet, Bolas é o Deus-Faraó, o salvador prometido. Ele chegou décadas antes, matou os adultos e reescreveu a religião para as crianças que sobraram.',
  'gw-scarab-god':
    'Um dos três deuses que Bolas corrompeu e escondeu do povo. Levanta os campeões mortos de Naktamun em formação de exército.',
  'gw-locust-god':
    'O deus que solta enxames capazes de comer até o escudo mágico que protege Naktamun do deserto.',

  // Guerra da Centelha
  'wots-tezzeret':
    'Com a Ponte Planar embutida no próprio peito, ele é a porta por onde o exército de Bolas entra. Cumpre ordens, mas já pensa no que fazer depois delas.',
  'wots-chandra':
    'Fundadora das Sentinelas. Depois da derrota em Amonkhet ficou mais cautelosa, dentro do que é possível para Chandra.',
  'wots-domri':
    'Jovem Planeswalker de Ravnica que tomou o comando dos Gruul. Bolas prometeu derrubar a cidade, e Domri só ouviu essa parte.',
  'wots-dovin':
    'Vedalkeano que enxerga a falha de qualquer sistema em segundos. Assumiu a guilda Azorius e cobriu Ravnica de vigilância. Tem certeza de que está do lado da ordem.',
  'wots-liliana':
    'Necromante com séculos de idade que vendeu a alma para não envelhecer. Matou os quatro demônios do contrato e descobriu que a dívida passava para Bolas.',
  'wots-ral':
    'Mago das tempestades e líder dos Izzet. Foi ele quem ligou o Farol, acreditando que pedia ajuda. Carrega esse peso a batalha inteira.',
  'wots-kaya':
    'Caçadora de fantasmas que recebeu o comando dos Orzhov sem querer. Ao assumir a guilda, herdou milhares de dívidas que a prendem à cidade.',
  'wots-vraska':
    'Górgona, assassina e rainha dos Golgari. Mandou apagar parte da própria memória para enganar Bolas, e só agora lembra de que lado está.',
  'wots-gideon':
    'O escudo das Sentinelas: nada o fere enquanto ele se concentra. Desde jovem carrega a morte dos amigos que não conseguiu proteger.',
  'wots-neheb':
    'Foi o melhor competidor das provas de Amonkhet e morreu acreditando na recompensa. Voltou coberto de lazotep, com toda a técnica e nenhuma vontade própria.',
  'wots-kefnet':
    'Deus do conhecimento em Amonkhet, morto na Hora da Devastação e refeito como arma. Ainda avalia cada mente que encontra pela frente.',
  'wots-bolas':
    'Está a um ritual de voltar a ser um deus. Venceu as Sentinelas em Amonkhet sem se esforçar, e a confiança dele é a única falha visível.',
  'wots-bontu':
    'Deusa da ambição em Amonkhet, traída por Bolas depois de ajudá-lo. Está morta e obediente, enquanto quem manda nela obedecer.',
  'wots-jace':
    'Telepata e guardião vivo do Pacto das Guildas. Conhece Liliana bem demais para confiar nela, e desta vez confia mesmo assim.',

  // Marcha das Máquinas
  'mom-jin':
    'Pretor do azul. Vê Phyrexia como um experimento sem fim e aperfeiçoou a técnica capaz de converter Planeswalkers.',
  'mom-vorinclex':
    'Pretor do verde. Acredita que só os mais fortes devem existir e detesta tudo o que parece plano, estratégia ou reunião.',
  'mom-wrenn':
    'Dríade que precisa se unir a uma árvore para viver e já passou por várias. Escuta em Rompe-Reinos algo que os phyrexianos não ouviram: a árvore não quis isso.',
  'mom-elesh-norn':
    'Pretora do branco e líder da Ortodoxia da Máquina. Quer todos os seres unidos numa só vontade, que por acaso é a dela. Só tem medo de Elspeth.',
  'mom-urabrask':
    'Pretor do vermelho e o único que valoriza a liberdade. Escondeu refugiados de Mirrodin e prepara uma revolta contra Norn.',
  'mom-elspeth':
    'Cavaleira que passou a vida procurando um lar e já voltou da morte. Phyrexia destruiu o lugar onde nasceu, e ela nunca parou de lutar contra isso.',

  // Omenpaths e Reality Fracture
  'rf-valgavoth':
    'Demônio em forma de mariposa que foi preso numa casa por moradores assustados. Ele aprendeu a ser a casa e depois a fez crescer até engolir o plano.',
  'rf-dragonstorm':
    'Xamã de Tarkir que ama dragões mais do que ama qualquer pessoa. Trouxe-os de volta ao plano uma vez, e as tempestades atuais são parte dessa história.',
  'rf-ugin':
    'Dragão espírito, mais velho que quase tudo, e gêmeo de Nicol Bolas. Ajudou a prender os Eldrazi e fala por enigmas porque já viu o que acontece quando dizem as coisas cedo demais.',
  'rf-void':
    'Sem mestre pela primeira vez em muito tempo, Tezzeret comanda uma nave no espaço de Sothera. Continua atrás da mesma coisa: nunca mais receber ordens.',
  'rf-oona':
    'Rainha das fadas de Lorwyn. Suas filhas colhem sonhos por todo o plano, e com eles Oona decide o que cada povo lembra.',
  'rf-jace':
    'Telepata que perdeu a vontade própria para Phyrexia e voltou. Está convencido de que o Multiverso não tem conserto e que ele é capaz de escrever um melhor.',
  'rf-vraska':
    'Companheira de Jace, com quem dividiu a conversão a Phyrexia e a cura. Segue o plano dele porque entende a dor por trás.',

  // Universes Beyond
  'ub-sauron':
    'Espírito antigo que tenta dominar a Terra-Média há eras. Sem o Um Anel não tem corpo completo, mas tem olhos em toda parte.',
  'ub-witch-king':
    'Rei de um reino esquecido que aceitou um dos nove anéis. Uma profecia diz que nenhum homem o matará, e ele confia demais na palavra "homem".',
  'ub-gandalf':
    'Mago enviado para ajudar os povos livres sem decidir por eles. Caiu enfrentando um Balrog e voltou de branco, com o mesmo humor.',
  'ub-vault':
    'Criatura dos ermos da Virgínia Ocidental cultuada por sobreviventes da guerra nuclear. Aparece antes dos desastres, e ninguém sabe se avisa ou se causa.',
  'ub-sephiroth':
    'O maior soldado da Shinra, até descobrir a origem dele num laboratório. Quer ferir o planeta para se tornar um deus com a energia que escorrer.',
};
