"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/Button";
import { useToast } from "@/components/Providers";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { lessonHref } from "@/lib/learn";

/**
 * Opens the lesson a learner should read next. The first time a signed-in learner starts a
 * course it is written down, so the course shows on their wall before any lesson is finished.
 */
export function StartButton({
  course,
  lesson,
  label,
  enrol,
}: {
  course: string;
  lesson: string;
  label: string;
  enrol: boolean;
}) {
  const { t } = useT();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const href = lessonHref(course, lesson);

  if (!enrol)
    return (
      <Link href={href} className="btn btn-gold">
        {label}
      </Link>
    );
  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api.post(`/courses/${course}/enroll`);
      router.push(href);
    } catch (error) {
      // a session that ended in the meantime reads the lesson as a visitor
      if (error instanceof ApiError && error.status === 401) return router.push(href);
      toast(t("learn.course.failed"), "warn");
      setBusy(false);
    }
  };
  return (
    <Button className="btn btn-gold" onClick={start} busy={busy}>
      {label}
    </Button>
  );
}
