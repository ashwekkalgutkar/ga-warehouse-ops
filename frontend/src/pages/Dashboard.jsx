import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api.js";

function Count({ value }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(value); return; }
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min((now - start) / 600, 1);
      setShown(Math.round(value * progress));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [value]);
  return <>{shown}</>;
}

export default function Dashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api("/dashboard/summary"),
  });
  if (isLoading) return <section className="page"><div className="loading">Reading warehouse telemetry…</div></section>;
  if (error) return <section className="page"><div className="error-line">{error.message}</div></section>;
  const summary = data.data;
  return (
    <section className="page">
      <header className="page-heading"><div><p className="eyebrow">Live warehouse state</p><h1>Operations overview</h1></div></header>
      <div className="metrics">
        <article><span>Total products</span><strong><Count value={summary.totalProducts} /></strong><small>SKUs active</small></article>
        <article><span>Total orders</span><strong><Count value={summary.totalOrders} /></strong><small>All statuses</small></article>
        <article><span>Pending</span><strong><Count value={summary.pendingOrders} /></strong><small>Awaiting movement</small></article>
        <article><span>Completed</span><strong><Count value={summary.completedOrders} /></strong><small>Closed</small></article>
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <h2>Low stock watch</h2>
          {!summary.lowStockProducts?.length ? <p className="empty">No low-stock items. The shelves are behaving.</p> :
            <table><thead><tr><th>SKU</th><th>Product</th><th>Stock</th></tr></thead><tbody>
              {summary.lowStockProducts.map((product) => <tr key={product.id}><td>{product.sku}</td><td>{product.name}</td><td>{product.stock}</td></tr>)}
            </tbody></table>}
        </section>
        <section className="panel revenue">
          <h2>Revenue</h2>
          <strong>₹{(summary.totalRevenuePaise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</strong>
          <small>Excludes cancelled orders</small>
        </section>
      </div>
    </section>
  );
}
