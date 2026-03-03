"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { ProductType } from "@/lib/types";
import type { Product } from "@/lib/types";

export function useProducts(type?: ProductType) {
  return useQuery({
    queryKey: ["products", type ?? "all"],
    queryFn: () => api.getProducts(type),
  });
}

export function useProduct(id: string | null) {
  return useQuery({
    queryKey: ["product", id],
    queryFn: () => (id ? api.getProduct(id) : undefined),
    enabled: !!id,
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      updates,
    }: {
      id: string;
      updates: Partial<Pick<Product, "cost" | "price" | "name" | "sku_code" | "vendor_id">>;
    }) => {
      await api.updateProduct(id, updates);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["inventory"] });
    },
  });
}

export function useAddProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (product: Record<string, unknown>) => api.addProduct(product),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["inventory"] });
    },
  });
}
