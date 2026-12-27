import { CircleCheck, TriangleAlert } from "lucide-react";
import { Star } from "@/components/Logo";

export type Tone = "info" | "warn" | "ok";

/** The sign in front of a message. The colour only repeats what the shape already says. */
export function Sign({ tone, size = 19, className }: { tone: Tone; size?: number; className?: string }) {
  if (tone === "info") return <Star size={size - 1} className={className} />;
  const Mark = tone === "ok" ? CircleCheck : TriangleAlert;
  return <Mark size={size} aria-hidden="true" className={className} />;
}
