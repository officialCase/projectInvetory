"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { CreateOrderPayload } from "@/lib/types";

export function useOrders() {
  return useQuery({
    queryKey: ["orders"],
    queryFn: () => api.getOrders(),
  });
}

export function useOrderLedger() {
  return useQuery({
    queryKey: ["orderLedger"],
    queryFn: () => api.getOrderLedger(),
  });
}

export function useOrder(id: string | null) {
  return useQuery({
    queryKey: ["orders", id],
    queryFn: () => (id ? api.getOrder(id) : undefined),
    enabled: !!id,
  });
}

export function useOrderItems(orderId: string | null) {
  return useQuery({
    queryKey: ["orderItems", orderId],
    queryFn: () => (orderId ? api.getOrderItems(orderId) : []),
    enabled: !!orderId,
  });
}

export function useAddOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateOrderPayload) => api.addOrder(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["orderLedger"] });
      qc.invalidateQueries({ queryKey: ["inventory"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["monthlySummary"] });
    },
  });
}
