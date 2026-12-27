"use client";

import Link from "next/link";
import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/Button";
import { handOver } from "@/components/form";
import { useToast } from "@/components/Providers";
import { useT } from "@/i18n/client";
import { api } from "@/lib/api";
import { useServed } from "@/lib/fresh";
import type { SavedItem } from "@/lib/space";

/** What a learner bookmarked, with the way to let each one go. */
export function SavedList({ initial }: { initial: SavedItem[] }) {
  const { t } = useT();
  const toast = useToast();
  const [items, setItems] = useServed(initial);
  const [busy, setBusy] = useState<string | null>(null);

  const remove = async (item: SavedItem) => {
    setBusy(item.id);
    try {
      // the same call saves and lets go: if someone let it go elsewhere meanwhile, this one saved it again, so it is undone
      const answer = await api.post<{ saved: boolean }>("/bookmarks", {
        item_type: item.item_type,
        item_id: item.item_id,
      });
      if (answer.saved) await api.post("/bookmarks", { item_type: item.item_type, item_id: item.item_id });
      handOver("saved-rows"); // the row goes: the keyboard stays where it was, in the list or in what replaces it
      setItems((all) => all.filter((other) => other.id !== item.id));
      toast(t("space.saved.removed"));
    } catch {
      toast(t("state.failed"), "warn");
    } finally {
      setBusy(null);
    }
  };

  if (items.length === 0) {
    return (
      <p id="saved-rows" tabIndex={-1} className="max-w-[52ch] text-muted outline-none">
        {t("space.saved.empty")}
      </p>
    );
  }
  return (
    <ul id="saved-rows" tabIndex={-1} className="divide-y divide-line border-y border-line outline-none">
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-4 py-2">
          <span className="w-16 shrink-0 text-sm text-muted">{t(`space.saved.${item.item_type}`)}</span>
          <Link href={item.href} className="link-name min-w-0 flex-1 font-medium">
            <bdi>{item.title}</bdi>
          </Link>
          <Button
            busy={busy === item.id}
            onClick={() => remove(item)}
            aria-label={t("space.saved.remove", { title: item.title })}
            className="tool tool-bare text-muted"
          >
            <X size={17} aria-hidden="true" />
          </Button>
        </li>
      ))}
    </ul>
  );
}
