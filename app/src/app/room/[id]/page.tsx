import { notFound } from "next/navigation";

import { RoomScreen } from "@/components/room/room-screen";
import { fetchDays } from "@/lib/market";

/** Prices of the past day change little in five minutes; one fetch serves every visitor. */
const DAYS_REVALIDATE_SECONDS = 300;

export default async function RoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  // Not awaited: the room appears at once and the price lines stream in.
  const days = fetchDays({ next: { revalidate: DAYS_REVALIDATE_SECONDS } }).catch(() => null);
  return <RoomScreen key={id} id={id} days={days} />;
}
