import React, { useEffect, useMemo, useState } from "react";
import { NavLink, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Products from "./pages/Products.jsx";
import CreateOrder from "./pages/CreateOrder.jsx";
import Orders from "./pages/Orders.jsx";

export const AuthContext = React.createContext(null);

function readUser() {
  try { return JSON.parse(localStorage.getItem("ga_user")); } catch { return null; }
}

function Shell({ children }) {
  const navigate = useNavigate();
  const [user] = useState(readUser);
  const [theme, setTheme] = useState(() => localStorage.getItem("ga_theme") || "paper");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("ga_theme", theme);
  }, [theme]);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
      if (event.key === "/" && document.activeElement?.tagName !== "INPUT") {
        event.preventDefault();
        document.getElementById("global-search")?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const logout = () => {
    localStorage.clear();
    navigate("/login");
  };

  const commands = useMemo(() => [
    ["Dashboard", "/"],
    ["Products", "/products"],
    ["Create order", "/orders/new"],
    ["Orders", "/orders"],
  ].filter(([label]) => label.toLowerCase().includes(query.toLowerCase())), [query]);

  return (
    <div className="app-shell">
      <aside className="rail">
        <div className="brand-mark" aria-label="General Aeronautics">GA</div>
        <nav aria-label="Primary">
          <NavLink to="/" end><span>01</span> Dashboard</NavLink>
          <NavLink to="/products"><span>02</span> Products</NavLink>
          <NavLink to="/orders"><span>03</span> Orders</NavLink>
          <NavLink to="/orders/new"><span>04</span> Create</NavLink>
        </nav>
        <button className="theme-toggle" onClick={() => setTheme(theme === "paper" ? "night" : "paper")}
          aria-label="Toggle color theme">{theme === "paper" ? "Night" : "Paper"} theme</button>
      </aside>
      <main className="workspace">
        <header className="topbar">
          <div className="context"><b>GA / FLIGHT OPS</b><span>{user?.role || "EMPLOYEE"}</span></div>
          <input id="global-search" className="global-search" placeholder="Search /" value={query}
            onFocus={() => setPaletteOpen(true)} onChange={(event) => setQuery(event.target.value)} />
          <button className="icon-button" aria-label="Notifications" title="Notifications">◉</button>
          <button className="user-chip" onClick={logout}>{user?.name || "Operator"} · Exit</button>
        </header>
        {children}
      </main>
      {paletteOpen && (
        <div className="palette-backdrop" onMouseDown={() => setPaletteOpen(false)}>
          <div className="command-palette" role="dialog" aria-label="Command palette" onMouseDown={(event) => event.stopPropagation()}>
            <input autoFocus placeholder="Type a command..." value={query} onChange={(event) => setQuery(event.target.value)} />
            {commands.map(([label, path]) => <button key={path} onClick={() => { navigate(path); setPaletteOpen(false); }}>{label}</button>)}
          </div>
        </div>
      )}
    </div>
  );
}

function Protected({ children }) {
  return localStorage.getItem("ga_token") ? <Shell>{children}</Shell> : <Navigate to="/login" replace />;
}

export default function App() {
  const user = readUser();
  return (
    <AuthContext.Provider value={{ user }}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Protected><Dashboard /></Protected>} />
        <Route path="/products" element={<Protected><Products /></Protected>} />
        <Route path="/orders" element={<Protected><Orders /></Protected>} />
        <Route path="/orders/new" element={<Protected><CreateOrder /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthContext.Provider>
  );
}
