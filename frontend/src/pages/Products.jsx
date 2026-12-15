import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api.js";

const user = () => { try { return JSON.parse(localStorage.getItem("ga_user")); } catch { return null; } };

export default function Products() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [lowStock, setLowStock] = useState(false);
  const { data, isLoading, error } = useQuery({
    queryKey: ["products", page, q, categoryId, lowStock],
    queryFn: () => api(`/products?page=${page}&limit=20&q=${encodeURIComponent(q)}${categoryId ? `&categoryId=${categoryId}` : ""}&lowStock=${lowStock}`),
  });
  const { data: categories } = useQuery({ queryKey: ["categories"], queryFn: () => api("/categories") });
  const admin = user()?.role === "ADMIN";

  return (
    <section className="page">
      <header className="page-heading">
        <div><p className="eyebrow">Inventory register</p><h1>Products</h1></div>
        {admin && <button className="primary" onClick={() => alert("Use POST /api/v1/products from the API console.")}>Add product</button>}
      </header>
      <div className="filters">
        <label>Search<input value={q} onChange={(event) => setQ(event.target.value)} placeholder="SKU or product name" /></label>
        <label>Category<select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
          <option value="">All categories</option>{categories?.data?.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select></label>
        <label className="check"><input type="checkbox" checked={lowStock} onChange={(event) => setLowStock(event.target.checked)} /> Low stock only</label>
      </div>
      {isLoading ? <div className="loading">Counting parts…</div> : error ? <div className="error-line">{error.message}</div> :
        <table className="data-table"><thead><tr><th>SKU</th><th>Product</th><th>Category</th><th>Stock</th><th>Reorder</th><th>Price</th></tr></thead>
          <tbody>{data?.data?.map((product) => (
            <tr key={product.id} className={product.stock <= product.reorder_level ? "low-row" : ""}>
              <td>{product.sku}</td><td><b>{product.name}</b></td><td>{product.category_name}</td>
              <td><div className="gauge" title={`${product.stock} in stock`}><i style={{ width: `${Math.min(100, (product.stock / Math.max(product.reorder_level, 1)) * 50)}%` }} /></div><b>{product.stock}</b></td>
              <td>{product.reorder_level}</td><td>₹{(product.price_paise / 100).toFixed(2)}</td>
            </tr>
          ))}</tbody>
        </table>}
      {!data?.data?.length && !isLoading && <div className="empty">No products match that search. Try a wider net.</div>}
      {data?.meta && <footer className="pagination">
        <span>{data.meta.page} / {data.meta.totalPages}</span>
        <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <button disabled={page >= data.meta.totalPages} onClick={() => setPage(page + 1)}>Next</button>
      </footer>}
    </section>
  );
}
