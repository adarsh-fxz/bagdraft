"use client";

import { useEffect, useRef, useState } from "react";

import { Button, buttonStyle } from "@/components/ui/button";
import { useCopy } from "@/hooks/use-copy";
import { cardPath, postOnX } from "@/lib/share";

interface ShareDialogProps {
  title: string;
  roomId: bigint;
  /** What the message says; the link to the room follows it. */
  text: string;
  /** What the picture shows, for people who cannot see it. */
  alt: string;
  /** Whether the picture can be drawn yet. */
  ready?: boolean;
  /** A result is for everyone on X, an invitation is for friends in a chat. */
  main: "post" | "link";
  onClose: () => void;
}

type Card = "loading" | "shown" | "failed";

const WIDE = "flex-1 portrait:order-first portrait:basis-full";
const NARROW = "portrait:flex-1 portrait:px-3";
const PHONE = "portrait:h-11.5 portrait:text-base";

/** Shows a message as friends will see it, with ways to copy it or to post it. */
export function ShareDialog(props: ShareDialogProps) {
  const { title, roomId, text, alt, ready = true, main, onClose } = props;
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

  const post = (
    <a
      key="post"
      href={postOnX(text, url)}
      target="_blank"
      rel="noreferrer"
      className={`${buttonStyle(main === "post" ? "primary" : "raised")} ${main === "post" ? WIDE : NARROW} ${PHONE}`}
    >
      Share on X
    </a>
  );
  const copyLink = (
    <Button
      key="link"
      variant={main === "link" ? "primary" : "raised"}
      onClick={() => link.copy(`${text} ${url}`)}
      className={`${main === "link" ? WIDE : NARROW} ${PHONE}`}
    >
      {link.failed ? "Could not copy" : link.copied ? "Copied" : "Copy link"}
    </Button>
  );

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
            {title}
          </h2>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="-mr-2 px-2 py-1 text-base font-semibold text-mute hover:text-chalk"
          >
            Close
          </button>
        </div>

        <p className="mt-3 text-base text-pretty text-[#dce6f0]">{text}</p>
        <div className="mt-3 overflow-hidden rounded-xl bg-board-raised ring-1 ring-line">
          <div className="relative aspect-[1200/630]">
            {ready && card !== "failed" && (
              // eslint-disable-next-line @next/next/no-img-element -- already drawn at its size.
              <img
                src={picture}
                alt={alt}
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
                    : "Your picture is ready once the prizes are paid…"}
              </p>
            )}
          </div>
          <p className="truncate px-4 py-2.5 text-sm font-semibold text-mute">
            {url.replace(/^https?:\/\//, "")}
          </p>
        </div>

        <div className="mt-5 flex gap-3 portrait:mt-4 portrait:flex-wrap portrait:gap-2">
          {main === "post" ? post : copyLink}
          <Button
            variant="raised"
            onClick={copyPicture}
            disabled={card !== "shown"}
            className={`${NARROW} ${PHONE}`}
          >
            {image.failed ? "Could not copy" : image.copied ? "Copied" : "Copy picture"}
          </Button>
          {main === "post" ? copyLink : post}
        </div>
      </div>
    </dialog>
  );
}
