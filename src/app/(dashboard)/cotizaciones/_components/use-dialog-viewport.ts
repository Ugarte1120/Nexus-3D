"use client";

import { useEffect, type RefObject } from "react";

// Safari's layout viewport does not shrink when the software keyboard opens.
export function useDialogViewport(ref: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const viewport = window.visualViewport;
    const update = () => {
      ref.current?.style.setProperty("--dialog-height", `${viewport?.height ?? window.innerHeight}px`);
      ref.current?.style.setProperty("--dialog-top", `${viewport?.offsetTop ?? 0}px`);
    };
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [ref]);
}
