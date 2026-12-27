"use client";

import { useT } from "@/i18n/client";
import { Spinner } from "./ui";

/** Holds the place of a part of the page whose code is still on its way. */
export function Waiting() {
  const { t } = useT();
  return (
    <div className="grid h-full min-h-80 place-items-center">
      <Spinner label={t("state.loading")} />
    </div>
  );
}
