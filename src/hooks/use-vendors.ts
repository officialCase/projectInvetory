"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useVendors() {
  return useQuery({
    queryKey: ["vendors"],
    queryFn: () => api.getVendors(),
  });
}
