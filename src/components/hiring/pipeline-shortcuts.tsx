"use client";

import { useEffect } from "react";

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const tag = target.tagName.toLowerCase();
  if (["input", "textarea", "select"].includes(tag)) {
    return true;
  }

  return Boolean(target.closest("[contenteditable='true']"));
}

export function PipelineShortcuts() {
  useEffect(() => {
    let activeIndex = -1;

    function getCards() {
      return Array.from(document.querySelectorAll<HTMLElement>("[data-candidate-card='1']"));
    }

    function focusCard(nextIndex: number) {
      const cards = getCards();
      if (cards.length === 0) return;

      const bounded = Math.max(0, Math.min(nextIndex, cards.length - 1));
      activeIndex = bounded;

      cards.forEach((card, index) => {
        card.classList.toggle("ring-2", index === bounded);
        card.classList.toggle("ring-[#004AAD]", index === bounded);
      });

      cards[bounded].scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
    }

    function triggerOnActive(selector: string) {
      const cards = getCards();
      if (cards.length === 0) return;
      if (activeIndex < 0 || activeIndex >= cards.length) {
        activeIndex = 0;
      }

      const button = cards[activeIndex].querySelector<HTMLElement>(selector);
      button?.click();
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (isTypingTarget(event.target)) {
        return;
      }

      if (event.key === "f") {
        const search = document.getElementById("pipeline-search") as HTMLInputElement | null;
        if (search) {
          event.preventDefault();
          search.focus();
          search.select();
        }
        return;
      }

      if (event.key === "j") {
        event.preventDefault();
        focusCard(activeIndex + 1);
        return;
      }

      if (event.key === "k") {
        event.preventDefault();
        focusCard(activeIndex <= 0 ? 0 : activeIndex - 1);
        return;
      }

      if (event.key === "a") {
        event.preventDefault();
        triggerOnActive("[data-shortcut='approve']");
        return;
      }

      if (event.key === "r") {
        event.preventDefault();
        triggerOnActive("[data-shortcut='reject']");
        return;
      }

      if (event.key === "e") {
        event.preventDefault();
        triggerOnActive("[data-shortcut='queue-email']");
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return null;
}
