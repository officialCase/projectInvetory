"use client";

import { useState } from "react";
import { useInventory } from "@/hooks/use-inventory";
import { useProducts } from "@/hooks/use-products";
import { useVendors } from "@/hooks/use-vendors";
import { useStockIn, useMarkDamage } from "@/hooks/use-inventory";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PackagePlus, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

const LOW_STOCK_THRESHOLD = 5;

export function InventoryContent() {
  const [vendorFilter, setVendorFilter] = useState<string>("all");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState("25");
  const [stockInOpen, setStockInOpen] = useState(false);
  const [damageOpen, setDamageOpen] = useState(false);
  const [damageProductId, setDamageProductId] = useState<string | null>(null);
  const [damageQty, setDamageQty] = useState("");

  const openDamageDialog = (productId: string) => {
    setDamageProductId(productId);
    setDamageQty("");
    setDamageOpen(true);
  };
  const closeDamageDialog = () => {
    setDamageOpen(false);
    setDamageProductId(null);
    setDamageQty("");
  };

  const { data: inventory, isLoading } = useInventory();
  const { data: products } = useProducts();
  const { data: vendors } = useVendors();
  const stockInMutation = useStockIn();
  const markDamageMutation = useMarkDamage();

  const getProduct = (productId: string) => products?.find((p) => p.id === productId);
  const getVendorName = (vendorId: string) => vendors?.find((v) => v.id === vendorId)?.name ?? "-";

  let rows =
    inventory?.map((inv) => {
      const invAny = inv as { product_id: string; current_stock: number; products?: { sku_code?: string; name?: string; type?: string; vendor_id?: string; cost?: number } };
      const p = invAny.products ?? getProduct(inv.product_id);
      const vendorId = p?.vendor_id ?? "";
      return {
        ...inv,
        product: p,
        sku: p?.sku_code ?? "-",
        name: p?.name ?? "-",
        type: p?.type ?? "case",
        vendor_id: vendorId,
        cost: p?.cost ?? 0,
        stockValue: inv.current_stock * (p?.cost ?? 0),
        isLow: inv.current_stock < LOW_STOCK_THRESHOLD,
      };
    }) ?? [];

  if (vendorFilter !== "all") {
    rows = rows.filter((r) => r.vendor_id === vendorFilter);
  }
  if (lowStockOnly) {
    rows = rows.filter((r) => r.isLow);
  }
  if (keyword.trim()) {
    const q = keyword.trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.sku.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        String(r.type).toLowerCase().includes(q)
    );
  }
  const perPage = Number(pageSize);
  const totalPages = Math.max(1, Math.ceil(rows.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const paginatedRows = rows.slice((currentPage - 1) * perPage, currentPage * perPage);

  const totalStockValue = rows.reduce((s, r) => s + r.stockValue, 0);

  const handleStockIn = (product_id: string, quantity: number) => {
    if (quantity <= 0) {
      toast.error("Quantity must be positive");
      return;
    }
    stockInMutation.mutate(
      { product_id, quantity },
      {
        onSuccess: () => {
          toast.success("Stock in recorded");
          setStockInOpen(false);
        },
      }
    );
  };

  const handleMarkDamage = () => {
    if (!damageProductId) return;
    const qty = parseInt(damageQty, 10);
    if (isNaN(qty) || qty <= 0) {
      toast.error("Enter a valid quantity");
      return;
    }
    markDamageMutation.mutate(
      { product_id: damageProductId, quantity: qty },
      {
        onSuccess: () => closeDamageDialog(),
      }
    );
  };

  return (
    <>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight">Inventory</h1>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Label className="text-sm text-muted-foreground">Vendor</Label>
            <Select value={vendorFilter} onValueChange={setVendorFilter}>
              <SelectTrigger className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {vendors?.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            variant={lowStockOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setLowStockOnly(!lowStockOnly)}
          >
            Low stock only
          </Button>
          <Button onClick={() => setStockInOpen(true)}>
            <PackagePlus className="h-4 w-4 mr-2" /> Stock In
          </Button>
          <Input
            className="w-[250px]"
            placeholder="Search SKU / product name / type"
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPage(1);
            }}
          />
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
        ) : rows.length === 0 ? (
          <p className="text-muted-foreground">No inventory items.</p>
        ) : (
          <>
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow className="sticky top-0 bg-muted/95">
                    <TableHead>SKU Code</TableHead>
                    <TableHead>Product Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead className="text-right tabular-nums">Current Stock</TableHead>
                    <TableHead className="text-right tabular-nums">Cost</TableHead>
                    <TableHead className="text-right tabular-nums">Stock Value</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-mono">{row.sku}</TableCell>
                      <TableCell>{row.name}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{row.type}</Badge>
                      </TableCell>
                      <TableCell>{getVendorName(row.vendor_id)}</TableCell>
                      <TableCell className="text-right tabular-nums">{row.current_stock}</TableCell>
                      <TableCell className="text-right tabular-nums">฿{row.cost.toLocaleString()}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        ฿{row.stockValue.toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Badge variant={row.isLow ? "destructive" : "outline"}>
                          {row.isLow ? "Low" : "OK"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => openDamageDialog(row.product_id)}
                        >
                          <AlertTriangle className="h-4 w-4 mr-1" /> Damage
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex items-center justify-between text-sm">
              <p className="text-muted-foreground">
                Showing {(currentPage - 1) * perPage + 1}-{Math.min(currentPage * perPage, rows.length)} of {rows.length}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
                  Prev
                </Button>
                <span className="text-muted-foreground">
                  Page {currentPage} / {totalPages}
                </span>
                <Button variant="outline" size="sm" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>
                  Next
                </Button>
              </div>
            </div>
            <p className="text-sm font-medium tabular-nums">
              Total Stock Value: ฿{totalStockValue.toLocaleString()}
            </p>
          </>
        )}
      </div>

      <StockInSheet
        open={stockInOpen}
        onOpenChange={setStockInOpen}
        products={products ?? []}
        onSubmit={handleStockIn}
        isPending={stockInMutation.isPending}
      />

      <Dialog open={damageOpen} onOpenChange={(open) => !open && closeDamageDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark Damage</DialogTitle>
            <DialogDescription>
              Reduce stock due to damaged or lost items. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Product</Label>
              <p className="text-sm">
                {damageProductId
                  ? products?.find((p) => p.id === damageProductId)?.name ?? damageProductId
                  : "-"}
              </p>
            </div>
            <div className="grid gap-2">
              <Label>Quantity</Label>
              <Input
                type="number"
                min={1}
                value={damageQty}
                onChange={(e) => setDamageQty(e.target.value)}
                placeholder="0"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDamageDialog}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleMarkDamage}
              disabled={!damageProductId || !damageQty || markDamageMutation.isPending}
            >
              Confirm Damage
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function StockInSheet({
  open,
  onOpenChange,
  products,
  onSubmit,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: { id: string; sku_code: string; name: string }[];
  onSubmit: (product_id: string, quantity: number) => void;
  isPending: boolean;
}) {
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = parseInt(quantity, 10);
    if (!productId || isNaN(q) || q <= 0) return;
    onSubmit(productId, q);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Stock In</SheetTitle>
        </SheetHeader>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid gap-2">
            <Label>Product</Label>
            <Select value={productId} onValueChange={setProductId}>
              <SelectTrigger>
                <SelectValue placeholder="Select product" />
              </SelectTrigger>
              <SelectContent>
                {products.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.sku_code} – {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Quantity</Label>
            <Input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="0"
            />
          </div>
          <div className="flex gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!productId || !quantity || isPending}>
              Record Stock In
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
