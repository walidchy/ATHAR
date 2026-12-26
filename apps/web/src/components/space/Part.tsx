import type { ReactNode } from "react";

/** A part of a page: its name and what there is to know about it on one side, the thing itself on the other. */
export function Part({
  id,
  title,
  note,
  children,
}: {
  id: string;
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="grid scroll-mt-24 gap-x-12 gap-y-5 border-t border-line py-10 lg:grid-cols-[15rem_minmax(0,1fr)]"
    >
      <div>
        <h2 id={`${id}-title`} className="text-[1.5rem]">
          {title}
        </h2>
        {note && <div className="mt-3 text-[0.95rem] text-muted">{note}</div>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
