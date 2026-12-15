import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";

export default function Login() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventEvent?.();
    event.preventDefault();
    setError("");
    try {
      const payload = await api("/auth/login", { method: "POST", body: JSON.stringify(form) });
      localStorage.setItem("ga_token", payload.data.token);
      localStorage.setItem("ga_user", JSON.stringify(payload.data.user));
      navigate("/");
    } catch (err) { setError(err.message); }
  };

  return (
    <main className="login-grid">
      <section className="login-brief">
        <div className="brand-mark">GA</div>
        <p className="eyebrow">General Aeronautics / Warehouse 01</p>
        <h1>Inventory<br />control plane.</h1>
        <p>Parts issued. Orders tracked. Stock accounted for.</p>
      </section>
      <form className="login-form" onSubmit={submit}>
        <p className="eyebrow">Secure access</p>
        <h2>Operator sign-in</h2>
        <label>Email<input type="email" autoComplete="email" value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label>
        <label>Password<input type="password" autoComplete="current-password" value={form.password}
          onChange={(event) => setForm({ ...form, password: event.target.value })} required /></label>
        {error && <div className="error-line" role="alert">{error}</div>}
        <button className="primary" type="submit">Enter operations</button>
      </form>
    </main>
  );
}
