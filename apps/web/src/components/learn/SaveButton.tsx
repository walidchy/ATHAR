"use client";

import Link from "next/link";
import { useState } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { Button } from "@/components/Button";
import { useToast } from "@/components/Providers";
import { useT } from "@/i18n/client";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { signInHref } from "@/lib/door";
import { cx } from "@/lib/format";
import { useServed } from "@/lib/fresh";

/** Keeps a course or a lesson on the learner's wall. One press saves it, the same press lets it go. */
export function SaveButton({
  kind,
  id,
  initial,
  back,
  className,
}: {
  kind: "course" | "lesson";
  id: string;
  initial: boolean;
  back: string;
  className?: string;
}) {
  const { user } = useAuth();
  const { t } = useT();
  const toast = useToast();
  const [saved, setSaved] = useServed(initial);
  const [busy, setBusy] = useState(false);
  const look = cx("btn btn-ghost", className);

  if (!user) {
    return (
      <Link href={signInHref(back)} className={look} title={t("learn.save.signIn")}>
        <Bookmark size={15} aria-hidden="true" />
        {t("learn.save.save")}
      </Link>
    );
  }
  const toggle = async () => {
    setBusy(true);
    try {
      const answer = await api.post<{ saved: boolean }>("/bookmarks", { item_type: kind, item_id: id });
      setSaved(answer.saved);
      toast(t(answer.saved ? "learn.save.added" : "learn.save.removed"));
    } catch {
      toast(t("state.failed"), "warn");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button className={look} aria-pressed={saved} onClick={toggle} busy={busy}>
      {saved ? <BookmarkCheck size={15} aria-hidden="true" /> : <Bookmark size={15} aria-hidden="true" />}
      {t(saved ? "learn.save.saved" : "learn.save.save")}
    </Button>
  );
}
