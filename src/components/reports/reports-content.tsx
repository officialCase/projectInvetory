"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format, subMonths } from "date-fns";
import { toast } from "sonner";

const defaultFrom = format(subMonths(new Date(), 1), "yyyy-MM-dd");
const defaultTo = format(new Date(), "yyyy-MM-dd");

function downloadReport(type: string, from: string, to: string) {
  const params = new URLSearchParams({ type, from, to });
  const url = `/api/reports/export?${params}`;
  fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error("Export failed");
      return res.blob();
    })
    .then((blob) => {
      const filename = type === "inventory" ? `inventory-report-${format(new Date(), "yyyy-MM-dd")}.xlsx` : `${type}-report-${from}-${to}.xlsx`;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success("Report downloaded");
    })
    .catch(() => toast.error("Export failed"));
}

export function ReportsContent() {
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const { data: auditRows, isLoading: auditLoading } = useQuery({
    queryKey: ["auditFinancial"],
    queryFn: () => api.getAuditFinancial(),
  });
  const filteredAudit =
    auditRows?.filter((row) => (!from || row.date >= from) && (!to || row.date <= to)) ?? [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Reports</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Date range</CardTitle>
          <CardContent className="pt-2">
            <div className="flex flex-wrap items-end gap-4">
              <div className="grid gap-2">
                <Label>From</Label>
                <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label>To</Label>
                <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
            </div>
          </CardContent>
        </CardHeader>
      </Card>

      <Tabs defaultValue="order">
        <TabsList>
          <TabsTrigger value="order">Order Report</TabsTrigger>
          <TabsTrigger value="profit">Profit Report</TabsTrigger>
          <TabsTrigger value="inventory">Inventory Report</TabsTrigger>
          <TabsTrigger value="tax">Tax Report</TabsTrigger>
          <TabsTrigger value="audit">Financial Audit</TabsTrigger>
        </TabsList>
        <TabsContent value="order" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Order Report</CardTitle>
              <Button onClick={() => downloadReport("order", from, to)}>Export to Excel</Button>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Orders from {from} to {to}. Export to download.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="profit" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Profit Report</CardTitle>
              <Button onClick={() => downloadReport("profit", from, to)}>Export to Excel</Button>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Profit breakdown from {from} to {to}.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="inventory" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Inventory Report</CardTitle>
              <Button onClick={() => downloadReport("inventory", from, to)}>Export to Excel</Button>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Current inventory snapshot (date range does not apply).
              </p>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="tax" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Tax Report</CardTitle>
              <Button onClick={() => downloadReport("tax", from, to)}>Export to Excel</Button>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Summary of revenue and profit for the selected period.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="audit" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Financial Audit</CardTitle>
            </CardHeader>
            <CardContent>
              {auditLoading ? (
                <p className="text-sm text-muted-foreground">Loading audit records...</p>
              ) : filteredAudit.length === 0 ? (
                <p className="text-sm text-muted-foreground">No audit records in selected range.</p>
              ) : (
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="sticky top-0 bg-muted/95">
                        <TableHead className="min-w-[110px]">Date</TableHead>
                        <TableHead className="min-w-[220px]">Description</TableHead>
                        <TableHead className="text-right min-w-[120px]">Incoming</TableHead>
                        <TableHead className="text-right min-w-[120px]">Outgoing</TableHead>
                        <TableHead className="text-right min-w-[120px]">Total</TableHead>
                        <TableHead className="min-w-[200px]">Notes</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAudit.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell>{row.date}</TableCell>
                          <TableCell>{row.details || "-"}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {row.income.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {row.expense.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {row.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </TableCell>
                          <TableCell>{row.notes || "-"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
