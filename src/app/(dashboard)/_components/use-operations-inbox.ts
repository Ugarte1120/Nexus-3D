"use client";

import { useEffect, useRef, useState } from "react";
import { initialOperationsState, restoreOperationsState, serializeOperationsState, type OperationsInboxState, type OperationsTab } from "@/domain/operations/inbox-state";

export function useOperationsInbox(storageKey: string, defaultTab: OperationsTab, labels: Record<string, string>, closed: string[]) {
  const initial = useRef({ defaultTab, labels, closed });
  const [state, setState] = useState(() => initialOperationsState(defaultTab));
  const [ready, setReady] = useState(false);
  const latest = useRef(state);
  const scroll = useRef(0);
  const restored = useRef(false);
  const restoringScroll = useRef(true);
  const leaving = useRef(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      let saved = initialOperationsState(initial.current.defaultTab);
      try { saved = restoreOperationsState(sessionStorage.getItem(storageKey), initial.current.defaultTab, initial.current.labels, initial.current.closed); }
      catch { /* Navigation and filtering still work when browser storage is blocked. */ }
      latest.current = saved;
      scroll.current = saved.scrollY;
      leaving.current = false;
      restoringScroll.current = true;
      restored.current = true;
      setState(saved);
      setReady(true);
    });
    const trackScroll = () => { if (!restoringScroll.current && !leaving.current) scroll.current = window.scrollY; };
    const save = () => {
      if (!restored.current) return;
      try { sessionStorage.setItem(storageKey, serializeOperationsState({ ...latest.current, scrollY: scroll.current })); }
      catch { /* Storage is optional, including during page teardown. */ }
    };
    window.addEventListener("scroll", trackScroll, { passive: true });
    window.addEventListener("pagehide", save);
    return () => {
      cancelled = true;
      save();
      window.removeEventListener("scroll", trackScroll);
      window.removeEventListener("pagehide", save);
    };
  }, [storageKey]);

  useEffect(() => {
    if (!ready) return;
    if (window.location.hash) {
      restoringScroll.current = false;
      scroll.current = window.scrollY;
      return;
    }
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (!restoringScroll.current || leaving.current) return;
        // Wait for the restored result batch and the router's own scroll handling.
        window.scrollTo({ top: scroll.current, behavior: "instant" });
        restoringScroll.current = false;
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [ready, storageKey]);

  function remember(next: OperationsInboxState = latest.current) {
    if (!restored.current) return;
    restoringScroll.current = false;
    scroll.current = window.scrollY;
    latest.current = { ...next, scrollY: scroll.current };
    try { sessionStorage.setItem(storageKey, serializeOperationsState(latest.current)); }
    catch { /* Keep the current UI usable without storage. */ }
  }

  function filter(tab: OperationsTab, query: string, status: string, limit = 12) {
    const next = { ...latest.current, tab, query, status, limit };
    remember(next);
    setState(next);
  }

  return { ...state, ready, filter, remember: () => { remember(); leaving.current = true; } };
}
