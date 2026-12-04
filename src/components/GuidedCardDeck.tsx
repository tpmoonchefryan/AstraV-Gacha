import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { CardDeckStack, type CardDeckItem } from "@tcrn/ui-react/approved";

type DeckProps = Omit<ComponentProps<typeof CardDeckStack>,
  "activeIndex" | "onActiveIndexChange" | "onBeforeFlip" | "onReplay"> & {
  onReveal: (card: CardDeckItem) => void;
  onActiveIndexChange?: (index: number) => void;
};

const topSlot = ".tcrn-card-deck__slot--d0";
const flipControl = ".tcrn-card-deck__btn--flip";

function activeCard(root: HTMLElement | null) {
  return root?.querySelector<HTMLElement>(topSlot + " [data-tactile-card]");
}

function isShowingFront(card: HTMLElement) {
  if (card.dataset.flipped !== "false") return false;
  const face = card.querySelector(".tcrn-tactile-card__inner");
  return !face?.getAnimations().some(animation =>
    "transitionProperty" in animation && animation.transitionProperty === "transform" &&
    animation.playState !== "finished");
}

function revealBack(root: HTMLElement | null) {
  if (activeCard(root)?.dataset.flipped === "true") {
    root?.querySelector<HTMLButtonElement>(flipControl)?.click();
  }
}

export function GuidedCardDeck({ onReveal, onActiveIndexChange, ...props }: DeckProps) {
  const root = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const [index, setIndex] = useState(0);

  const handleIndexChange = (next: number) => {
    setIndex(next);
    onActiveIndexChange?.(next);
  };

  useLayoutEffect(() => {
    // The next card is already back-up underneath the current one.
    if (started.current) revealBack(root.current);
  }, [index]);

  // The DS also handles shortcuts on window when focus is outside the deck.
  useEffect(() => {
    function guardShortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey ||
          !["ArrowLeft", "ArrowRight", "ArrowUp", " ", "Enter"].includes(event.key)) return;
      const element = event.target;
      if (element instanceof Element && (element.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]') ||
          (element.closest("button") && [" ", "Enter"].includes(event.key)))) return;
      const card = activeCard(root.current);
      if (!card || isShowingFront(card)) return;
      event.preventDefault();
      event.stopPropagation();
      revealBack(root.current);
    }
    window.addEventListener("keydown", guardShortcut, true);
    return () => window.removeEventListener("keydown", guardShortcut, true);
  }, []);

  return (
    <div ref={root}
      onPointerDownCapture={event => {
        const target = event.target;
        if (!(target instanceof Element) || !target.closest(topSlot) || target.closest("button")) return;
        const card = activeCard(root.current);
        if (!card || isShowingFront(card)) return;
        // A swipe starting on a back reveals this card and cannot fling it on pointer-up.
        event.stopPropagation();
        revealBack(root.current);
      }}
      onClickCapture={event => {
        const button = event.target instanceof Element ? event.target.closest("button") : null;
        if (!button) return;
        const card = activeCard(root.current);
        if (!card) return;
        const isTab = button.getAttribute("role") === "tab";
        if (isTab && button.getAttribute("aria-selected") === "true") {
          event.stopPropagation();
          return;
        }
        const isStep = isTab || button.matches(flipControl) ||
          (button.closest(".tcrn-card-deck__controls") && button.classList.contains("tcrn-card-deck__btn"));
        if (!isStep || isShowingFront(card)) return;
        if (button.matches(flipControl) && card.dataset.flipped === "true") return;
        event.stopPropagation();
        revealBack(root.current);
      }}>
      <CardDeckStack {...props} activeIndex={index} onActiveIndexChange={handleIndexChange}
        onBeforeFlip={item => { started.current = true; onReveal(item); }}
        onReplay={() => { started.current = false; handleIndexChange(0); }} />
    </div>
  );
}
