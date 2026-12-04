import { svgTextMeasure, wrapText } from "./text-fit";
import type { RoleDetailEntry, SharedBasePack } from "../lib/content-types";

export function resolveCardWish(wishId: number, detail: RoleDetailEntry, shared: SharedBasePack): string {
  return detail.personalWishes.find(wish => wish.wishId === wishId)?.text
    ?? shared.universalWishes.find(wish => wish.wishId === wishId)?.text ?? "";
}

/** The DS frame exposes its note as one SVG text node. Preserve its frame and typeset the note in its own coordinates. */
export function fitCardWish(artwork: Element, labelText: string, fullText: string) {
  const label = Array.from(artwork.querySelectorAll("text")).find(node => node.textContent === labelText &&
    node.previousElementSibling instanceof SVGRectElement);
  const box = label?.previousElementSibling;
  const note = label?.nextElementSibling;
  if (!(box instanceof SVGRectElement) || !(note instanceof SVGTextElement) || !label) return;
  const originalSize = note.dataset.originalSize ?? note.getAttribute("font-size")!;
  let fontSize = Number(originalSize);
  if (note.getAttribute("font-size") !== originalSize) note.setAttribute("font-size", originalSize);
  const x = note.x.baseVal.getItem(0).value;
  const width = box.width.baseVal.value - 2 * (x - box.x.baseVal.value);
  if (note.childElementCount || note.textContent !== fullText) note.textContent = fullText;
  let measure = svgTextMeasure(note, fullText);
  let lines = wrapText(fullText, width - 2, measure);
  if (lines.at(-1)?.endsWith("…") && !fullText.endsWith("…")) {
    note.dataset.originalSize = originalSize;
    fontSize = 9.6;
    note.setAttribute("font-size", String(fontSize));
    measure = svgTextMeasure(note, fullText);
    lines = wrapText(fullText, width - 2, measure, 3);
  }
  const y = box.y.baseVal.value;
  note.setAttribute("aria-label", fullText);
  label.setAttribute("y", String(y + (lines.length === 1 ? 19 : lines.length === 2 ? 12 : 10)));
  if (lines.length === 1) return;
  const rows = lines.map((line, index) => {
    const span = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
    span.setAttribute("x", String(x));
    span.setAttribute("y", String(y + (lines.length === 3 ? 22 + 11 * index : 26 + 14 * index)));
    span.textContent = line;
    return span;
  });
  note.replaceChildren(...rows);
}
