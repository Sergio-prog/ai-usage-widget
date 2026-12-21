const QUOTE = 34;
const COMMA = 44;
const COLON = 58;
const OPEN_BRACKET = 91;
const BACKSLASH = 92;
const CLOSE_BRACKET = 93;
const OPEN_BRACE = 123;
const CLOSE_BRACE = 125;

type Chunks = Iterable<string> | AsyncIterable<string>;

export async function pickJson(chunks: Chunks, keys: string[]): Promise<Record<string, unknown>> {
  const wanted = new Set(keys);
  const picked: Record<string, unknown> = {};
  let depth = 0;
  let closed = false;
  let inString = false;
  let isEscaped = false;
  let inValue = false;
  let key = "";
  let carried: string | undefined;

  for await (const chunk of chunks) {
    let start = 0;
    const capture = (from: number) => {
      carried = "";
      start = from;
    };
    const release = (end: number) => {
      const text = carried === undefined ? undefined : carried + chunk.slice(start, end);
      carried = undefined;
      return text;
    };
    const finishValue = (end: number) => {
      const text = release(end);
      if (text !== undefined) picked[key] = JSON.parse(text);
      inValue = false;
    };
    for (let index = 0; index < chunk.length; index++) {
      const code = chunk.charCodeAt(index);
      if (inString) {
        if (isEscaped) isEscaped = false;
        else if (code === BACKSLASH) isEscaped = true;
        else if (code === QUOTE) {
          inString = false;
          if (depth === 1 && !inValue) key = JSON.parse(release(index + 1) ?? '""') as string;
        }
      } else if (code === QUOTE) {
        inString = true;
        if (depth === 1 && !inValue) capture(index);
      } else if (code === OPEN_BRACE || code === OPEN_BRACKET) {
        if (depth === 0 && (code === OPEN_BRACKET || closed)) throw new SyntaxError("Not a JSON object");
        depth++;
      } else if (code === CLOSE_BRACE || code === CLOSE_BRACKET) {
        if (depth === 1 && inValue) finishValue(index);
        depth--;
        closed = depth === 0;
      } else if (depth === 1 && code === COLON && !inValue) {
        inValue = true;
        if (wanted.has(key)) capture(index + 1);
      } else if (depth === 1 && code === COMMA) {
        finishValue(index);
      }
    }
    if (carried !== undefined) carried += chunk.slice(start);
  }
  if (!closed) throw new SyntaxError("Not a complete JSON object");
  return picked;
}
