import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { BoothClient } from "@/components/booth/BoothClient";
import { normalizeRoomId } from "@/lib/booth/room";

export const metadata: Metadata = { title: "Booth — Duo Booth" };

export default async function BoothPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  const normalized = normalizeRoomId(roomId);
  if (!normalized) redirect("/");
  return <BoothClient roomId={normalized} />;
}
