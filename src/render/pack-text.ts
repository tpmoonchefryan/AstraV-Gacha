import { ellipsize, wrapText } from "./text-fit";

let measureContext: CanvasRenderingContext2D | null = null;

function escapeText(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Typeset the two captions in the 181-unit-wide foil nameplate before the SVG becomes an image. */
export function fitPackText(svg: string, title: string, subtitle: string) {
  const ctx = measureContext ??= document.createElement("canvas").getContext("2d");
  if (!ctx) return svg;
  const width = 166;
  return svg.replace(/(<text x="120" y="(261|285)"[^>]*>)[^<]*(<\/text>)/g,
    (full, open: string, y: string, close: string) => {
      const isTitle = y === "261";
      const value = isTitle ? title : subtitle;
      const fontSize = Number(/font-size="([\d.]+)"/.exec(open)?.[1]);
      const family = /font-family="([^"]+)"/.exec(open)?.[1];
      if (!fontSize || !family || !value) return full;
      const spacing = Number(/letter-spacing="([\d.]+)"/.exec(open)?.[1] ?? 0);
      ctx.font = `${isTitle ? 700 : 400} ${fontSize}px ${family}`;
      const measure = (s: string) => ctx.measureText(s).width + Array.from(s).length * spacing;
      const measured = measure(value);
      if (measured < width * 0.8) return full;
      const rows = isTitle ? wrapText(value, width, measure) : [ellipsize(value, width, measure)];
      const content = rows.map((row, i) => {
        const baseline = rows.length === 1 ? y : i === 0 ? 251 : 265;
        const length = Math.min(width, measure(row)).toFixed(2);
        return `<tspan x="120" y="${baseline}" textLength="${length}" lengthAdjust="spacingAndGlyphs">${escapeText(row)}</tspan>`;
      }).join("");
      return open + content + close;
    });
}
