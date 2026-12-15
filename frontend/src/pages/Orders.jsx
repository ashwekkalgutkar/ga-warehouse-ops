import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../api.js";

export default function Orders() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["orders", page, status],
    queryFn: () => api(`/orders?page=${page}&limit=20${status ? `&status=${status}` : ""}`),
  });
  const cancel = useMutation({ mutationFn: (id) => api(`/orders/${id}/cancel`, { method: "POST", body: "{}" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["orders"] }) });
  const advance = useMutation({ mutationFn: ({ id, status }) => api(`/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["orders"] }) });

  const admin = (() => { try { return JSON.parse(localStorage.getItem("ga_user"))?.role === "ADMIN"; } catch { return false; } })();
  return (
    <section className="page">
      <header className="page-heading"><div><p className="eyebrow">Movement log</p><h1>Orders</h1></div>
        <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All</option><option>PENDING</option><option>PROCESSING</option><option>COMPLETED</option><option>CANCELLED</option>
        </select></label>
      </header>
      {isLoading ? <div className="loading">Retrieving manifests…</div> : error ? <div className="error-line">{error.message}</div> :
        data?.data?.length ? data.data.map((order) => (
          <article className="order-card" key={order.id}>
            <div className="order-id"><span>{order.order_number}</span><small>{order.customer_name}</small></div>
            <div className={`tracker ${order.status.toLowerCase()}`}>
              {["PENDING","PROCESSING","COMPLETED"].map((step, index) => <React.Fragment key={step}>
                {index > 0 && <i />}
                <span className={order.status === "CANCELLED" ? "" : ["PENDING","PROCESSING","COMPLETED"].indexOf(order.status) >= index ? "active" : ""}>{step}</span>
              </React.Fragment>)}
              {order.status === "CANCELLED" && <b>CANCELLED</b>}
            </div>
            <div className="order-actions">
              <strong>₹{(order.total_paise / 100).toFixed(2)}</strong>
              {(order.status === "PENDING" || order.status === "PROCESSING") && <button onClick={() => cancel.mutate(order.id)}>Cancel</button>}
              {admin && order.status === "PENDING" && <button onClick={() => advance.mutate({ id: order.id, status: "PROCESSING" })}>Start</button>}
              {admin && order.status === "PROCESSING" && <button onClick={() => advance.mutate({ id: order.id, status: "COMPLETED" })}>Complete</button>}
            </div>
          </article>
        )) : <div className="empty">No orders yet. The warehouse is suspiciously quiet.</div>}
    </section>
  );
}
