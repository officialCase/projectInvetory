import { Sidebar } from "@/components/layout/sidebar";
import { CreateOrderFab } from "@/components/layout/create-order-fab";
import { CreateOrderDrawer } from "@/components/orders/create-order-drawer";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <div className="lg:pl-56">
        <main className="p-4 lg:p-6 pb-24 lg:pb-28">{children}</main>
      </div>
      <CreateOrderFab />
      <CreateOrderDrawer />
    </div>
  );
}
