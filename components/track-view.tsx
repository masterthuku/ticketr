"use client";
import { useEffect } from "react";

export function TrackView({ id }: { id: string }) {
  useEffect(() => {
    const old = document.cookie.match(/(?:^|; )recent=([^;]*)/)?.[1].split(".") ?? [];
    const next = [id, ...old.filter((x) => x !== id)].slice(0, 3).join(".");
    document.cookie = `recent=${next}; path=/; max-age=2592000; samesite=lax`;
  }, [id]);
  return null;
}