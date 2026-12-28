import type { Member } from './types.ts'

// Each member's short name and emoji. They appear in the member's card and profile, never on the seats.
const CAST: Record<string, [name: string, emoji: string]> = {
  'REP-AI': ['Rep. AI', '🤖'],
  'REP-ENERGY': ['Rep. Energy', '🛢️'],
  'REP-CRYPTO': ['Rep. Crypto', '🔗'],
  'REP-ASIA': ['Rep. Asia', '🌏'],
  'REP-METALS': ['Rep. Metals', '⛏️'],
  'REP-MACRO': ['Rep. Macro', '🏦'],
  'REP-CANADA': ['Rep. Canada', '🍁'],
  'REP-EARNINGS': ['Rep. Earnings', '📣'],
  'REP-TAPE': ['Rep. Tape', '🕯️'],
  'REP-BEAR': ['Rep. Bear', '🐻'],
  'REP-SECTORS': ['Rep. Sectors', '🧩'],
  'SEN-FUNDAMENTALS': ['Sen. Fundamentals', '🧮'],
  'SEN-QUANT': ['Sen. Quant', '🎲'],
  'SEN-REDTEAM': ['Sen. Red Team', '😈'],
  'SEN-MACRO': ['Sen. Macro', '🪐'],
  'SEN-MICRO': ['Sen. Micro', '🔬'],
  PRESIDENT: ['The President', '🎩'],
  'CHIEF-JUSTICE': ['The Chief Justice', '⚖️'],
}

/** Proposes what the portfolio should do, but has no vote and no seat, so it isn't in the members table. */
export const TREASURER = { name: 'The Treasurer', emoji: '💼' }

const title = (member: Member) => member.title.replace(/\s*\([^)]*\)$/, '')

/** A member who isn't listed above goes by their title. */
export const nameOf = (member: Member) => CAST[member.id]?.[0] ?? title(member)
export const emojiOf = (member: Member) => CAST[member.id]?.[1] ?? '🏛️'

/** What a member covers: "Representative for Oil and Gas" gives "Oil and Gas". */
export const coverage = (member: Member) => / for (?:the )?(.+)$/.exec(title(member))?.[1] ?? 'Decides alone'
