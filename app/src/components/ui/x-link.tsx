import { X_HANDLE } from "@/lib/share";

import { XLogo } from "./icons";

/**
 * The game's account on X: a round logo that opens to its left and shows the handle, for a
 * mouse or the keyboard. The logo itself stays where it is, so nothing moves under the
 * pointer. A tap opens the page at once, as touch screens have no hover.
 */
export function XLink({ className = "" }: { className?: string }) {
  return (
    <a
      href={`https://x.com/${X_HANDLE}`}
      target="_blank"
      rel="noreferrer"
      aria-label={`@${X_HANDLE} on X`}
      className={`group flex h-11 w-fit items-center rounded-full bg-board text-sm font-semibold ring-1 ring-line transition-colors duration-500 hover:bg-board-raised ${className}`}
    >
      <span className="grid grid-cols-[0fr] opacity-0 transition-[grid-template-columns,opacity] duration-500 ease-in-out group-hover:grid-cols-[1fr] group-hover:opacity-100 group-focus-visible:grid-cols-[1fr] group-focus-visible:opacity-100 motion-reduce:transition-none">
        <span className="flex justify-end overflow-hidden whitespace-nowrap">
          <span className="pl-5">@{X_HANDLE}</span>
        </span>
      </span>
      <span className="grid size-11 place-items-center">
        <XLogo />
      </span>
    </a>
  );
}
