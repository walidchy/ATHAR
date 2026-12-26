"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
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
  const arrow = <ArrowRight size={17} aria-hidden="true" className="rtl:rotate-180" />;

  if (!enrol)
    return (
      <Link href={href} className="btn btn-env w-full justify-center">
        {label}
        {arrow}
      </Link>
    );
  const start = async () => {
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
    <button type="button" className="btn btn-env w-full justify-center" onClick={start} disabled={busy}>
      {label}
      {arrow}
    </button>
  );
}
