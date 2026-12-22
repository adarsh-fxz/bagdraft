import type { ReactNode } from "react";

interface NoticeProps {
  title: string;
  children?: ReactNode;
  /** The way out: a link or a button. */
  action: ReactNode;
}

/** A short message in the middle of a game screen, with one way out. */
export function Notice({ title, children, action }: NoticeProps) {
  return (
    <section className="absolute top-75 left-1/2 w-120 -translate-x-1/2 rounded-2xl bg-board p-8 text-center shadow-panel portrait:top-60 portrait:w-85 portrait:p-6">
      <h1 className="font-display text-3xl font-extrabold">{title}</h1>
      {children && <p className="mt-3 text-lg text-mute portrait:text-base">{children}</p>}
      <div className="mt-6">{action}</div>
    </section>
  );
}
