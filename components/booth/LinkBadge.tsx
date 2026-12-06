import type { LinkState, LinkStats } from "@/lib/webrtc/peer";
import { cn } from "@/lib/utils";

const LABEL: Record<LinkState, string> = {
  joining: "Joining…",
  waiting: "Waiting",
  connecting: "Connecting…",
  connected: "Connected",
  reconnecting: "Reconnecting…",
  full: "Booth full",
  error: "Offline",
};

/** Live round-trip time in milliseconds, so lag is visible rather than guessed at. */
export function LinkBadge({ link, stats }: { link: LinkState; stats: LinkStats | null }) {
  const rtt = link === "connected" && stats?.rttMs != null ? Math.round(stats.rttMs) : null;
  const tone =
    link !== "connected" ? "bg-amber-300"
    : rtt == null ? "bg-white/50"
    : rtt < 80 ? "bg-[#34C759]"
    : rtt < 160 ? "bg-amber-300"
    : "bg-[#ff453a]";

  return (
    <div
      className="glass-chip flex items-center gap-2 px-3 py-2 text-xs font-medium"
      title={stats ? `${stats.fps ? Math.round(stats.fps) + " fps" : ""} ${stats.kbps ? Math.round(stats.kbps) + " kbps" : ""}`.trim() : undefined}
    >
      <span className={cn("h-2 w-2 rounded-full", tone, link !== "connected" && "animate-pulse")} aria-hidden />
      {rtt != null ? (
        <>
          <span className="font-mono tabular-nums">{rtt} ms</span>
          <span className="hidden text-white/55 sm:inline">{stats?.relay ? "relay" : "direct"}</span>
        </>
      ) : (
        LABEL[link]
      )}
    </div>
  );
}
