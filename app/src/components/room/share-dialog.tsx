"use client";

import { useEffect, useRef, useState } from "react";

import { Button, buttonStyle } from "@/components/ui/button";
import { useCopy } from "@/hooks/use-copy";
import { cardPath, postOnX } from "@/lib/share";

interface ShareDialogProps {
  roomId: bigint;
  /** What the post says; the link to the room follows it. */
  text: string;
  /** The room is back on Solana, so its picture shows the result. */
  ready: boolean;
  onClose: () => void;
}

type Card = "loading" | "shown" | "failed";

/** The picture that a shared link shows, with ways to copy it or to post it. */
export function ShareDialog({ roomId, text, ready, onClose }: ShareDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [card, setCard] = useState<Card>("loading");
  const image = useCopy();
  const link = useCopy();
  const url = `${window.location.origin}/room/${roomId}`;
  const picture = cardPath(roomId);

  useEffect(() => dialog.current?.showModal(), []);

  const copyPicture = () =>
    image.copyPicture(async () => {
      const response = await fetch(picture);
      if (!response.ok) throw new Error(`share picture: HTTP ${response.status}`);
      return response.blob();
    });

  return (
    <dialog
      ref={dialog}
      aria-labelledby="share-title"
      onClose={onClose}
      onClick={(event) => {
        // The content fills the dialog, so only its backdrop is hit directly.
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
      className="m-auto w-160 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-board text-left text-chalk shadow-panel ring-1 ring-line backdrop:bg-navy/75"
    >
      <div className="p-6 portrait:p-4">
        <div className="flex items-center justify-between">
          <h2 id="share-title" className="font-display text-2xl font-extrabold">
            Share this result
          </h2>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="-mr-2 px-2 py-1 text-base font-semibold text-mute hover:text-chalk"
          >
            Close
          </button>
        </div>

        <div className="relative mt-4 aspect-[1200/630] overflow-hidden rounded-xl bg-board-raised">
          {ready && card !== "failed" && (
            // eslint-disable-next-line @next/next/no-img-element -- already drawn at its size.
            <img
              src={picture}
              alt="The final standings of this room"
              width={1200}
              height={630}
              onLoad={() => setCard("shown")}
              onError={() => setCard("failed")}
              className={`size-full transition-opacity duration-300 ${card === "shown" ? "" : "opacity-0"}`}
            />
          )}
          {card !== "shown" && (
            <p
              role="status"
              className="absolute inset-0 grid place-items-center px-6 text-center text-base text-mute"
            >
              {card === "failed"
                ? "The picture could not be drawn. The link still works."
                : ready
                  ? "Drawing your picture…"
                  : "The picture is ready once the room is back on Solana…"}
            </p>
          )}
        </div>
        <p className="mt-3 text-base text-pretty text-mute">{text}</p>

        <div className="mt-5 flex gap-3 portrait:flex-wrap portrait:gap-2">
          <a
            href={postOnX(text, url)}
            target="_blank"
            rel="noreferrer"
            className={`${buttonStyle()} flex-1 portrait:h-11.5 portrait:basis-full portrait:text-base`}
          >
            Share on X
          </a>
          <Button
            variant="raised"
            onClick={copyPicture}
            disabled={card !== "shown"}
            className="portrait:h-11.5 portrait:flex-1 portrait:px-3 portrait:text-base"
          >
            {image.failed ? "Could not copy" : image.copied ? "Copied" : "Copy picture"}
          </Button>
          <Button
            variant="raised"
            onClick={() => link.copy(`${text} ${url}`)}
            className="portrait:h-11.5 portrait:flex-1 portrait:px-3 portrait:text-base"
          >
            {link.failed ? "Could not copy" : link.copied ? "Copied" : "Copy link"}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
