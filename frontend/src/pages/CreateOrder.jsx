import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api.js";

function key() { return crypto.randomUUID(); }

export default function CreateOrder() {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [lines, setLines] = useState([{ productId: "", sku: "", quantity: 1 }]);
  const [sku, setSku] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [shortages, setShortages] = useState({});
  const { data } = useQuery({ queryKey: ["product-options"], queryFn: () => api("/products?limit=100"), });

  const options = data?.data || [];
  const addLine = () => {
    const found = options.find((product) => product.sku.toLowerCase() === sku.toLowerCase() || product.name.toLowerCase().includes(sku.toLowerCase()));
    if (!found) { setError("No product matches that SKU or name."); return; }
    setLines((current) => [...current, { productId: found.id, sku: found.sku, quantity: 1 }]);
    setSku("");
  };
  const total = useMemo(() => lines.reduce((sum, line) => {
    const product = options.find((item) => item.id === line.productId);
    return sum + (product?.price_paise || 0) * Number(line.quantity || 0);
  }, 0), [lines, options]);

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true); setError(""); setSuccess(""); setShortages({});
    try {
      const result = await api("/orders", {
        method: "POST",
        headers: { "Idempotency-Key": key() },
        body: JSON.stringify({
          customerName, customerPhone: customerPhone || null,
          items: lines.filter((line) => line.productId).map((line) => ({ productId: line.productId, quantity: Number(line.quantity) })),
        }),
      });
      setSuccess(`Order ${result.data.order_number} registered.`);
      setLines([{ productId: "", sku: "", quantity: 1 }]);
    } catch (err) {
      setError(err.message);
      if (err.code === "INSUFFICIENT_STOCK") setShortages(Object.fromEntries(err.details.map((item) => [item.productId, item])));
    } finally { setSubmitting(false); }
  };

  return (
    <section className="page">
      <header className="page-heading"><div><p className="eyebrow">Dispatch instruction</p><h1>Create order</h1></div></header>
      <form className="order-form" onSubmit={submit}>
        <div className="customer-fields">
          <label>Customer name<input value={customerName} onChange={(event) => setCustomerName(event.target.value)} required /></label>
          <label>Phone <small>optional</small><input value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} /></label>
        </div>
        <div className="line-entry">
          <label>SKU or product name<input value={sku} onChange={(event) => setSku(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addLine(); } }} /></label>
          <button type="button" onClick={addLine}>Add line</button>
        </div>
        <div className="line-table">
          {lines.map((line, index) => {
            const product = options.find((item) => item.id === line.productId);
            const shortage = shortages[line.productId];
            return <div className="line-row" key={`${line.productId}-${index}`}>
              <div><small>SKU</small><b>{line.sku || "Select via entry"}</b></div>
              <label>Quantity<input type="number" min="1" value={line.quantity}
                onChange={(event) => setLines((current) => current.map((item, i) => i === index ? { ...item, quantity: event.target.value } : item))} /></label>
              {product && <div className="availability"><small>{product.stock} available</small><b>₹{(product.price_paise / 100).toFixed(2)}</b></div>}
              {shortage && <p className="shortage">requested {shortage.requested}, only {shortage.available} available</p>}
              <button type="button" aria-label="Remove line" onClick={() => setLines((current) => current.filter((_, i) => i !== index))}>×</button>
            </div>;
          })}
        </div>
        {error && <div className="error-line" role="alert">{error}</div>}
        {success && <div className="success-line" role="status">{success}</div>}
        <footer className="submit-bar"><span>Live total</span><strong>₹{(total / 100).toFixed(2)}</strong>
          <button className="primary" type="submit" disabled={submitting}>{submitting ? "Registering…" : "Submit order"}</button></footer>
      </form>
    </section>
  );
}
