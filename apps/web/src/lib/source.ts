const cjk = /[\p{Script=Han}\u3000-\u303f\uff00-\uffef]/u;

function comparable(text: string): { text: string; positions: { start: number; end: number }[] } {
  const characters = Array.from(text);
  let canonical = "";
  const positions: { start: number; end: number }[] = [];
  let offset = 0;
  for (let index = 0; index < characters.length; index += 1) {
    const character = characters[index];
    if (/\s/u.test(character)) {
      let next: string | undefined;
      for (let cursor = index + 1; cursor < characters.length; cursor += 1) {
        if (!/\s/u.test(characters[cursor])) { next = characters[cursor]; break; }
      }
      const previous = Array.from(canonical).at(-1);
      if (previous && next && cjk.test(previous) && cjk.test(next)) {
        offset += character.length;
        continue;
      }
      if (previous === " ") { offset += character.length; continue; }
      canonical += " ";
    } else {
      canonical += character;
    }
    positions.push({ start: offset, end: offset + character.length });
    offset += character.length;
  }
  return { text: canonical, positions };
}

export function joinPdfText(items: string[]): string {
  return items.reduce((text, item) => {
    if (!text) return item;
    const last = Array.from(text).at(-1) ?? "";
    const first = Array.from(item)[0] ?? "";
    return `${text}${cjk.test(last) && cjk.test(first) ? "" : " "}${item}`;
  }, "");
}

export function findSourceQuote(text: string, quote: string): string | undefined {
  const exact = text.indexOf(quote);
  if (exact >= 0) return quote;
  const normalizedQuote = comparable(quote).text.trim();
  if (!normalizedQuote) return undefined;
  const source = comparable(text);
  const match = source.text.indexOf(normalizedQuote);
  if (match < 0) return undefined;
  const start = Array.from(source.text.slice(0, match)).length;
  const end = start + Array.from(normalizedQuote).length - 1;
  if (!source.positions[start] || !source.positions[end]) return undefined;
  return text.slice(source.positions[start].start, source.positions[end].end);
}
