import { Star } from "@/components/Logo";

export default function Loading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="…">
      <Star size={40} className="animate-spin text-[var(--env-accent)] [animation-duration:1.8s]" />
    </div>
  );
}
