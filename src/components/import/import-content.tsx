"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type ImportType = "case" | "sku" | "order" | "audit";

const IMPORT_ENDPOINTS: Record<ImportType, string> = {
  case: "/api/import/case",
  sku: "/api/import/sku",
  order: "/api/import/order-in-out",
  audit: "/api/import/audit",
};

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string) ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file, "UTF-8");
  });
}

const SECTIONS: { key: ImportType; title: string; description: string; columns: string; accept: string }[] = [
  {
    key: "case",
    title: "Case",
    description: "Case products and current stock",
    columns: "SKU, Product Name, iPhone Model, Current Stock",
    accept: ".csv",
  },
  {
    key: "sku",
    title: "SKU",
    description: "Design SKUs and quantity",
    columns: "SKU, Collection Name, iPhone Model, Design Name, Quantity",
    accept: ".csv",
  },
  {
    key: "order",
    title: "Order in/out",
    description: "Orders and stock movements",
    columns: "Date, Pattern (optional), SKU, Type, Inflow Qty, Outflow Qty, Sales Channel, Notes (Order ID optional)",
    accept: ".csv",
  },
  {
    key: "audit",
    title: "Audit financial",
    description: "Financial audit records",
    columns: "วัน/เดือน/ปี, รายละเอียด, รายรับ, รายจ่าย, รวม, หมายเหตุ (อื่นๆ) (date can be blank to continue previous date)",
    accept: ".csv",
  },
];

export function ImportContent() {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState<ImportType | null>(null);
  const fileRefs = useRef<Record<ImportType, HTMLInputElement | null>>({
    case: null,
    sku: null,
    order: null,
    audit: null,
  });

  const runImport = async (type: ImportType, file: File) => {
    setLoading(type);
    try {
      const text = await readFileAsText(file);
      const res = await fetch(IMPORT_ENDPOINTS[type], {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.error ?? data.errors?.[0] ?? res.statusText;
        toast.error(msg);
        return;
      }
      const result = data as { imported: number; errors: string[] };
      if (result.errors?.length > 0) {
        toast.warning(
          `Imported ${result.imported} row(s). ${result.errors.length} error(s): ${result.errors.slice(0, 3).join("; ")}${result.errors.length > 3 ? "…" : ""}`
        );
      } else {
        toast.success(`Imported ${result.imported} row(s).`);
      }
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["orderLedger"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["monthlySummary"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      if (fileRefs.current[type]) (fileRefs.current[type] as HTMLInputElement).value = "";
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed");
    } finally {
      setLoading(null);
    }
  };

  const handleFile = (type: ImportType) => {
    const input = fileRefs.current[type];
    const file = input?.files?.[0];
    if (!file) {
      toast.error("Please select a CSV file");
      return;
    }
    runImport(type, file);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Import CSV</h1>
        <p className="text-muted-foreground mt-1">
          Import Case and SKU first, then Order in/out. Audit financial can be imported anytime.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {SECTIONS.map((section) => (
          <Card key={section.key}>
            <CardHeader>
              <CardTitle>{section.title}</CardTitle>
              <p className="text-sm text-muted-foreground">{section.description}</p>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground">Columns: {section.columns}</p>
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[180px]">
                  <Label className="sr-only">File</Label>
                  <Input
                    type="file"
                    accept={section.accept}
                    ref={(el) => {
                      fileRefs.current[section.key] = el;
                    }}
                    onChange={() => {}}
                  />
                </div>
                <Button
                  onClick={() => handleFile(section.key)}
                  disabled={loading !== null}
                >
                  {loading === section.key ? "Importing…" : "Import"}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
