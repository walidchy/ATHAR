"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { X } from "lucide-react";
import { useToast } from "@/components/Providers";
import { useT } from "@/i18n/client";
import { api } from "@/lib/api";
import type { SavedItem } from "@/lib/space";

/** What a learner bookmarked, with the way to let each one go. */
export function SavedList({ initial }: { initial: SavedItem[] }) {
  const { t } = useT();
  const toast = useToast();
  const [items, setItems] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);

  const remove = async (item: SavedItem) => {
    setBusy(item.id);
    try {
      // the same call saves and lets go: if someone let it go elsewhere meanwhile, this one saved it again, so it is undone
      const answer = await api.post<{ saved: boolean }>("/bookmarks", {
        item_type: item.item_type,
        item_id: item.item_id,
      });
      if (answer.saved) await api.post("/bookmarks", { item_type: item.item_type, item_id: item.item_id });
      setItems((all) => all.filter((other) => other.id !== item.id));
      toast(t("space.saved.removed"));
      list.current?.focus();
    } catch {
      toast(t("state.failed"), "warn");
    } finally {
      setBusy(null);
    }
  };

  if (items.length === 0) return <p className="max-w-[52ch] text-muted">{t("space.saved.empty")}</p>;
  return (
    <ul ref={list} tabIndex={-1} className="divide-y divide-[var(--line)] border-y border-line outline-none">
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-4 py-2">
          <span className="w-16 shrink-0 text-sm text-muted">{t(`space.saved.${item.item_type}`)}</span>
          <Link href={item.href} className="min-w-0 flex-1 font-medium underline-offset-4 hover:underline">
            <bdi>{item.title}</bdi>
          </Link>
          <button
            type="button"
            disabled={busy === item.id}
            onClick={() => remove(item)}
            aria-label={t("space.saved.remove", { title: item.title })}
            className="grid h-10 w-10 shrink-0 place-items-center text-muted hover:bg-[var(--line)] hover:text-[var(--fg)] disabled:opacity-50"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
