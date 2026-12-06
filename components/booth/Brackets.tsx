import { cn } from "@/lib/utils";

/** Four viewfinder corner marks. */
export function Brackets({ className }: { className?: string }) {
  const corner =
    "absolute h-5 w-5 border-white/75 transition-colors";
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-4 z-[5]", className)}
    >
      <span className={cn(corner, "left-0 top-0 rounded-tl-md border-l-2 border-t-2")} />
      <span className={cn(corner, "right-0 top-0 rounded-tr-md border-r-2 border-t-2")} />
      <span className={cn(corner, "bottom-0 left-0 rounded-bl-md border-b-2 border-l-2")} />
      <span className={cn(corner, "bottom-0 right-0 rounded-br-md border-b-2 border-r-2")} />
    </div>
  );
}
