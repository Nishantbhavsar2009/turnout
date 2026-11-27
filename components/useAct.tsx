"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/app/actions";

export function useAct() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [toast, setToast] = useState<{ text: string; err?: boolean } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  function act(p: () => Promise<ActionResult>, ok?: string) {
    start(async () => {
      const r = await p();
      if (r?.error) setToast({ text: r.error, err: true });
      else if (ok || r?.message) setToast({ text: ok ?? r!.message! });
      router.refresh();
    });
  }
  const node = toast ? <div className={`toast ${toast.err ? "err" : ""}`} role="status">{toast.text}</div> : null;
  return { act, pending, toast: node, say: (text: string, err?: boolean) => setToast({ text, err }) };
}

export function AutoRefresh({ ms = 8000 }: { ms?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, ms);
    return () => clearInterval(id);
  }, [router, ms]);
  return null;
}
