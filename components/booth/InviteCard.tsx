"use client";

import Link from "next/link";
import { Check, Copy, Share2 } from "lucide-react";
import { useCopy } from "@/hooks/useCopy";
import { SOLO_ROOM } from "@/lib/booth/config";

/** Shown over the partner's half until someone joins. */
export function InviteCard({
  roomId, roomUrl, localOnly, connectionError,
}: { roomId: string; roomUrl: string; localOnly: boolean; connectionError: boolean }) {
  const { copied, copy } = useCopy();
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  const text = `Join me in the photo booth: ${roomUrl}`;

  return (
    <div className="absolute inset-y-0 right-0 z-10 grid w-1/2 place-items-center p-2 sm:p-4">
      <div className="glass flex w-full max-w-[18rem] flex-col gap-2.5 rounded-2xl p-3 text-white sm:gap-3 sm:p-4">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-300/70" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-300" />
          </span>
          <p className="text-xs font-medium sm:text-sm">Waiting for your partner</p>
        </div>

        <p className="hidden text-xs text-white/60 sm:block">
          Send this link or share the code <span className="font-mono text-white">{roomId}</span>. Either of you can open
          it on any phone or laptop.
        </p>

        <button
          onClick={() => copy(roomUrl)}
          className="focus-ring flex items-center justify-center gap-1.5 rounded-full bg-white px-3 py-2 text-xs font-medium text-charcoal transition-transform active:scale-95 sm:text-sm"
        >
          {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
          {copied ? "Link copied" : "Copy invite link"}
        </button>

        <div className="grid grid-cols-2 gap-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(text)}`}
            target="_blank" rel="noreferrer"
            className="glass-chip focus-ring flex items-center justify-center px-2 py-1.5 text-xs font-medium"
          >
            WhatsApp
          </a>
          {canShare ? (
            <button
              onClick={() => navigator.share({ title: "Duo Booth", text: "Join me in the photo booth", url: roomUrl }).catch(() => undefined)}
              className="glass-chip focus-ring flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium"
            >
              <Share2 className="h-3 w-3" aria-hidden /> Share
            </button>
          ) : (
            <Link href={`/booth/${SOLO_ROOM}`} className="glass-chip focus-ring flex items-center justify-center px-2 py-1.5 text-xs font-medium">
              Shoot solo
            </Link>
          )}
        </div>

        {canShare && (
          <Link href={`/booth/${SOLO_ROOM}`} className="hidden text-center text-xs text-white/55 underline-offset-4 hover:underline sm:block">
            Shoot solo instead
          </Link>
        )}

        {(localOnly || connectionError) && (
          <p className="rounded-lg bg-amber-300/10 px-2.5 py-2 text-[11px] leading-snug text-amber-100/90">
            {localOnly
              ? "Same-browser test mode: this deployment has no Supabase signaling settings, so a second device cannot join yet. Add the Supabase URL and publishable/anon key in your hosting environment, then redeploy."
              : "Signaling could not connect to Supabase. Check the deployment URL and publishable/anon key, then reload this booth."}
          </p>
        )}
      </div>
    </div>
  );
}
