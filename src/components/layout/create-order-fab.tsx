"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUIStore } from "@/stores/ui-store";

export function CreateOrderFab() {
  const setCreateOrderOpen = useUIStore((s) => s.setCreateOrderOpen);

  return (
    <Button
      size="lg"
      className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg lg:bottom-8 lg:right-8 lg:h-14 lg:w-auto lg:rounded-full lg:px-6"
      onClick={() => setCreateOrderOpen(true)}
    >
      <Plus className="h-6 w-6 lg:mr-2" />
      <span className="hidden lg:inline">Create Order</span>
    </Button>
  );
}
