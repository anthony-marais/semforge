"""Load a mini-ERP schema with PK/FK into recette-db. No SaaS public tables."""

from __future__ import annotations

import argparse
import os

SCHEMA_SQL = """
DROP SCHEMA IF EXISTS erp CASCADE;
CREATE SCHEMA erp;

CREATE TABLE erp.customers (
  customer_id text PRIMARY KEY,
  name text NOT NULL
);

CREATE TABLE erp.products (
  product_id text PRIMARY KEY,
  sku text NOT NULL
);

CREATE TABLE erp.warehouses (
  warehouse_id text PRIMARY KEY,
  label text NOT NULL
);

CREATE TABLE erp.orders (
  order_id text PRIMARY KEY,
  customer_id text NOT NULL REFERENCES erp.customers(customer_id),
  ordered_on date NOT NULL
);

CREATE TABLE erp.order_lines (
  line_id text PRIMARY KEY,
  order_id text NOT NULL REFERENCES erp.orders(order_id),
  product_id text NOT NULL REFERENCES erp.products(product_id),
  qty integer NOT NULL
);

CREATE TABLE erp.invoices (
  invoice_id text PRIMARY KEY,
  customer_id text NOT NULL REFERENCES erp.customers(customer_id),
  issued_on date NOT NULL
);

CREATE TABLE erp.tickets (
  ticket_id text PRIMARY KEY,
  customer_id text NOT NULL REFERENCES erp.customers(customer_id),
  opened_at date NOT NULL
);

CREATE TABLE erp.stock_moves (
  move_id text PRIMARY KEY,
  product_id text NOT NULL REFERENCES erp.products(product_id),
  warehouse_id text NOT NULL REFERENCES erp.warehouses(warehouse_id),
  moved_on date NOT NULL
);
"""

SEED_SQL = """
INSERT INTO erp.customers (customer_id, name) VALUES
  ('c1', 'North'),
  ('c2', 'South');

INSERT INTO erp.products (product_id, sku) VALUES
  ('p1', 'SKU-1'),
  ('p2', 'SKU-2');

INSERT INTO erp.warehouses (warehouse_id, label) VALUES
  ('w1', 'Main');

INSERT INTO erp.orders (order_id, customer_id, ordered_on) VALUES
  ('o1', 'c1', '2026-03-02'),
  ('o2', 'c2', '2026-03-18');

INSERT INTO erp.order_lines (line_id, order_id, product_id, qty) VALUES
  ('l1', 'o1', 'p1', 2),
  ('l2', 'o2', 'p2', 1);

INSERT INTO erp.invoices (invoice_id, customer_id, issued_on) VALUES
  ('i1', 'c1', '2026-03-05'),
  ('i2', 'c2', '2026-03-20');

INSERT INTO erp.tickets (ticket_id, customer_id, opened_at) VALUES
  ('t1', 'c1', '2026-03-07'),
  ('t2', 'c2', '2026-03-21');

INSERT INTO erp.stock_moves (move_id, product_id, warehouse_id, moved_on) VALUES
  ('m1', 'p1', 'w1', '2026-03-01'),
  ('m2', 'p2', 'w1', '2026-03-15');
"""


def load_postgres(dsn: str) -> None:
    import psycopg

    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute(SCHEMA_SQL)
            cur.execute(SEED_SQL)
        conn.commit()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--load", action="store_true")
    args = parser.parse_args()
    if not args.load:
        raise SystemExit("usage: generate.py --load")
    dsn = os.environ.get(
        "RECETTE_DATABASE_URL",
        "postgresql://recette:atelier-recette@localhost:5436/editeur",
    )
    load_postgres(dsn)
    print("loaded erp", dsn)


if __name__ == "__main__":
    main()
