"use client";

import { useState } from "react";
import { useProducts } from "@/hooks/use-products";
import { useInventory } from "@/hooks/use-inventory";
import { useUpdateProduct, useAddProduct } from "@/hooks/use-products";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ProductType } from "@/lib/types";
import { Plus } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";

const addProductSchema = z.object({
  sku_code: z.string().min(1, "Required"),
  name: z.string().min(1, "Required"),
  collection_name: z.string().optional(),
  phone_model: z.string().min(1, "Required"),
  cost: z.coerce.number().min(0),
  price: z.coerce.number().min(0),
});

type AddProductForm = z.infer<typeof addProductSchema>;

export function ProductsContent() {
  const [activeTab, setActiveTab] = useState<ProductType>("case");
  const [addOpen, setAddOpen] = useState(false);
  const [editingCell, setEditingCell] = useState<{ id: string; field: "cost" | "price" } | null>(null);
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState("25");
  const [customCollection, setCustomCollection] = useState(false);
  const [customPhoneModel, setCustomPhoneModel] = useState(false);

  const { data: products, isLoading } = useProducts(activeTab);
  const { data: allProducts } = useProducts();
  const { data: inventory } = useInventory();
  const updateProduct = useUpdateProduct();
  const addProduct = useAddProduct();

  const getStock = (productId: string) =>
    inventory?.find((i) => i.product_id === productId)?.current_stock ?? 0;

  const handleSaveEdit = (productId: string, field: "cost" | "price", value: string) => {
    const num = parseFloat(value);
    if (isNaN(num) || num < 0) {
      toast.error("Invalid value");
      setEditingCell(null);
      return;
    }
    updateProduct.mutate(
      { id: productId, updates: { [field]: num } },
      {
        onSuccess: () => {
          toast.success("Updated");
          setEditingCell(null);
        },
      }
    );
  };

  const form = useForm<AddProductForm>({
    resolver: zodResolver(addProductSchema),
    defaultValues: {
      sku_code: "",
      name: "",
      collection_name: "",
      phone_model: "",
      cost: 0,
      price: 0,
    },
  });

  const resetAddForm = () => {
    form.reset({
      sku_code: "",
      name: "",
      collection_name: "",
      phone_model: "",
      cost: 0,
      price: 0,
    });
    setCustomCollection(false);
    setCustomPhoneModel(false);
  };

  const openAddProduct = () => {
    resetAddForm();
    setAddOpen(true);
  };

  const onSubmit = form.handleSubmit((data) => {
    if (activeTab === "design" && !(data.collection_name ?? "").trim()) {
      toast.error("Collection is required for design");
      return;
    }

    addProduct.mutate(
      {
        sku_code: data.sku_code.trim(),
        name: data.name.trim(),
        type: activeTab,
        collection_name:
          activeTab === "design" ? (data.collection_name ?? "").trim() || undefined : undefined,
        phone_model: data.phone_model.trim(),
        cost: data.cost,
        price: data.price,
      },
      {
        onSuccess: () => {
          toast.success("Product added");
          setAddOpen(false);
          resetAddForm();
        },
        onError: () => toast.error("Failed to add product"),
      }
    );
  });

  const collectionOptions = Array.from(
    new Set((allProducts ?? []).map((p) => (p.collection_name ?? "").trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));
  const phoneModelOptions = Array.from(
    new Set((allProducts ?? []).map((p) => (p.phone_model ?? "").trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const filteredProducts =
    products?.filter((p) => {
      const q = keyword.trim().toLowerCase();
      if (!q) return true;
      return (
        p.sku_code.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        (p.phone_model ?? "").toLowerCase().includes(q) ||
        (p.collection_name ?? "").toLowerCase().includes(q)
      );
    }) ?? [];
  const perPage = Number(pageSize);
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const paginatedProducts = filteredProducts.slice((currentPage - 1) * perPage, currentPage * perPage);

  return (
    <>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">Products</h1>
          <Button onClick={openAddProduct}>
            <Plus className="h-4 w-4 mr-2" /> Add Product
          </Button>
        </div>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as ProductType)}>
          <TabsList>
            <TabsTrigger value="case">Case SKU</TabsTrigger>
            <TabsTrigger value="design">Design SKU</TabsTrigger>
          </TabsList>
          <TabsContent value={activeTab} className="mt-4 space-y-3">
            <div className="flex flex-wrap items-end gap-2">
              <Input
                className="w-[260px]"
                placeholder="Search SKU / name / model / collection"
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
            ) : !filteredProducts.length ? (
              <p className="text-muted-foreground">No products.</p>
            ) : (
              <div className="space-y-3">
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="sticky top-0 bg-muted/95">
                      {activeTab === "case" ? (
                        <>
                          <TableHead className="min-w-[140px]">SKU</TableHead>
                          <TableHead className="min-w-[180px]">Product Name</TableHead>
                          <TableHead className="min-w-[120px]">Phone model</TableHead>
                          <TableHead className="text-right tabular-nums min-w-[100px]">Current stock</TableHead>
                          <TableHead className="text-right tabular-nums">Cost</TableHead>
                          <TableHead className="text-right tabular-nums">Price</TableHead>
                          <TableHead>Status</TableHead>
                        </>
                      ) : (
                        <>
                          <TableHead className="min-w-[160px]">SKU</TableHead>
                          <TableHead className="min-w-[140px]">Collection Name</TableHead>
                          <TableHead className="min-w-[120px]">Phone Model</TableHead>
                          <TableHead className="min-w-[140px]">Design Name</TableHead>
                          <TableHead className="text-right tabular-nums min-w-[90px]">Quantity</TableHead>
                          <TableHead className="text-right tabular-nums">Cost</TableHead>
                          <TableHead className="text-right tabular-nums">Price</TableHead>
                          <TableHead>Status</TableHead>
                        </>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedProducts.map((p) => {
                      const stock = getStock(p.id);
                      const isEditing =
                        editingCell?.id === p.id &&
                        (editingCell?.field === "cost" || editingCell?.field === "price");
                      const editingField = editingCell?.field;
                      return (
                        <TableRow key={p.id}>
                          {activeTab === "case" ? (
                            <>
                              <TableCell className="font-mono">{p.sku_code}</TableCell>
                              <TableCell>{p.name}</TableCell>
                              <TableCell>{p.phone_model ?? "—"}</TableCell>
                              <TableCell className="text-right tabular-nums">{stock}</TableCell>
                              <TableCell className="text-right tabular-nums">
                                {editingField === "cost" ? (
                                  <Input
                                    type="number"
                                    className="h-8 w-24 text-right"
                                    defaultValue={p.cost}
                                    autoFocus
                                    onBlur={(e) => handleSaveEdit(p.id, "cost", e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        handleSaveEdit(p.id, "cost", (e.target as HTMLInputElement).value);
                                      }
                                    }}
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    className="hover:underline"
                                    onClick={() => setEditingCell({ id: p.id, field: "cost" })}
                                  >
                                    ฿{p.cost.toLocaleString()}
                                  </button>
                                )}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {editingField === "price" ? (
                                  <Input
                                    type="number"
                                    className="h-8 w-24 text-right"
                                    defaultValue={p.price}
                                    autoFocus
                                    onBlur={(e) => handleSaveEdit(p.id, "price", e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        handleSaveEdit(p.id, "price", (e.target as HTMLInputElement).value);
                                      }
                                    }}
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    className="hover:underline"
                                    onClick={() => setEditingCell({ id: p.id, field: "price" })}
                                  >
                                    ฿{p.price.toLocaleString()}
                                  </button>
                                )}
                              </TableCell>
                              <TableCell>
                                <Badge variant={stock < 5 ? "destructive" : "outline"}>
                                  {stock < 5 ? "Low" : "OK"}
                                </Badge>
                              </TableCell>
                            </>
                          ) : (
                            <>
                              <TableCell className="font-mono">{p.sku_code}</TableCell>
                              <TableCell>{p.collection_name ?? "—"}</TableCell>
                              <TableCell>{p.phone_model ?? "—"}</TableCell>
                              <TableCell>{p.name}</TableCell>
                              <TableCell className="text-right tabular-nums">{stock}</TableCell>
                              <TableCell className="text-right tabular-nums">
                                {editingField === "cost" ? (
                                  <Input
                                    type="number"
                                    className="h-8 w-24 text-right"
                                    defaultValue={p.cost}
                                    autoFocus
                                    onBlur={(e) => handleSaveEdit(p.id, "cost", e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        handleSaveEdit(p.id, "cost", (e.target as HTMLInputElement).value);
                                      }
                                    }}
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    className="hover:underline"
                                    onClick={() => setEditingCell({ id: p.id, field: "cost" })}
                                  >
                                    ฿{p.cost.toLocaleString()}
                                  </button>
                                )}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {editingField === "price" ? (
                                  <Input
                                    type="number"
                                    className="h-8 w-24 text-right"
                                    defaultValue={p.price}
                                    autoFocus
                                    onBlur={(e) => handleSaveEdit(p.id, "price", e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        handleSaveEdit(p.id, "price", (e.target as HTMLInputElement).value);
                                      }
                                    }}
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    className="hover:underline"
                                    onClick={() => setEditingCell({ id: p.id, field: "price" })}
                                  >
                                    ฿{p.price.toLocaleString()}
                                  </button>
                                )}
                              </TableCell>
                              <TableCell>
                                <Badge variant={stock < 5 ? "destructive" : "outline"}>
                                  {stock < 5 ? "Low" : "OK"}
                                </Badge>
                              </TableCell>
                            </>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <div className="flex items-center justify-between text-sm">
                <p className="text-muted-foreground">
                  Showing {(currentPage - 1) * perPage + 1}-{Math.min(currentPage * perPage, filteredProducts.length)} of {filteredProducts.length}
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
          </TabsContent>
        </Tabs>
      </div>

      <Sheet open={addOpen} onOpenChange={setAddOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{activeTab === "case" ? "Add Case Product" : "Add Design Product"}</SheetTitle>
          </SheetHeader>
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div className="grid gap-2">
              <Label>SKU</Label>
              <Input {...form.register("sku_code")} />
              {form.formState.errors.sku_code && (
                <p className="text-sm text-destructive">{form.formState.errors.sku_code.message}</p>
              )}
            </div>
            <div className="grid gap-2">
              <Label>{activeTab === "design" ? "Design name" : "Product name"}</Label>
              <Input {...form.register("name")} />
              {form.formState.errors.name && (
                <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>
            {activeTab === "design" ? (
              <div className="grid gap-2">
                <Label>Collection</Label>
                {!customCollection ? (
                  <div className="space-y-2">
                    <Select
                      value={form.watch("collection_name") || ""}
                      onValueChange={(v) => {
                        if (v === "__new__") {
                          setCustomCollection(true);
                          form.setValue("collection_name", "");
                          return;
                        }
                        form.setValue("collection_name", v);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select collection" />
                      </SelectTrigger>
                      <SelectContent>
                        {collectionOptions.map((name) => (
                          <SelectItem key={name} value={name}>
                            {name}
                          </SelectItem>
                        ))}
                        <SelectItem value="__new__">+ Add new collection</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-auto p-0 text-xs text-muted-foreground"
                      onClick={() => {
                        setCustomCollection(true);
                        form.setValue("collection_name", "");
                      }}
                    >
                      + Add new collection
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Input
                      placeholder="Enter new collection"
                      value={form.watch("collection_name") ?? ""}
                      onChange={(e) => form.setValue("collection_name", e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-auto p-0 text-xs text-muted-foreground"
                      onClick={() => setCustomCollection(false)}
                    >
                      Back to collection list
                    </Button>
                  </div>
                )}
              </div>
            ) : null}
            <div className="grid gap-2">
              <Label>Phone model</Label>
              {!customPhoneModel ? (
                <div className="space-y-2">
                  <Select
                    value={form.watch("phone_model") || ""}
                    onValueChange={(v) => {
                      if (v === "__new__") {
                        setCustomPhoneModel(true);
                        form.setValue("phone_model", "");
                        return;
                      }
                      form.setValue("phone_model", v);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select phone model" />
                    </SelectTrigger>
                    <SelectContent>
                      {phoneModelOptions.map((model) => (
                        <SelectItem key={model} value={model}>
                          {model}
                        </SelectItem>
                      ))}
                      <SelectItem value="__new__">+ Add new phone model</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-auto p-0 text-xs text-muted-foreground"
                    onClick={() => {
                      setCustomPhoneModel(true);
                      form.setValue("phone_model", "");
                    }}
                  >
                    + Add new phone model
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <Input
                    placeholder="Enter new phone model"
                    value={form.watch("phone_model") ?? ""}
                    onChange={(e) => form.setValue("phone_model", e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-auto p-0 text-xs text-muted-foreground"
                    onClick={() => setCustomPhoneModel(false)}
                  >
                    Back to phone model list
                  </Button>
                </div>
              )}
              {form.formState.errors.phone_model && (
                <p className="text-sm text-destructive">{form.formState.errors.phone_model.message}</p>
              )}
            </div>
            <div className="grid gap-2">
              <Label>Cost</Label>
              <Input type="number" min={0} step={0.01} {...form.register("cost")} />
            </div>
            <div className="grid gap-2">
              <Label>Price</Label>
              <Input type="number" min={0} step={0.01} {...form.register("price")} />
            </div>
            <div className="flex gap-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={addProduct.isPending}>
                Add Product
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
