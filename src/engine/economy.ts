import type { CardTierCap } from './types';

export const SELL_PRICE_RATE = 0.45;
export const MARKET_FEE_RATE = 0.05;
export const MYTHIC_RELIC_BRL_THRESHOLD = 1500;
export const MYTHIC_RELIC_GOLD_SOFT_CAP = 1200;

const TIER1_MAX_BRL = 15;
const TIER2_MAX_BRL = 150;
const TIER3_MAX_BRL = 1500;

const TIER2_END_GOLD = TIER1_MAX_BRL + 0.35 * (TIER2_MAX_BRL - TIER1_MAX_BRL); // 62.25
const TIER3_TARGET_GOLD = 380; // Soft ceiling inside the 220–450 Gold band
const RELIC_CURVE_PIVOT = 4500;

export type EconomyBracket =
  | 'STANDARD_1_TO_1'
  | 'MID_LINEAR'
  | 'HIGH_COMPRESSED'
  | 'MYTHIC_RELIC';

/**
 * Converts a real-world BRL reference card price into in-game Gold.
 *
 * Rules:
 * - Up to R$ 15: 1:1 (e.g., R$ 10 -> 10 Gold)
 * - R$ 15 to R$ 150: Math.round(15 + 0.35 * (brl - 15))
 * - R$ 150 to R$ 1500: smooth logarithmic compression peaking at ~380 Gold (within 220-450)
 * - Above R$ 1500: smooth asymptotic soft-cap at 1200 Gold (Relíquia / Mythic Scan)
 */
export function convertBrlToGold(brl: number): number {
  if (!Number.isFinite(brl) || brl <= 0) {
    return 0;
  }

  if (brl <= TIER1_MAX_BRL) {
    return Math.round(brl);
  }

  if (brl <= TIER2_MAX_BRL) {
    return Math.round(TIER1_MAX_BRL + 0.35 * (brl - TIER1_MAX_BRL));
  }

  if (brl <= TIER3_MAX_BRL) {
    // log10(brl / 150) smoothly maps [150, 1500] -> [0, 1]
    const normalized = Math.log10(brl / TIER2_MAX_BRL);
    return Math.round(
      TIER2_END_GOLD + (TIER3_TARGET_GOLD - TIER2_END_GOLD) * normalized
    );
  }

  const excess = brl - TIER3_MAX_BRL;
  const relicProgress = excess / (excess + RELIC_CURVE_PIVOT);
  const rawGold = Math.round(
    TIER3_TARGET_GOLD +
      (MYTHIC_RELIC_GOLD_SOFT_CAP - TIER3_TARGET_GOLD) * relicProgress
  );

  return Math.min(MYTHIC_RELIC_GOLD_SOFT_CAP, rawGold);
}

/**
 * Returns the NPC/vendor sell price for a card or scan (45% of goldPrice).
 */
export function getSellPrice(goldPrice: number): number {
  if (!Number.isFinite(goldPrice) || goldPrice <= 0) {
    return 0;
  }
  return Math.max(1, Math.floor(goldPrice * SELL_PRICE_RATE));
}

/**
 * Calculates the player-to-player market listing fee (5%).
 */
export function getMarketFee(grossGold: number): number {
  if (!Number.isFinite(grossGold) || grossGold <= 0) {
    return 0;
  }
  return Math.ceil(grossGold * MARKET_FEE_RATE);
}

/**
 * Calculates net Gold received after the 5% marketplace fee.
 */
export function getMarketNetProceeds(grossGold: number): number {
  if (!Number.isFinite(grossGold) || grossGold <= 0) {
    return 0;
  }
  return Math.max(0, grossGold - getMarketFee(grossGold));
}

/**
 * Classifies a BRL reference value into its economic bracket.
 */
export function getEconomyBracket(brl: number): EconomyBracket {
  if (brl > MYTHIC_RELIC_BRL_THRESHOLD) return 'MYTHIC_RELIC';
  if (brl > TIER2_MAX_BRL) return 'HIGH_COMPRESSED';
  if (brl > TIER1_MAX_BRL) return 'MID_LINEAR';
  return 'STANDARD_1_TO_1';
}

export function isMythicRelicPrice(brl: number): boolean {
  return brl > MYTHIC_RELIC_BRL_THRESHOLD;
}

export function suggestTierCap(brl: number): CardTierCap {
  if (brl > MYTHIC_RELIC_BRL_THRESHOLD) return 'RELIC';
  if (brl > 300) return 'MYTHIC';
  if (brl > 50) return 'RARE';
  if (brl > 15) return 'UNCOMMON';
  return 'COMMON';
}
