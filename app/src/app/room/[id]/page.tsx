import { notFound } from "next/navigation";

import { RoomView } from "@/components/room/room-view";

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  return (
    <main className="mx-auto max-w-6xl px-5 py-10">
      <RoomView id={BigInt(id)} />
    </main>
  );
}
