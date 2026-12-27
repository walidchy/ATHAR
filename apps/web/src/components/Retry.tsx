"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/Button";

/** Asks the server for the page again, in place of reloading the whole site. */
export function Retry({ label }: { label: string }) {
  const router = useRouter();
  const [asking, start] = useTransition();
  return (
    <Button className="btn" busy={asking} onClick={() => start(() => router.refresh())}>
      {label}
    </Button>
  );
}
