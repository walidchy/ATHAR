"use client";

import type { ReactNode } from "react";
import { Copy } from "lucide-react";
import { useToast } from "@/components/Providers";
import { useT } from "@/i18n/client";
import { cx } from "@/lib/format";

/** Puts a text on the clipboard, and says whether it is there. */
export function CopyButton({ text, className, children }: { text: string; className?: string; children?: ReactNode }) {
  const { t } = useT();
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast(t("action.copied"));
    } catch {
      toast(t("state.failed"), "warn");
    }
  };
  return (
    <button type="button" className={cx("btn btn-ghost", className)} onClick={copy}>
      <Copy size={16} aria-hidden="true" />
      {children ?? t("action.copy")}
    </button>
  );
}
