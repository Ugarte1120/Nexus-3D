"use client";

import { useEffect } from "react";
import { clearNfcDrafts } from "./draft-storage";

export function ClearNfcDraftsAfterPublish({ published }: { published: boolean }) {
  useEffect(() => {
    if (published) clearNfcDrafts();
  }, [published]);
  return null;
}
