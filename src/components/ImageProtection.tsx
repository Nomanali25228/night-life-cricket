"use client";

import { useEffect } from "react";

export function ImageProtection() {
  useEffect(() => {
    function handleContextMenu(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (
        target.tagName === "IMG" ||
        target.closest("[data-protected-media]") ||
        target.closest("picture")
      ) {
        if (!target.classList.contains("allow-image-interaction")) {
          e.preventDefault();
        }
      }
    }

    function handleDragStart(e: DragEvent) {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.tagName === "IMG" || target.closest("[data-protected-media]")) {
        e.preventDefault();
      }
    }

    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("dragstart", handleDragStart);
    return () => {
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("dragstart", handleDragStart);
    };
  }, []);

  return null;
}
