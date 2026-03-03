"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUIStore } from "@/stores/ui-store";
import { useAddOrder } from "@/hooks/use-orders";
import { useProducts } from "@/hooks/use-products";
import { useInventory } from "@/hooks/use-inventory";
import type { Channel } from "@/lib/types";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { CalendarIcon, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

const CHANNELS: Channel[] = ["instagram", "shopee", "line", "lazada", "tiktok"];

const lineItemSchema = z.object({
  item_type: z.enum(["case", "moodmorph"]),
  phone_model: z.string().default(""),
  collection_name: z.string().default(""),
  product_id: z.string().min(1, "Select product"),
  quantity: z.coerce.number().min(1, "Min 1"),
  selling_price: z.coerce.number().min(0),
  add_package: z.boolean().default(false),
});

const schema = z.object({
  channel: z.enum(["instagram", "shopee", "line", "lazada", "tiktok"]),
  date: z.string().min(1, "Required"),
  items: z.array(lineItemSchema).min(1, "Add at least one item"),
  notes: z.string().optional(),
  discount: z.coerce.number().min(0),
  shipping_cost: z.coerce.number().min(0),
  commission_fee: z.coerce.number().min(0),
  other_expense: z.coerce.number().min(0),
});

type FormValues = z.infer<typeof schema>;

const defaultValues: FormValues = {
  channel: "instagram",
  date: format(new Date(), "yyyy-MM-dd"),
  items: [
    {
      item_type: "case",
      phone_model: "",
      collection_name: "",
      product_id: "",
      quantity: 1,
      selling_price: 0,
      add_package: false,
    },
  ],
  notes: "",
  discount: 0,
  shipping_cost: 0,
  commission_fee: 0,
  other_expense: 0,
};

export function CreateOrderDrawer() {
  const open = useUIStore((s) => s.createOrderOpen);
  const setOpen = useUIStore((s) => s.setCreateOrderOpen);
  const addOrder = useAddOrder();
  const { data: products } = useProducts();
  const { data: inventory } = useInventory();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues,
  });

  const items = form.watch("items");
  const channel = form.watch("channel");
  const date = form.watch("date");
  const discount = form.watch("discount");
  const shipping_cost = form.watch("shipping_cost");
  const commission_fee = form.watch("commission_fee");
  const other_expense = form.watch("other_expense");
  const notes = form.watch("notes");

  const totalRevenue = items.reduce((sum, row) => {
    const qty = Number(row.quantity) || 0;
    const price = Number(row.selling_price) || 0;
    return sum + qty * price;
  }, 0);

  const totalCost = items.reduce((sum, row) => {
    const p = products?.find((x) => x.id === row.product_id);
    const qty = Number(row.quantity) || 0;
    return sum + (p ? p.cost * qty : 0);
  }, 0);

  const packageCostTotal = items.reduce((sum, row) => {
    const qty = Number(row.quantity) || 0;
    return sum + (row.add_package ? 10 * qty : 0);
  }, 0);

  const netProfit =
    totalRevenue -
    totalCost -
    Number(discount) -
    Number(shipping_cost) -
    Number(commission_fee) -
    Number(other_expense) -
    packageCostTotal;

  const addLine = () => {
    form.setValue("items", [
      ...items,
      {
        item_type: "case",
        phone_model: "",
        collection_name: "",
        product_id: "",
        quantity: 1,
        selling_price: 0,
        add_package: false,
      },
    ]);
  };

  const removeLine = (index: number) => {
    if (items.length <= 1) return;
    form.setValue(
      "items",
      items.filter((_, i) => i !== index)
    );
  };

  const onSubmit = form.handleSubmit((data) => {
    try {
      addOrder.mutate(
        {
          channel: data.channel,
          date: data.date,
          notes: (data.notes ?? "").trim(),
          items: data.items
            .filter((i) => i.product_id)
            .map((i) => ({
              product_id: i.product_id,
              quantity: i.quantity,
              selling_price: Number(i.selling_price),
            })),
          discount: data.discount,
          shipping_cost: data.shipping_cost,
          commission_fee: data.commission_fee,
          other_expense:
            Number(data.other_expense) +
            data.items.reduce((sum, i) => sum + (i.add_package ? 10 * Number(i.quantity || 0) : 0), 0),
        },
        {
          onSuccess: () => {
            toast.success("Order created");
            setOpen(false);
            form.reset(defaultValues);
          },
          onError: (e) => {
            toast.error(e instanceof Error ? e.message : "Failed to create order");
          },
        }
      );
    } catch {
      toast.error("Validation failed");
    }
  });

  const phoneModels = Array.from(
    new Set((products ?? []).map((p) => p.phone_model?.trim() ?? "").filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const getStockLeft = (productId: string) =>
    inventory?.find((i) => i.product_id === productId)?.current_stock ?? 0;

  const handleItemTypeChange = (index: number, itemType: "case" | "moodmorph") => {
    form.setValue(`items.${index}.item_type`, itemType);
    form.setValue(`items.${index}.collection_name`, "");
    form.setValue(`items.${index}.product_id`, "");
    form.setValue(`items.${index}.selling_price`, 0);
  };

  const handlePhoneModelChange = (index: number, model: string) => {
    form.setValue(`items.${index}.phone_model`, model);
    const itemType = items[index]?.item_type ?? "case";
    if (itemType === "case") {
      const firstCase = (products ?? []).find(
        (p) => p.type === "case" && (p.phone_model ?? "").trim() === model
      );
      form.setValue(`items.${index}.product_id`, firstCase?.id ?? "");
      form.setValue(`items.${index}.selling_price`, firstCase?.price ?? 0);
      form.setValue(`items.${index}.collection_name`, "");
      return;
    }
    form.setValue(`items.${index}.collection_name`, "");
    form.setValue(`items.${index}.product_id`, "");
    form.setValue(`items.${index}.selling_price`, 0);
  };

  const handleCaseProductChange = (index: number, productId: string) => {
    const selected = (products ?? []).find((p) => p.id === productId);
    form.setValue(`items.${index}.product_id`, productId);
    form.setValue(`items.${index}.selling_price`, selected?.price ?? 0);
  };

  const handleCollectionChange = (index: number, collectionName: string) => {
    form.setValue(`items.${index}.collection_name`, collectionName);
    const model = items[index]?.phone_model ?? "";
    const firstDesign = (products ?? []).find(
      (p) =>
        p.type === "design" &&
        (p.phone_model ?? "").trim() === model &&
        (p.collection_name ?? "").trim() === collectionName
    );
    form.setValue(`items.${index}.product_id`, firstDesign?.id ?? "");
    form.setValue(`items.${index}.selling_price`, firstDesign?.price ?? 0);
  };

  const handleDesignChange = (index: number, productId: string) => {
    const selected = (products ?? []).find((p) => p.id === productId);
    form.setValue(`items.${index}.product_id`, productId);
    form.setValue(`items.${index}.selling_price`, selected?.price ?? 0);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="right" className="flex w-full flex-col overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>Create Order</SheetTitle>
        </SheetHeader>
        <form onSubmit={onSubmit} className="flex flex-1 flex-col gap-6 pt-4">
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label>Channel</Label>
              <Select
                value={channel}
                onValueChange={(v) => form.setValue("channel", v as Channel)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CHANNELS.map((ch) => (
                    <SelectItem key={ch} value={ch}>
                      {ch}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !date && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {date ? format(new Date(date), "PPP") : "Pick date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date ? new Date(date) : undefined}
                    onSelect={(d) => d && form.setValue("date", format(d, "yyyy-MM-dd"))}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Label>Items</Label>
              <Button type="button" variant="ghost" size="sm" onClick={addLine}>
                <Plus className="h-4 w-4 mr-1" /> Add line
              </Button>
            </div>
            <div className="space-y-2 rounded-md border p-2">
              {items.map((_, index) => (
                <div key={index} className="space-y-3 rounded-md border bg-muted/20 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-muted-foreground">Item #{index + 1}</p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeLine(index)}
                      disabled={items.length <= 1}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <Label className="text-xs">Type</Label>
                      <Select
                        value={items[index].item_type}
                        onValueChange={(v) => handleItemTypeChange(index, v as "case" | "moodmorph")}
                      >
                        <SelectTrigger className="mt-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="case">Case</SelectItem>
                          <SelectItem value="moodmorph">Moodmorph</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs">Phone model</Label>
                      <Select
                        value={items[index].phone_model}
                        onValueChange={(v) => handlePhoneModelChange(index, v)}
                      >
                        <SelectTrigger className="mt-1">
                          <SelectValue placeholder="Select model" />
                        </SelectTrigger>
                        <SelectContent>
                          {phoneModels.map((model) => (
                            <SelectItem key={model} value={model}>
                              {model}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {items[index].item_type === "case" ? (
                    <div>
                      <Label className="text-xs">Case</Label>
                      <Select
                        value={items[index].product_id}
                        onValueChange={(v) => handleCaseProductChange(index, v)}
                      >
                        <SelectTrigger className="mt-1">
                          <SelectValue placeholder="Select case SKU" />
                        </SelectTrigger>
                        <SelectContent>
                          {(products ?? [])
                            .filter(
                              (p) =>
                                p.type === "case" && (p.phone_model ?? "").trim() === items[index].phone_model
                            )
                            .map((p) => (
                              <SelectItem key={p.id} value={p.id}>
                                {p.sku_code} - {p.name}
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div>
                        <Label className="text-xs">Collection</Label>
                        <Select
                          value={items[index].collection_name}
                          onValueChange={(v) => handleCollectionChange(index, v)}
                        >
                          <SelectTrigger className="mt-1">
                            <SelectValue placeholder="Select collection" />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.from(
                              new Set(
                                (products ?? [])
                                  .filter(
                                    (p) =>
                                      p.type === "design" &&
                                      (p.phone_model ?? "").trim() === items[index].phone_model
                                  )
                                  .map((p) => (p.collection_name ?? "").trim())
                                  .filter(Boolean)
                              )
                            )
                              .sort((a, b) => a.localeCompare(b))
                              .map((name) => (
                                <SelectItem key={name} value={name}>
                                  {name}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label className="text-xs">Design name</Label>
                        <Select
                          value={items[index].product_id}
                          onValueChange={(v) => handleDesignChange(index, v)}
                        >
                          <SelectTrigger className="mt-1">
                            <SelectValue placeholder="Select design" />
                          </SelectTrigger>
                          <SelectContent>
                            {(products ?? [])
                              .filter(
                                (p) =>
                                  p.type === "design" &&
                                  (p.phone_model ?? "").trim() === items[index].phone_model &&
                                  (p.collection_name ?? "").trim() === items[index].collection_name
                              )
                              .map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                  {p.name} ({p.sku_code})
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <Label className="text-xs">Qty</Label>
                      <Input
                        type="number"
                        min={1}
                        className="mt-1 tabular-nums"
                        {...form.register(`items.${index}.quantity`)}
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Price</Label>
                      <Input
                        type="number"
                        min={0}
                        step={0.01}
                        className="mt-1 tabular-nums"
                        {...form.register(`items.${index}.selling_price`)}
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Stock left</Label>
                      <div className="mt-1 h-10 rounded-md border bg-background px-3 py-2 text-sm tabular-nums">
                        {items[index].product_id ? getStockLeft(items[index].product_id) : "-"}
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs">Package</Label>
                      <label className="mt-1 flex h-10 items-center gap-2 rounded-md border bg-background px-3 text-sm">
                        <input
                          type="checkbox"
                          checked={items[index].add_package}
                          onChange={(e) => form.setValue(`items.${index}.add_package`, e.currentTarget.checked)}
                        />
                        Package
                      </label>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {form.formState.errors.items && (
              <p className="text-sm text-destructive">{form.formState.errors.items.message}</p>
            )}
          </div>

          <div className="grid gap-2">
            <Label>Order notes</Label>
            <Input
              placeholder="Add note for this order (shows in order table)"
              value={notes ?? ""}
              onChange={(e) => form.setValue("notes", e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label>Discount</Label>
            <Input type="number" min={0} {...form.register("discount")} />
          </div>
          <div className="grid gap-2">
            <Label>Shipping cost</Label>
            <Input type="number" min={0} {...form.register("shipping_cost")} />
          </div>
          <div className="grid gap-2">
            <Label>Commission fee</Label>
            <Input type="number" min={0} {...form.register("commission_fee")} />
          </div>
          <div className="grid gap-2">
            <Label>Other expense</Label>
            <Input type="number" min={0} {...form.register("other_expense")} />
          </div>

          <div className="rounded-lg border bg-muted/50 p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Revenue</span>
              <span className="tabular-nums font-medium">฿{totalRevenue.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Cost</span>
              <span className="tabular-nums">฿{totalCost.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Net profit</span>
              <span
                className={cn(
                  "tabular-nums font-bold",
                  netProfit >= 0 ? "text-emerald-600" : "text-destructive"
                )}
              >
                ฿{netProfit.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="mt-auto flex gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={addOrder.isPending}>
              {addOrder.isPending ? "Creating..." : "Create Order"}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
