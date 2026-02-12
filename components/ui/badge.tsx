import * as React from "react";
import { cn } from "./cn";

export function Badge({ className, tone="muted", ...props }: React.HTMLAttributes<HTMLSpanElement> & { tone?: "muted"|"accent"|"warn"|"danger"|"ok" }) {
  const tones: Record<string,string> = {
    muted: "bg-white/6 text-muted border-border/60",
    accent: "bg-accent/12 text-fg border-accent/25",
    warn: "bg-warn/12 text-fg border-warn/25",
    danger: "bg-danger/12 text-fg border-danger/25",
    ok: "bg-ok/12 text-fg border-ok/25",
  };
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-xs", tones[tone], className)} {...props} />
  );
}
