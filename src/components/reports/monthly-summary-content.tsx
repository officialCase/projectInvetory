"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { format, subMonths } from "date-fns";
import * as XLSX from "xlsx";
import { toast } from "sonner";

function getMonthOptions() {
  const options: string[] = [];
  for (let i = 0; i < 12; i++) {
    const d = subMonths(new Date(), i);
    options.push(format(d, "yyyy-MM"));
  }
  return options;
}

export function MonthlySummaryContent() {
  const [month, setMonth] = useState(format(new Date(), "yyyy-MM"));

  const { data, isLoading } = useQuery({
    queryKey: ["monthlySummary", month],
    queryFn: () => api.getMonthlySummary(month),
  });

  const totalRevenue = data?.totalRevenue ?? 0;
  const netProfit = data?.netProfit ?? 0;
  const totalOrders = data?.totalOrders ?? 0;
  const revenueByChannel = data?.revenueByChannel ?? [];
  const bestSellerEntries = data?.bestSellerEntries ?? [];
  const stockValue = data?.stockValue ?? 0;
  const nearOutOfStock = data?.nearOutOfStock ?? [];

  const handleExportMonthly = () => {
    const wb = XLSX.utils.book_new();
    const wsData = [
      ["Monthly Summary", month],
      [],
      ["Total Revenue", totalRevenue],
      ["Net Profit", netProfit],
      ["Total Orders", totalOrders],
      ["Stock Value", stockValue],
      [],
      ["Revenue by Channel"],
      ...revenueByChannel.map((r: { channel: string; revenue: number }) => [r.channel, r.revenue]),
      [],
      ["Best Sellers"],
      ...bestSellerEntries.map((e) => [
        e.product?.sku_code,
        e.product?.name,
        e.quantity,
      ]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, "Summary");
    XLSX.writeFile(wb, `monthly-summary-${month}.xlsx`);
    toast.success("Report downloaded");
  };

  if (isLoading) {
    return <p className="text-muted-foreground">Loading...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Monthly Summary</h1>
        <div className="flex items-center gap-2">
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {getMonthOptions().map((m) => (
                <SelectItem key={m} value={m}>
                  {format(new Date(m + "-01"), "MMMM yyyy")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={handleExportMonthly}>Export monthly report</Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">฿{totalRevenue.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Net Profit</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">฿{netProfit.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">{totalOrders}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Stock Value</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">฿{stockValue.toLocaleString()}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Revenue by Channel</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueByChannel}>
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
            <CardTitle>Profit by Channel</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueByChannel}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="channel" />
                  <YAxis />
                  <Tooltip formatter={(v: number) => [`฿${Number(v).toLocaleString()}`, ""]} />
                  <Bar dataKey="profit" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Best Seller SKU</CardTitle>
          </CardHeader>
          <CardContent>
            {bestSellerEntries.length === 0 ? (
              <p className="text-sm text-muted-foreground">No orders in this month.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>SKU</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Qty sold</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bestSellerEntries.map((e) => (
                    <TableRow key={e.product?.id ?? e.quantity}>
                      <TableCell className="font-mono">{e.product?.sku_code ?? "-"}</TableCell>
                      <TableCell>{e.product?.name ?? "-"}</TableCell>
                      <TableCell className="text-right tabular-nums">{e.quantity}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Near Out-of-Stock</CardTitle>
          </CardHeader>
          <CardContent>
            {nearOutOfStock.length === 0 ? (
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
                  {nearOutOfStock.map((row: { sku: string; name: string; stock: number }) => (
                    <TableRow key={row.sku}>
                      <TableCell className="font-mono">{row.sku}</TableCell>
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
