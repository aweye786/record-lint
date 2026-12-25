export interface Position {
  readonly line: number;
  readonly column: number;
}

const BYTE_ORDER_MARK = 0xfeff;

/**
 * Returns a function from offset to 1-based line and column.
 *
 * The function keeps a cursor, so resolving offsets in ascending order costs one
 * pass over the text in total. Going backwards restarts from the beginning.
 */
export function createPositionResolver(text: string): (offset: number) => Position {
  const start = text.charCodeAt(0) === BYTE_ORDER_MARK ? 1 : 0;
  let cursor = start;
  let line = 1;
  let column = 1;

  return (offset) => {
    if (offset < cursor) {
      cursor = start;
      line = 1;
      column = 1;
    }
    while (cursor < offset) {
      const code = text.codePointAt(cursor) ?? 0;
      const isCrBeforeLf = code === 0x0d && text.charCodeAt(cursor + 1) === 0x0a;
      if (code === 0x0a || (code === 0x0d && !isCrBeforeLf)) {
        line += 1;
        column = 1;
      } else {
        column += 1;
      }
      cursor += code > 0xffff ? 2 : 1;
    }
    return { line, column };
  };
}
