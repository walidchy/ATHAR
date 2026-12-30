import { numbersIn } from "@/lib/beside";

/**
 * How to reach somebody, as they wrote it. Each number reads left to right whatever the words around it, and is an
 * element of its own and not a run of invisible marks: a number copied from here is the number and nothing else.
 */
export function Reach({ text }: { text: string | null }) {
  return (
    <bdi>
      {numbersIn(text ?? "").map((part, at) =>
        at % 2 ? (
          <bdi key={at} dir="ltr">
            {part}
          </bdi>
        ) : (
          part
        ),
      )}
    </bdi>
  );
}
