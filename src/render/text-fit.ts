const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
function graphemes(text: string): string[] {
  return segmenter ? Array.from(segmenter.segment(text), part => part.segment) : Array.from(text);
}

export function wrapText(text: string, width: number, measure: (value: string) => number, maxLines = 2): string[] {
  if (measure(text) <= width) return [text];
  const lines: string[] = [];
  let line = "";
  for (const glyph of graphemes(text)) {
    if (line && measure(line + glyph) > width) {
      // Keep a Latin word together when a preceding space offers a break.
      const boundary = /[\p{Script=Latin}\d]$/u.test(line) && /^[\p{Script=Latin}\d]/u.test(glyph) ? line.lastIndexOf(" ") : -1;
      lines.push(boundary > 0 ? line.slice(0, boundary) : line.trimEnd());
      line = boundary > 0 ? line.slice(boundary + 1) : "";
      if (lines.length === maxLines) {
        const tail = graphemes(lines[maxLines - 1]);
        while (tail.length && measure(tail.join("") + "…") > width) tail.pop();
        lines[maxLines - 1] = tail.join("").trimEnd() + "…";
        return lines;
      }
    }
    if (line || glyph.trim()) line += glyph;
  }
  if (line) lines.push(line);
  return lines;
}

export function ellipsize(text: string, width: number, measure: (value: string) => number): string {
  if (measure(text) <= width) return text;
  const glyphs = graphemes(text);
  let low = 0, high = glyphs.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (measure(glyphs.slice(0, mid).join("") + "…") <= width) low = mid;
    else high = mid - 1;
  }
  return glyphs.slice(0, low).join("").trimEnd() + "…";
}

/** Measure substrings in the browser's actual SVG font, including its CJK fallback. */
export function svgTextMeasure(note: SVGTextElement, fullText: string) {
  const fontSize = Number(note.getAttribute("font-size"));
  const utf16Offsets = note.getNumberOfChars() === fullText.length;
  return (value: string) => {
    if (!value) return 0;
    const truncated = value.endsWith("…") && !fullText.includes(value);
    const part = truncated ? value.slice(0, -1) : value;
    const start = fullText.indexOf(part);
    const offset = utf16Offsets ? start : Array.from(fullText.slice(0, start)).length;
    const length = utf16Offsets ? part.length : Array.from(part).length;
    const measured = start >= 0 && length && offset + length <= note.getNumberOfChars()
      ? note.getSubStringLength(offset, length) : 0;
    return (measured || Array.from(part).length * fontSize) + (truncated ? fontSize : 0);
  };
}
