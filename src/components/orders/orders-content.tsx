"use client";

import { useState } from "react";
import { useOrderLedger } from "@/hooks/use-orders";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function OrdersContent() {
  const { data: rows, isLoading } = useOrderLedger();
  const [channelFilter, setChannelFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "Inflow" | "Outflow">("all");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState("25");

  const channels = Array.from(new Set((rows ?? []).map((r) => r.sales_channel).filter(Boolean)));
  const filtered = (rows ?? []).filter((r) => {
    const byChannel = channelFilter === "all" ? true : r.sales_channel === channelFilter;
    const byType = typeFilter === "all" ? true : r.type === typeFilter;
    const q = keyword.trim().toLowerCase();
    const byKeyword =
      !q ||
      r.sku.toLowerCase().includes(q) ||
      r.product_name.toLowerCase().includes(q) ||
      r.sales_channel.toLowerCase().includes(q);
    return byChannel && byType && byKeyword;
  });
  const perPage = Number(pageSize);
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Orders</h1>

      <div className="flex flex-wrap items-end gap-2">
        <div className="w-[220px]">
          <Input
            placeholder="Search SKU / product / channel"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>
        <div className="w-[180px]">
          <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as "all" | "Inflow" | "Outflow")}>
            <SelectTrigger>
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="Inflow">Inflow</SelectItem>
              <SelectItem value="Outflow">Outflow</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="w-[220px]">
          <Select value={channelFilter} onValueChange={setChannelFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Sales channel" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All channels</SelectItem>
              {channels.map((ch) => (
                <SelectItem key={ch} value={ch}>
                  {ch}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-[130px]">
          <Select
            value={pageSize}
            onValueChange={(v) => {
              setPageSize(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Rows" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="25">25 / page</SelectItem>
              <SelectItem value="50">50 / page</SelectItem>
              <SelectItem value="100">100 / page</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Loading...</p>
      ) : filtered.length === 0 ? (
        <p className="text-muted-foreground">No orders found.</p>
      ) : (
        <div className="space-y-3">
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="sticky top-0 bg-muted/95 backdrop-blur">
                  <TableHead className="min-w-[110px]">Date</TableHead>
                  <TableHead className="min-w-[120px]">Product</TableHead>
                  <TableHead className="min-w-[220px]">Product Name</TableHead>
                  <TableHead className="min-w-[170px]">SKU</TableHead>
                  <TableHead className="min-w-[100px]">Type</TableHead>
                  <TableHead className="text-right min-w-[110px]">Inflow Qty</TableHead>
                  <TableHead className="text-right min-w-[110px]">Outflow Qty</TableHead>
                  <TableHead className="min-w-[160px]">Sales Channel</TableHead>
                  <TableHead className="text-right min-w-[120px]">Sales</TableHead>
                  <TableHead className="min-w-[180px]">Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{row.date}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{row.product}</Badge>
                    </TableCell>
                    <TableCell>{row.product_name}</TableCell>
                    <TableCell className="font-mono">{row.sku}</TableCell>
                    <TableCell>
                      <Badge
                        className={
                          row.type === "Inflow"
                            ? "border-transparent bg-accent text-accent-foreground shadow hover:bg-accent/80"
                            : "border-transparent bg-primary text-primary-foreground shadow hover:bg-primary/80"
                        }
                      >
                        {row.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{row.inflow_quantity || ""}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.outflow_quantity || ""}</TableCell>
                    <TableCell>{row.sales_channel || "-"}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.sales > 0 ? `฿${row.sales.toLocaleString()}` : "-"}
                    </TableCell>
                    <TableCell className="min-w-[180px]">
                      {row.notes?.trim() ? row.notes : "-"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex items-center justify-between text-sm">
            <p className="text-muted-foreground">
              Showing {(currentPage - 1) * perPage + 1}-
              {Math.min(currentPage * perPage, filtered.length)} of {filtered.length}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
                Prev
              </Button>
              <span className="text-muted-foreground">
                Page {currentPage} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages}
                onClick={() => setPage(currentPage + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
