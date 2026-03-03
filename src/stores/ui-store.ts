import { create } from "zustand";

interface UIState {
  sidebarOpen: boolean;
  createOrderOpen: boolean;
  dateRange: { from: string; to: string } | null;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setCreateOrderOpen: (open: boolean) => void;
  setDateRange: (range: { from: string; to: string } | null) => void;
}

const defaultRange = () => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return {
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
  };
};

export const useUIStore = create<UIState>((set) => ({
  sidebarOpen: true,
  createOrderOpen: false,
  dateRange: defaultRange(),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setCreateOrderOpen: (open) => set({ createOrderOpen: open }),
  setDateRange: (range) => set({ dateRange: range }),
}));
