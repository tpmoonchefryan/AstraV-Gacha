import { ellipsize, svgTextMeasure, wrapText } from "./text-fit";

const svgNS = "http://www.w3.org/2000/svg";

function fitField(
  node: SVGTextElement | null,
  width: number,
  options: {
    original?: string;
    baselines?: readonly [number, number];
    wrapSize?: number;
    minSize?: number;
  } = {},
) {
  if (!node) return;
  const { original, baselines, wrapSize, minSize } = options;
  const text = original ?? node.getAttribute("aria-label") ?? node.textContent ?? "";
  const baseSize = node.dataset.originalSize;
  if (baseSize && node.getAttribute("font-size") !== baseSize) node.setAttribute("font-size", baseSize);
  if (node.firstElementChild || node.textContent !== text) node.textContent = text;
  if (node.hasAttribute("textLength")) node.removeAttribute("textLength");
  const length = node.getComputedTextLength();
  if (!length || length <= width) return;

  node.setAttribute("aria-label", text);
  // Keep short labels on one line when a small adjustment is sufficient.
  if (length <= width * 1.08) {
    node.setAttribute("textLength", String(width));
    node.setAttribute("lengthAdjust", "spacingAndGlyphs");
    return;
  }

  if (baselines) {
    if (wrapSize) {
      node.dataset.originalSize ??= node.getAttribute("font-size")!;
      node.setAttribute("font-size", String(wrapSize));
    }
    let lines = wrapText(text, width, svgTextMeasure(node, text));
    if (minSize && lines.at(-1)?.endsWith("…") && !text.endsWith("…")) {
      node.dataset.originalSize ??= node.getAttribute("font-size")!;
      node.setAttribute("font-size", String(minSize));
      lines = wrapText(text, width, svgTextMeasure(node, text));
    }
    if (lines.length === 1) return;
    const x = node.getAttribute("x")!;
    node.replaceChildren(...lines.map((line, i) => {
      const row = document.createElementNS(svgNS, "tspan");
      row.setAttribute("x", x);
      row.setAttribute("y", String(baselines[i]));
      row.textContent = line;
      return row;
    }));
  } else {
    // A single-line label has the full value in the detail view and accessible name.
    node.textContent = ellipsize(text, width, svgTextMeasure(node, text));
  }
}

/** Text slots in the approved DS 323 × 646 frame, measured in its local SVG coordinates. */
export function fitCardFrameText(artwork: Element, talentLabels: readonly string[]) {
  const panel = artwork.querySelector('g[transform="translate(13, 181)"]');
  if (!panel) return;
  const field = (x: number, y: number) => panel.querySelector<SVGTextElement>(`:scope > text[x="${x}"][y="${y}"]`);
  const score = field(285, 29);
  if (score) fitField(field(57, 27.5), 285 - score.getComputedTextLength() - 8 - 57, { baselines: [18, 34], minSize: 13 });
  fitField(field(12, 57), 271);
  for (const x of [20, 111, 202]) {
    fitField(field(x, 83), 74);
    fitField(field(x, 103), 74, { baselines: [98, 111], wrapSize: 10.8 });
  }
  fitField(field(12, 431), 32);
  talentLabels.forEach((value, index) => fitField(field(54 + index * 94, 431), 75, { original: value }));
  fitField(field(262, 431), 38);
}
