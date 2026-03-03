"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format } from "date-fns";
import { toast } from "sonner";

type FormState = {
  date: string;
  details: string;
  income: string;
  expense: string;
  total: string;
  notes: string;
};

const initialForm: FormState = {
  date: format(new Date(), "yyyy-MM-dd"),
  details: "",
  income: "",
  expense: "",
  total: "",
  notes: "",
};

export function FinancialAuditContent() {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(initialForm);
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState("25");

  const { data: rows, isLoading } = useQuery({
    queryKey: ["auditFinancial"],
    queryFn: () => api.getAuditFinancial(),
  });

  const addRecord = useMutation({
    mutationFn: () => {
      const income = Number(form.income || 0);
      const expense = Number(form.expense || 0);
      const computedTotal = income - expense;
      const total = form.total ? Number(form.total) : computedTotal;
      return api.addAuditFinancial({
        date: form.date,
        details: form.details.trim(),
        income,
        expense,
        total,
        notes: form.notes.trim(),
      });
    },
    onSuccess: () => {
      toast.success("Financial record added");
      setForm((prev) => ({ ...initialForm, date: prev.date }));
      qc.invalidateQueries({ queryKey: ["auditFinancial"] });
    },
    onError: (e) => {
      toast.error(e instanceof Error ? e.message : "Failed to add financial record");
    },
  });

  const totals = useMemo(() => {
    const list = rows ?? [];
    const incoming = list.reduce((sum, r) => sum + r.income, 0);
    const outgoing = list.reduce((sum, r) => sum + r.expense, 0);
    return {
      incoming,
      outgoing,
      balance: incoming - outgoing,
    };
  }, [rows]);
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (rows ?? []).filter((r) => {
      const byFrom = !from || r.date >= from;
      const byTo = !to || r.date <= to;
      const bySearch =
        !q || r.details.toLowerCase().includes(q) || r.notes.toLowerCase().includes(q) || r.date.includes(q);
      return byFrom && byTo && bySearch;
    });
  }, [rows, search, from, to]);
  const perPage = Number(pageSize);
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const paginatedRows = filteredRows.slice((currentPage - 1) * perPage, currentPage * perPage);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Financial Audit</h1>
        <p className="text-muted-foreground mt-1">
          Track daily financial records for budget management.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Incoming</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold tabular-nums">
            {totals.incoming.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Outgoing</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold tabular-nums">
            {totals.outgoing.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Balance</CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold tabular-nums">
            {totals.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add Financial Record</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4 md:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              addRecord.mutate();
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor="audit-date">Date</Label>
              <Input
                id="audit-date"
                type="date"
                value={form.date}
                onChange={(e) => setForm((s) => ({ ...s, date: e.target.value }))}
                required
              />
            </div>
            <div className="grid gap-2 md:col-span-2">
              <Label htmlFor="audit-details">Description</Label>
              <Input
                id="audit-details"
                value={form.details}
                onChange={(e) => setForm((s) => ({ ...s, details: e.target.value }))}
                placeholder="e.g. Vendor payment / transfer / ad spend"
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="audit-incoming">Incoming</Label>
              <Input
                id="audit-incoming"
                type="number"
                min={0}
                step="0.01"
                value={form.income}
                onChange={(e) => setForm((s) => ({ ...s, income: e.target.value }))}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="audit-outgoing">Outgoing</Label>
              <Input
                id="audit-outgoing"
                type="number"
                min={0}
                step="0.01"
                value={form.expense}
                onChange={(e) => setForm((s) => ({ ...s, expense: e.target.value }))}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="audit-total">Total (optional override)</Label>
              <Input
                id="audit-total"
                type="number"
                step="0.01"
                value={form.total}
                onChange={(e) => setForm((s) => ({ ...s, total: e.target.value }))}
                placeholder="auto = incoming - outgoing"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="audit-notes">Notes</Label>
              <Input
                id="audit-notes"
                value={form.notes}
                onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))}
              />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={addRecord.isPending}>
                {addRecord.isPending ? "Saving..." : "Add Record"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Records</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-wrap items-end gap-2">
            <Input
              className="w-[260px]"
              placeholder="Search date / description / notes"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <div className="grid gap-1">
              <Label className="text-xs text-muted-foreground">From</Label>
              <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
            </div>
            <div className="grid gap-1">
              <Label className="text-xs text-muted-foreground">To</Label>
              <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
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
            <p className="text-sm text-muted-foreground">Loading...</p>
          ) : !filteredRows.length ? (
            <p className="text-sm text-muted-foreground">No financial records yet.</p>
          ) : (
            <div className="space-y-3">
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="sticky top-0 bg-muted/95">
                      <TableHead>Date</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Incoming</TableHead>
                      <TableHead className="text-right">Outgoing</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Notes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedRows.map((row) => (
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
              <div className="flex items-center justify-between text-sm">
                <p className="text-muted-foreground">
                  Showing {(currentPage - 1) * perPage + 1}-{Math.min(currentPage * perPage, filteredRows.length)} of {filteredRows.length}
                </p>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
                    Prev
                  </Button>
                  <span className="text-muted-foreground">Page {currentPage} / {totalPages}</span>
                  <Button variant="outline" size="sm" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>
                    Next
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
