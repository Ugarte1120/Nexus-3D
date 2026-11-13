"use client";

import { useMemo, useSyncExternalStore } from "react";
import { MAX_REQUEST_ITEMS, parseRequestItems } from "@/domain/quotes/request-items";

export type ListProduct = { id: string; name: string; slug: string; image?: { url: string; alt: string } | null };
export type ListItem = ListProduct & { quantity: number; message: string };
const key = "nexus:quote-list:v1";
const eventName = "nexus:quote-list-change";
let fallback = "[]";
let memoryOnly = false;

export function readList(raw: string): ListItem[] {
  try {
    const items = JSON.parse(raw);
    if (Array.isArray(items) && !items.length) return [];
    const validated = parseRequestItems(items.map((item: ListItem) => ({ ...item, productId: item.id })));
    if (items.some((item: ListItem) => typeof item.name !== "string" || item.name.length > 240 || typeof item.slug !== "string" || item.slug.length > 240)) return [];
    return items.map((item: ListItem, index: number) => ({ id: item.id, name: item.name, slug: item.slug, ...(item.image && typeof item.image.url === "string" && typeof item.image.alt === "string" && item.image.url.length <= 4096 && item.image.alt.length <= 500 ? { image: { url: item.image.url, alt: item.image.alt } } : {}), quantity: validated[index].quantity, message: typeof item.message === "string" ? item.message : "" }));
  } catch { return []; }
}

function snapshot() {
  if (memoryOnly) return fallback;
  try { return window.localStorage.getItem(key) ?? "[]"; } catch { return fallback; }
}
function subscribe(notify: () => void) {
  window.addEventListener(eventName, notify);
  window.addEventListener("storage", notify);
  return () => { window.removeEventListener(eventName, notify); window.removeEventListener("storage", notify); };
}
function write(items: ListItem[]) {
  fallback = JSON.stringify(items);
  try { window.localStorage.setItem(key, fallback); memoryOnly = false; } catch { memoryOnly = true; }
  window.dispatchEvent(new Event(eventName));
}
export function addToList(product: ListProduct) {
  const items = readList(snapshot());
  if (items.some(item => item.id === product.id) || items.length >= MAX_REQUEST_ITEMS) return;
  write([...items, { ...product, quantity: 1, message: "" }]);
}
export function updateListItem(id: string, changes: Partial<Pick<ListItem, "quantity" | "message">>) {
  write(readList(snapshot()).map(item => item.id === id ? { ...item, ...changes } : item));
}
export function removeListItem(id: string) { write(readList(snapshot()).filter(item => item.id !== id)); }
export function clearSubmittedItems(submitted: ListItem[]) {
  // Do not erase products added or edited in another tab while submission was pending.
  write(readList(snapshot()).filter(item => !submitted.some(sent => sent.id === item.id && sent.quantity === item.quantity && sent.message === item.message)));
}
export function useQuoteList() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "[]");
  return useMemo(() => readList(raw), [raw]);
}
