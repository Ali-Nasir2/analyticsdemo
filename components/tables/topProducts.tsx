import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function TopProducts({ rows }: { rows: any[] }) {
  return (
    <Card>
      <CardHeader className="flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold">Top Products</div>
          <div className="text-xs text-muted">By revenue (rolling window)</div>
        </div>
        <Badge tone="accent">Revenue</Badge>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted">
              <tr className="border-b border-border/50">
                <th className="py-2 text-left font-medium">Product</th>
                <th className="py-2 text-left font-medium">Category</th>
                <th className="py-2 text-right font-medium">Purchases</th>
                <th className="py-2 text-right font-medium">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {(rows ?? []).slice(0, 8).map((r: any) => (
                <tr key={r.productId} className="border-b border-border/30 last:border-0">
                  <td className="py-2">
                    <div className="font-medium">{r.name}</div>
                    <div className="text-xs text-muted">{r.productId}</div>
                  </td>
                  <td className="py-2 text-muted">{r.category}</td>
                  <td className="py-2 text-right tabular-nums">{r.purchases}</td>
                  <td className="py-2 text-right tabular-nums">${Number(r.revenue).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
