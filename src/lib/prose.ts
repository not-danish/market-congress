// Turns the recorded paragraphs into short points. Nothing is reworded: the text
// is only split at its sentence ends, stripped of its evidence codes (which become
// numbered sources) and given one highlighted phrase per point.

// "E-CRSNEWS-019", "E-PF-RCI.B" or "E-B12", but not the "E-MINI" of a futures contract.
const CODE = String.raw`E-(?:[A-Z0-9]+(?:[.-][A-Z0-9]+)+|[A-Z]+\d+)`
const CITATION = new RegExp(String.raw`\s*[[(](${CODE}(?:[,;]\s*${CODE})*)[\])]`, 'g')
// One in a sentence can stand for several: "E-CRSGLOBALMACRO-Y06, -Y05, -028".
const ANY_CODE = new RegExp(String.raw`${CITATION.source}|\b(${CODE})((?:,\s*-[A-Z]*\d+)*)`, 'g')
const ONLY_CODE = new RegExp(`^${CODE}$`)

/** Whether a line is an evidence code and nothing else. */
export const isCode = (line: string) => ONLY_CODE.test(line)

/**
 * Puts words in place of the evidence codes inside sentences: "source 3" by its number, or "one source"
 * without one. Codes in brackets stay, for point() to lift out.
 */
export function nameCodes(words: string, numberOf: (code: string) => number = () => 0): string {
  let unknown = 0
  return words.replace(ANY_CODE, (match, cited: string | undefined, code: string, more: string, at: number) => {
    if (cited) return match
    const number = numberOf(code)
    const name = more ? 'several sources' : number ? `source ${number}` : unknown++ ? 'another source' : 'one source'
    return /(?:^|[.!?]\s+)$/.test(words.slice(0, at)) ? name[0].toUpperCase() + name.slice(1) : name
  })
}

/** Text without evidence codes, for places with no list of sources to number. */
export const withoutCodes = (words: string) => nameCodes(words).replace(CITATION, '').trim()

/** Splits at sentence ends, but not inside "U.S. yields", "Inc. said" or "3.5%". */
export function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?]["”’)\]]?)(?<!\b(?:[A-Z]|[A-Z]\.[A-Z]|Inc|Corp|Ltd|Co|vs|Mr|Ms|Mrs|Dr|St|No|approx|est|e\.g|i\.e)\.)\s+(?=["“‘(]?[A-Z0-9$])/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

export interface Point {
  words: string
  /** The evidence codes it cites, in order. */
  codes: string[]
}

/** Lifts bracketed evidence codes out of a sentence. */
export function point(sentence: string): Point {
  const codes = [...sentence.matchAll(CITATION)].flatMap((match) => match[1].split(/[,;]\s*/))
  return { words: sentence.replace(CITATION, '').trim(), codes: [...new Set(codes)] }
}

