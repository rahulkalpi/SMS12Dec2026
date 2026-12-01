import { AlertCircle, Inbox, Search, X } from "lucide-react";
import { useEffect } from "react";

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </div>
  );
}

export function Card({ title, badge, action, children, flush, className = "" }) {
  return (
    <div className={`card ${className}`}>
      {(title || action) && (
        <div className="card-header">
          <h3>
            {title}
            {badge}
          </h3>
          {action}
        </div>
      )}
      <div className={`card-body ${flush ? "flush" : ""}`}>{children}</div>
    </div>
  );
}

export function StatCard({ icon: Icon, tone = "blue", value, label, delta, deltaTone }) {
  return (
    <div className="card stat">
      <div className={`stat-icon tone-${tone}`}>
        <Icon size={17} />
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      {delta != null && <span className={`pill tone-${deltaTone || "green"}`}>{delta}</span>}
    </div>
  );
}

const STATUS_TONES = {
  Paid: "green", Partial: "amber", Due: "blue", Overdue: "red",
  Present: "green", Absent: "red", Late: "amber", Leave: "sky",
  Pass: "green", Fail: "red", Pending: "gray",
  Published: "green", Draft: "gray", Active: "green", Inactive: "red",
  Success: "green", admin: "purple", teacher: "sky", student: "indigo",
  all: "gray",
};

export function Badge({ children, tone }) {
  return <span className={`pill tone-${tone || STATUS_TONES[children] || "gray"}`}>{children}</span>;
}

export function Progress({ value, max = 100, tone }) {
  const pctValue = value == null ? 0 : Math.max(0, Math.min(100, (value / max) * 100));
  const color =
    tone || (pctValue >= 75 ? "var(--green)" : pctValue >= 50 ? "var(--amber)" : "var(--red)");
  return (
    <div className="bar">
      <div className="bar-track">
        <div className="bar-fill" style={{ width: `${pctValue}%`, background: color }} />
      </div>
      <span style={{ color }}>{value == null ? "—" : `${Math.round(pctValue)}%`}</span>
    </div>
  );
}

export function Modal({ title, onClose, children, footer, size = "" }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${size}`} role="dialog" aria-modal="true">
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, required, hint, span, children }) {
  return (
    <label className={`field ${span === 2 ? "span-2" : ""}`}>
      <span>
        {label} {required && <span className="req">*</span>}
      </span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Alert({ type = "error", children }) {
  if (!children) return null;
  return (
    <div className={`alert alert-${type}`}>
      <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
      <div>{children}</div>
    </div>
  );
}

export function Loader({ text = "Loading..." }) {
  return (
    <div className="loader">
      <div className="spinner" /> {text}
    </div>
  );
}

export function Empty({ icon: Icon = Inbox, children = "Nothing here yet." }) {
  return (
    <div className="empty">
      <Icon size={30} />
      <div>{children}</div>
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder = "Search..." }) {
  return (
    <div className="search">
      <Search size={15} />
      <input className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}

/** Simple table. columns: [{ key, label, render?(row), className? }] */
export function DataTable({ columns, rows, empty, rowKey = "id", onRowClick }) {
  if (!rows?.length) return <Empty>{empty || "No records found."}</Empty>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.className}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={row[rowKey] ?? i}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              style={onRowClick ? { cursor: "pointer" } : undefined}
            >
              {columns.map((c) => (
                <td key={c.key} className={c.className}>
                  {c.render ? c.render(row) : (row[c.key] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Tabs({ value, onChange, options }) {
  return (
    <div className="tabs">
      {options.map((o) => (
        <button key={o.value} className={value === o.value ? "on" : ""} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
