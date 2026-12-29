/** Letter of each official format in the stored legality strings. */
export const FORMAT_LETTER = { STANDARD: 'S', PAUPER: 'P', COMMANDER: 'C', MODERN: 'M', LEGACY: 'L' } as const;

/** 'SMC' and the like from Scryfall's legality table; undefined when it did not come. */
export function legalLettersOf(legalities: Record<string, string> | undefined): string | undefined {
  if (!legalities) return undefined;
  return Object.entries(FORMAT_LETTER)
    .filter(([format]) => legalities[format.toLowerCase()] === 'legal')
    .map(([, letter]) => letter)
    .join('');
}
