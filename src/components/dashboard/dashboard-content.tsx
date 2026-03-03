"use client";

import { useOrders } from "@/hooks/use-orders";
import { useInventory } from "@/hooks/use-inventory";
import { useProducts } from "@/hooks/use-products";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { format } from "date-fns";

const today = format(new Date(), "yyyy-MM-dd");

function useDashboardData() {
  const orders = useOrders();
  const inventory = useInventory();
  const products = useProducts();

  const todayOrders = orders.data?.filter((o) => o.order_date === today) ?? [];
  const todayRevenue = todayOrders.reduce((s, o) => s + o.total_revenue, 0);
  const todayProfit = todayOrders.reduce((s, o) => s + o.net_profit, 0);
  const stockValue =
    inventory.data
      ? inventory.data.reduce((sum, inv) => {
          const p = (inv as { products?: { cost?: number } }).products ?? products.data?.find((x: { id: string }) => x.id === inv.product_id);
          return sum + (inv.current_stock * (p?.cost ?? 0));
        }, 0)
      : 0;

  const channelData =
    orders.data?.reduce(
      (acc, o) => {
        const i = acc.findIndex((c) => c.channel === o.channel);
        if (i >= 0) {
          acc[i].revenue += o.total_revenue;
          acc[i].profit += o.net_profit;
        } else {
          acc.push({ channel: o.channel, revenue: o.total_revenue, profit: o.net_profit });
        }
        return acc;
      },
      [] as { channel: string; revenue: number; profit: number }[]
    ) ?? [];

  const lowStockThreshold = 5;
  const lowStockItems =
    inventory.data
      ? inventory.data
          .filter((inv) => inv.current_stock < lowStockThreshold)
          .map((inv) => {
            const p = (inv as { products?: { sku_code?: string; name?: string } }).products ?? products.data?.find((x: { id: string }) => x.id === inv.product_id);
            return {
              sku: p?.sku_code ?? "-",
              name: p?.name ?? "-",
              stock: inv.current_stock,
            };
          })
      : [];

  return {
    todayRevenue,
    todayProfit,
    todayOrdersCount: todayOrders.length,
    stockValue,
    channelData,
    lowStockItems,
    isLoading: orders.isLoading || inventory.isLoading,
  };
}

export function DashboardContent() {
  const data = useDashboardData();

  if (data.isLoading) {
    return <div className="text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              ฿{data.todayRevenue.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today Profit</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              ฿{data.todayProfit.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Orders Today</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{data.todayOrdersCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Stock Value</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              ฿{data.stockValue.toLocaleString()}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Revenue by Channel</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.channelData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="channel" />
                  <YAxis />
                  <Tooltip formatter={(v: number) => [`฿${Number(v).toLocaleString()}`, ""]} />
                  <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Low Stock Alert</CardTitle>
          </CardHeader>
          <CardContent>
            {data.lowStockItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">No low stock items.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>SKU</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.lowStockItems.map((row) => (
                    <TableRow key={row.sku}>
                      <TableCell className="font-medium">{row.sku}</TableCell>
                      <TableCell>{row.name}</TableCell>
                      <TableCell className="text-right tabular-nums">{row.stock}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
