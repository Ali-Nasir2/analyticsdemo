"use client";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Activity, Zap, X } from "lucide-react";

function icon(type: string) {
  if (type === "revenue_spike") return <Zap className="h-4 w-4" />;
  if (type === "error_burst") return <AlertTriangle className="h-4 w-4" />;
  return <Activity className="h-4 w-4" />;
}

function tone(sev: string) {
  if (sev === "critical") return "danger";
  if (sev === "warn") return "warn";
  return "accent";
}

export function AlertsPanel({ alerts, onDismiss }: { alerts: any[]; onDismiss: (id: string) => void }) {
  return (
    <Card className="sticky top-4">
      <CardHeader className="flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold">Alerts</div>
          <div className="text-xs text-muted">Live anomaly detection</div>
        </div>
        <Badge tone={alerts?.length ? "warn" : "muted"}>{alerts?.length ? `${alerts.length} active` : "None"}</Badge>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="space-y-2">
          {(alerts ?? []).length === 0 && (
            <div className="text-sm text-muted border border-border/40 bg-white/3 rounded-xl p-3">
              Quiet right now. If you want drama, try “Error Burst” or “Inject Spike”.
            </div>
          )}
          {(alerts ?? []).map((a: any) => (
            <div key={a.id} className="flex items-start justify-between gap-3 rounded-xl border border-border/40 bg-white/3 p-3">
              <div className="flex gap-3">
                <div className="mt-0.5 text-fg/80">{icon(a.type)}</div>
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone={tone(a.severity) as any}>{a.severity}</Badge>
                    <div className="text-sm font-medium">{a.type.replaceAll("_"," ")}</div>
                  </div>
                  <div className="text-sm text-muted mt-1">{a.message}</div>
                  <div className="text-xs text-muted mt-1">{new Date(a.tsMs).toLocaleTimeString()}</div>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => onDismiss(a.id)} aria-label="Dismiss alert">
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
