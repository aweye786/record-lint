export interface Span {
  /** Inclusive. */
  readonly start: number;
  /** Exclusive. */
  readonly end: number;
}

/** Splits text at blank lines. Offsets refer to the original text. */
export function paragraphs(text: string): Span[] {
  const result: Span[] = [];
  const lineBreak = /\r\n|\r|\n/g;
  let paragraphStart: number | undefined;
  let paragraphEnd = 0;
  let lineStart = 0;

  const takeLine = (lineEnd: number): void => {
    if (text.slice(lineStart, lineEnd).trim() !== '') {
      paragraphStart ??= lineStart;
      paragraphEnd = lineEnd;
    } else if (paragraphStart !== undefined) {
      result.push({ start: paragraphStart, end: paragraphEnd });
      paragraphStart = undefined;
    }
  };

  for (const match of text.matchAll(lineBreak)) {
    takeLine(match.index);
    lineStart = match.index + match[0].length;
  }
  takeLine(text.length);
  if (paragraphStart !== undefined) {
    result.push({ start: paragraphStart, end: paragraphEnd });
  }
  return result;
}
