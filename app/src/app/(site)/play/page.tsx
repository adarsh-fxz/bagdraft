import type { Metadata } from "next";

import { OpenRoomForm } from "@/components/play/open-room-form";
import { RoomList } from "@/components/play/room-list";

export const metadata: Metadata = { title: "BAGDRAFT: play with friends" };

export default function PlayPage() {
  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <h1 className="font-display text-5xl font-extrabold sm:text-6xl">Play with friends</h1>
      <div className="mt-10 grid items-start gap-12 lg:grid-cols-[22rem_1fr]">
        <OpenRoomForm />
        <RoomList />
      </div>
    </main>
  );
}