// What makes a phrase worth seeing first: a figure that moved, then a word that says which way the case leans.
const FIGURE = /^[(~+\-−<>]*(?:(?:US|C|A|HK)?[$€£¥]\d|\d[\d.,-]*(?:%|bn|x\b|-point))/
const SIGNAL =
  /^(?:up|down|rose|risen|rise|rises|rising|fell|fallen|fall|falling|grew|growing|faster|raised|raise|raises|lifted|cut|cuts|cutting|beat|beats|missed|miss|jumped|slid|slide|gained|gain|lost|loss|lower|higher|record|above|below|upgraded|upgrade|downgraded|downgrade|sell|approval|approved|granted|lawsuit|suit|ruling|block|blocked|bars|deadline|merger|settled|sold|late|weak|weaker|strong|stronger|partial|unconfirmed|unknown|priced|stale|thin|crowded|expensive|cheap|risk|exposed|recovery|reversal|rebound|pullback|penalty|no|not|never|nothing|neither)$/i
// Too weak to earn a highlight alone, but good openers: "only 0.4% above", "under 6%".
const OPENER = /^(?:only|over|under|about|nearly|almost|just)$/i
// Words that join phrases, so a highlight may stop before one or start after one.
const JOIN = new Set(
  'a an the and or but yet so nor while because which that who whom whose though although if when as than to of in on at by for from with into since after before between about around near inside outside within through during against per over under above below is are was were be been has have had do does did can could would will may might must should it its they their this these those i my we our he she his her you your there here also still just even what how where whether both each every any some all'.split(' '),
)
const VERB = new Set('is are was were has have had rose fell grew says said gives puts needs makes shows closed trades reaches asks'.split(' '))
const COORDINATE = /^(?:and|but|or|so|yet|while)$/
const NEGATIVE = /^(?:no|not|never|nothing|none|neither|nor|without|cannot|\w+n['’]t)$/i
const MONTH = /^(?:Jan|Feb|Mar|Apr|May|June?|July?|Aug|Sept?|Oct|Nov|Dec)[a-z]*$/
const LONGEST = 8

const bare = (word: string) => word.replace(/^[("“‘']+|[)"”’'.,;:!?]+$/g, '')

export interface KeyPhrase {
  start: number
  end: number
  score: number
}

/** The start and end of the phrase to highlight in a sentence, or null if none stands out. */
export function keyPhrase(sentence: string): KeyPhrase | null {
  const words = [...sentence.matchAll(/\S+/g)].map((match) => {
    const word = bare(match[0])
    const start = match.index + match[0].indexOf(word)
    return { word, start, end: start + word.length, low: word.toLowerCase(), stops: /[,;:!?)]$|\.$/.test(match[0]), opens: /^[(]/.test(match[0]) }
  })
  // A condition marked on its own would read as a fact.
  if (words.length < 7 || /^(?:if|unless)$/.test(words[0].low)) return null
  let best: { score: number; from: number; to: number } | undefined
  let negated = false
  for (let from = 0; from < words.length; from++) {
    const first = words[from]
    // Once a clause has said "no" or "not", a later phrase in it would read as the opposite on its own.
    if (from > 0 && words[from - 1].stops) negated = false
    else if (from > 0 && NEGATIVE.test(words[from - 1].word)) negated = true
    if (negated) continue
    const starts = from === 0 || words[from - 1].stops || JOIN.has(words[from - 1].low) || SIGNAL.test(first.word)
    if (!starts || (JOIN.has(first.low) && !SIGNAL.test(first.word) && !OPENER.test(first.word)) || !first.word || MONTH.test(first.word)) continue
    for (let to = from; to < Math.min(words.length, from + LONGEST); to++) {
      const last = words[to]
      const ends = last.stops || to === words.length - 1 || JOIN.has(words[to + 1].low)
      const span = words.slice(from, to + 1)
      // "$255 and $262" is one phrase; "3.2% and follows a 6.1% rise" is two.
      const joined = span.some(({ low }, i) => COORDINATE.test(low) && !(FIGURE.test(span[i - 1]?.word ?? '') && FIGURE.test(span[i + 1]?.word ?? '') && i + 1 === span.length - 1))
      if (joined && !COORDINATE.test(last.low)) break
      if (ends && to > from && !JOIN.has(last.low) && !OPENER.test(last.word) && !/^(?:no|not|never|now|then|again|without)$/.test(last.low)) {
        const figures = span.filter(({ word }) => FIGURE.test(word)).length
        const signals = span.filter(({ word }) => SIGNAL.test(word)).length
        const score =
          Math.min(figures, 2) * 3 + Math.min(signals, 2) * 2.5 + (last.stops ? 1 : 0) + (from === 0 || words[from - 1].stops ? 0.8 : 0) - (FIGURE.test(first.word) ? 0.8 : 0) - Math.abs(span.length - 4) * 0.3 - (VERB.has(first.low) ? 1.4 : 0) - from * 0.03
        if (!best || score > best.score) best = { score, from, to }
      }
      if (last.stops) break
    }
  }
  return best && best.score >= 2.5 ? { start: words[best.from].start, end: words[best.to].end, score: best.score } : null
}

export interface Digest extends Point {
  /** Where the first sentence ends. */
  lead: number
  /** The strongest phrase in the whole text. */
  key: KeyPhrase | null
}

/** Everything a bullet needs. The words are the recorded ones; only the codes are lifted out. */
export function digest(text: string): Digest {
  const found = sentences(text).map(point)
  let words = ''
  let key: KeyPhrase | null = null
  for (const sentence of found) {
    const at = words ? words.length + 1 : 0
    const phrase = keyPhrase(sentence.words)
    if (phrase && (!key || phrase.score > key.score)) key = { ...phrase, start: at + phrase.start, end: at + phrase.end }
    words += (words && ' ') + sentence.words
  }
  return { words, codes: [...new Set(found.flatMap(({ codes }) => codes))], lead: found[0]?.words.length ?? 0, key }
}
