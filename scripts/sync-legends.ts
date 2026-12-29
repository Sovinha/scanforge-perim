/**
 * Downloads the legendary creatures that ship with the site: leaders for every pair of colours, and
 * one-colour ones that fill the decks (with few cards to choose from, two decks come out the same).
 * Only cards printed in Portuguese that the engine reads in full.
 *
 * Run with: npx tsx scripts/sync-legends.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { getUnsupportedAbilities } from '../src/engine/activatedAbilities';
import { getCardScripts, isKeywordLine, stripReminder } from '../src/engine/cardScripts';
import { registerDynamicCards } from '../src/engine/dynamicCards';
import { readStaticLine } from '../src/engine/staticText';
import { compileScryfallCard, type ScryfallCardRaw } from '../src/engine/scryfallCard';

const LEGENDS: Record<string, string[]> = {
  WU: ['Isperia, Supreme Judge', 'Geist of Saint Traft', 'Tura Kennerüd, Skyknight', 'Raff, Weatherlight Stalwart', 'Malcator, Purity Overseer'],
  WB: ['Elenda, the Dusk Rose', 'Kambal, Consul of Allocation', 'Karlov of the Ghost Council', 'Elas il-Kor, Sadistic Pilgrim', 'Vona, Butcher of Magan'],
  RW: ['Brion Stoutarm', "Tori D'Avenant, Fury Rider", 'Tajic, Blade of the Legion', 'Anax and Cymede', 'Ash, Party Crasher'],
  GW: ["Trostani, Selesnya's Voice", 'Emmara, Soul of the Accord', 'Aragorn and Arwen, Wed', 'Wylie Duke, Atiin Hero', 'Dromoka, the Eternal'],
  UB: ['Dragonlord Silumgar', 'Wydwen, the Biting Gale', 'Obyra, Dreaming Duelist', 'Eloise, Nephalia Sleuth', "Krydle of Baldur's Gate"],
  UR: ['Niv-Mizzet, the Firemind', 'The Locust God', 'Balmor, Battlemage Captain', 'Jori En, Ruin Diver', 'Kraum, Violent Cacophony'],
  UG: ['Edric, Spymaster of Trest', 'Zimone, Quandrix Prodigy', 'Arwen Undómiel', 'Gretchen Titchwillow', 'Kaseto, Orochi Archmage'],
  BR: ['The Scorpion God', 'Juri, Master of the Revue', 'Garna, Bloodfist of Keld', 'Totentanz, Swarm Piper', 'Sauron, the Lidless Eye'],
  BG: ['Glissa, the Traitor', 'Dina, Soul Steeper', 'Lathril, Blade of the Elves', 'Nath of the Gilt-Leaf', 'Grismold, the Dreadsower'],
  RG: ['Dragonlord Atarka', 'Stonebrow, Krosan Hero', 'Borborygmos', 'Radha, Heir to Keld', 'Halana and Alena, Partners'],
  W: ['Linden, the Steadfast Queen', 'Daxos, Blessed by the Sun', 'Anafenza, Kin-Tree Spirit', 'Loran of the Third Path', 'Yoshimaru, Ever Faithful', "Syr Alin, the Lion's Claw", 'Jazal Goldmane', 'Brigid, Hero of Kinsbaile', 'Alharu, Solemn Ritualist', 'Lieutenant Kirtar'],
  U: ['Talrand, Sky Summoner', 'Grazilaxx, Illithid Scholar', 'Arcanis the Omnipotent', 'Meloku the Clouded Mirror', 'Keiga, the Tide Star', 'Sai, Master Thopterist', 'Timin, Youthful Geist', 'Siani, Eye of the Storm', 'Kefnet the Mindful', 'Kami of the Crescent Moon'],
  B: ['Ayara, First of Locthwain', 'Yahenni, Undying Partisan', 'Drana, Liberator of Malakir', 'Kokusho, the Evening Star', 'Vraan, Executioner Thane', 'Mirri the Cursed', 'Visara the Dreadful', 'Lord Skitter, Sewer King', 'Vito, Thorn of the Dusk Rose', 'Old Flitterfang'],
  R: ['Krenko, Tin Street Kingpin', 'Captain Lannery Storm', 'Pia and Kiran Nalaar', 'Pashalik Mons', 'Gimli, Counter of Kills', 'Rorix Bladewing', 'Kamahl, Pit Fighter', 'Jeska, Warrior Adept', 'Rakka Mar', 'Ryusei, the Falling Star'],
  G: ['Arasta of the Endless Web', 'Dwynen, Gilt-Leaf Daen', 'Rhonas the Indomitable', 'Surrak and Goreclaw', 'Erinis, Gloom Stalker', 'Cazur, Ruthless Stalker', 'Titania, Protector of Argoth', 'Quickbeam, Upstart Ent', 'Jolrael, Mwonvuli Recluse', 'Galadriel, Gift-Giver'],
};

/** Lines run by older parts of the engine, checked by test:legends. */
const HANDLED = /(?:power|toughness) is equal to|power and toughness are each equal|can't block\.|^Partner|^Choose a Background|^(?:Ward|Reach|Menace|Hexproof|Protection|Infect)\b/i;
const readsStatic = (line: string, name: string): boolean =>
  readStaticLine([name, name.split(',')[0], name.split(' ')[0]].reduce((l, n) => l.replaceAll(n, '~'), stripReminder(line))) !== null;

type PtCard = ScryfallCardRaw & { printed_name?: string; printed_text?: string };
const HEADERS = { 'User-Agent': 'ScanForgePerim/1.0', Accept: 'application/json' };

async function main() {
  const records = [];
  const names = Object.values(LEGENDS).flat();
  for (let i = 0; i < names.length; i += 10) {
    const group = names.slice(i, i + 10);
    const query = `lang:pt game:paper (${group.map((n) => `!"${n}"`).join(' or ')})`;
    await new Promise((r) => setTimeout(r, 400));
    const res = await fetch(`https://api.scryfall.com/cards/search?unique=cards&q=${encodeURIComponent(query)}`, { headers: HEADERS });
    if (!res.ok) throw new Error(`${res.status} ${query}`);
    const { data } = (await res.json()) as { data: PtCard[] };
    for (const name of group) {
      const raw = data.find((c) => c.name === name);
      const record = raw && compileScryfallCard(raw);
      if (!raw?.printed_name || !raw.printed_text || !record) throw new Error(`Sem versão em português: ${name}`);
      if (!record.legal?.includes('C')) throw new Error(`Fora do Commander: ${name}`);
      registerDynamicCards([record], false);
      const scripts = getCardScripts(record.card);
      // Static lines nobody runs ("costs {1} less", "can't attack unless") stay in `rest` without a warning.
      const ignored = scripts.rest.split('\n').filter((l) => l.trim() && l !== '//' && !isKeywordLine(stripReminder(l)) && !/^[^."]+: /.test(l) && !readsStatic(l, name) && !HANDLED.test(l));
      const unread = [...scripts.unread, ...getUnsupportedAbilities(record.card).map((a) => a.text), ...ignored];
      if (unread.length > 0) throw new Error(`${name}: ${unread.join(' / ')}`);
      record.card.name = raw.printed_name;
      records.push({ ...record, textPt: stripReminder(raw.printed_text), aliases: [name, raw.printed_name] });
    }
  }
  fs.writeFileSync(path.join(process.cwd(), 'src', 'data', 'cards.legends.json'), `${JSON.stringify(records)}\n`);
  console.log(records.length, 'lendárias gravadas');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
