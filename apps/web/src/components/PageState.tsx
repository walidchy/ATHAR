import type { ReactNode } from "react";

/**
 * A page that has nothing of its own to show: it does not exist, it is not the visitor's, or its
 * data could not be read. One sentence says which, and what follows is the way out.
 */
export function PageState({
  mark,
  title,
  body,
  children,
}: {
  mark?: ReactNode;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <div className="wrap-narrow flex flex-col items-center py-24 text-center">
      {mark}
      <h1 className={mark ? "title-page mt-6" : "title-page"}>{title}</h1>
      <p className="mt-4 max-w-[52ch] text-lg text-muted">{body}</p>
      {children && <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}
