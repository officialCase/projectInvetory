-- WHM schema for Supabase. Run in Dashboard > SQL Editor.

-- vendors
CREATE TABLE IF NOT EXISTS vendors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- products
CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku_code text NOT NULL UNIQUE,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('case', 'design')),
  cost numeric NOT NULL DEFAULT 0,
  price numeric NOT NULL DEFAULT 0,
  vendor_id uuid REFERENCES vendors(id),
  created_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_products_type ON products(type);

-- inventory
CREATE TABLE IF NOT EXISTS inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE UNIQUE,
  current_stock integer NOT NULL DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_inventory_product_id ON inventory(product_id);

-- stock_movements
CREATE TABLE IF NOT EXISTS stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id),
  type text NOT NULL CHECK (type IN ('IN', 'OUT', 'DAMAGE')),
  quantity integer NOT NULL,
  reference_id uuid,
  created_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_stock_movements_product_id ON stock_movements(product_id);

-- orders
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL CHECK (channel IN ('instagram', 'shopee', 'line', 'lazada', 'tiktok')),
  order_date date NOT NULL,
  total_revenue numeric NOT NULL DEFAULT 0,
  total_cost numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  shipping_cost numeric NOT NULL DEFAULT 0,
  commission_fee numeric NOT NULL DEFAULT 0,
  other_expense numeric NOT NULL DEFAULT 0,
  net_profit numeric NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_orders_order_date ON orders(order_date);
CREATE INDEX IF NOT EXISTS idx_orders_channel ON orders(channel);

-- order_items
CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id),
  quantity integer NOT NULL,
  selling_price numeric NOT NULL,
  cost_snapshot numeric NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- audit_financial (for CSV import)
CREATE TABLE IF NOT EXISTS audit_financial (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL,
  details text DEFAULT '',
  income numeric NOT NULL DEFAULT 0,
  expense numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  notes text DEFAULT '',
  total_income numeric NOT NULL DEFAULT 0,
  total_expense numeric NOT NULL DEFAULT 0,
  column1 text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

-- RLS: enable but allow all for service_role (API uses service role key)
ALTER TABLE vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_financial ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all for service role" ON vendors FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON products FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON inventory FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON stock_movements FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON orders FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON order_items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON audit_financial FOR ALL USING (true) WITH CHECK (true);
