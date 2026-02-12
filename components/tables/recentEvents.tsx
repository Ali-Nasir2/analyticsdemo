import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

function tone(type: string) {
  if (type === "purchase") return "ok";
  if (type === "error") return "danger";
  if (type === "add_to_cart") return "accent";
  if (type === "refund") return "warn";
  return "muted";
}

export function RecentEvents({ events }: { events: any[] }) {
  return (
    <Card>
      <CardHeader className="flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold">Recent Events</div>
          <div className="text-xs text-muted">Last 30 events</div>
        </div>
        <Badge>Live</Badge>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="max-h-[320px] overflow-auto pr-1">
          <div className="space-y-2">
            {(events ?? []).slice(0, 30).map((e: any) => (
              <div key={e.eventId} className="flex items-center justify-between rounded-xl border border-border/40 bg-white/3 px-3 py-2">
                <div className="flex items-center gap-3 min-w-0">
                  <Badge tone={tone(e.eventType) as any} className="shrink-0">{e.eventType}</Badge>
                  <div className="min-w-0">
                    <div className="text-sm truncate">
                      {e.eventType === "purchase" ? `Purchase $${e.amount}` :
                       e.eventType === "error" ? `${e.service} ${e.statusCode}` :
                       e.page}
                    </div>
                    <div className="text-xs text-muted truncate">
                      {e.country}/{e.city} · {e.device} · {e.referrer} · {Math.round(e.latencyMs)}ms
                    </div>
                  </div>
                </div>
                <div className="text-xs text-muted tabular-nums">
                  {new Date(e.timestampMs).toLocaleTimeString(undefined, { minute: "2-digit", second: "2-digit" })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
