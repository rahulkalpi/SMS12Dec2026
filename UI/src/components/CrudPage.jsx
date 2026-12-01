import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import api, { errorMessage } from "../api/axios";
import { useToast } from "../context/ToastContext";
import { invalidateLookups, useApi, useLookups } from "../hooks/useApi";
import { Alert, Card, DataTable, Field, Loader, Modal, PageHeader, SearchBox } from "./ui";

/* ------------------------------------------------------------ form fields
   field: { name, label, type: text|number|date|time|select|textarea|checkbox|password|section,
            options?: (lookups) => [{value, label}], required, span, hint, placeholder, numeric } */

const isNumericField = (f) => f.type === "number" || (f.type === "select" && f.numeric !== false);

export function emptyForm(fields, defaults = {}) {
  const form = {};
  for (const f of fields) {
    if (f.type === "section") continue;
    form[f.name] = f.type === "checkbox" ? false : "";
  }
  return { ...form, ...defaults };
}

/** Convert form strings into the JSON the API expects. */
export function toPayload(fields, form) {
  const out = {};
  for (const f of fields) {
    if (f.type === "section" || f.skip) continue;
    let v = form[f.name];
    if (f.type === "checkbox") v = Boolean(v);
    else if (v === "" || v === undefined) v = null;
    else if (isNumericField(f)) v = Number(v);
    out[f.name] = v;
  }
  return out;
}

export function FormFields({ fields, form, setForm, lookups, isEdit }) {
  const set = (name, value) => setForm((prev) => ({ ...prev, [name]: value }));
  return (
    <div className="form-grid">
      {fields.map((f, i) => {
        if (f.type === "section") return <div key={`s${i}`} className="form-section">{f.label}</div>;
        if (f.hideOnEdit && isEdit) return null;
        const common = {
          value: form[f.name] ?? "",
          onChange: (e) => set(f.name, e.target.value),
          required: f.required && !(f.optionalOnEdit && isEdit),
          disabled: f.disabledOnEdit && isEdit,
          placeholder: f.placeholder,
        };
        if (f.type === "checkbox") {
          return (
            <label key={f.name} className={`check-row ${f.span === 2 ? "field span-2" : ""}`}>
              <input type="checkbox" checked={Boolean(form[f.name])} onChange={(e) => set(f.name, e.target.checked)} />
              {f.label}
            </label>
          );
        }
        let input;
        if (f.type === "select") {
          const options = typeof f.options === "function" ? f.options(lookups, form) : f.options || [];
          input = (
            <select {...common}>
              <option value="">{f.placeholder || "— Select —"}</option>
              {options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          );
        } else if (f.type === "textarea") {
          input = <textarea {...common} rows={f.rows || 3} maxLength={f.maxLength} />;
        } else {
          input = (
            <input
              {...common}
              type={f.type || "text"}
              min={f.min}
              max={f.max}
              step={f.step}
              maxLength={f.maxLength}
              autoComplete={f.type === "password" ? "new-password" : "off"}
            />
          );
        }
        return (
          <Field
            key={f.name}
            label={f.label}
            required={f.required && !(f.optionalOnEdit && isEdit)}
            hint={isEdit && f.editHint ? f.editHint : f.hint}
            span={f.span}
          >
            {input}
          </Field>
        );
      })}
    </div>
  );
}

/* ---------------------------------------------------------- edit modal */
export function EditModal({ title, fields, initial, isEdit, onClose, onSubmit, lookups, size, children }) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSubmit(form);
    } catch (err) {
      setError(errorMessage(err, "Could not save"));
      setSaving(false);
    }
  };

  return (
    <Modal
      title={title}
      onClose={onClose}
      size={size}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="edit-form" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving..." : isEdit ? "Save changes" : "Create"}
          </button>
        </>
      }
    >
      <form id="edit-form" onSubmit={submit} className="stack" style={{ gap: 14 }}>
        <Alert>{error}</Alert>
        {children}
        <FormFields fields={fields} form={form} setForm={setForm} lookups={lookups} isEdit={isEdit} />
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------ CRUD page */
export default function CrudPage({
  title,
  subtitle,
  endpoint,
  listEndpoint,
  entity,
  columns,
  fields,
  filters = [],
  searchKeys = [],
  defaults,
  toForm,
  rowActions,
  headerExtra,
  modalSize,
  affectsLookups = false,
  canDelete = true,
}) {
  const lookups = useLookups();
  const notify = useToast();
  const [filterValues, setFilterValues] = useState({});
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null); // null = closed, {} = new, row = edit

  const query = new URLSearchParams(Object.entries(filterValues).filter(([, v]) => v)).toString();
  const { data: rows, loading, error, reload } = useApi(`${listEndpoint || endpoint}${query ? `?${query}` : ""}`, { initial: [] });

  const visible = useMemo(() => {
    if (!search) return rows;
    const s = search.toLowerCase();
    return rows.filter((r) => searchKeys.some((k) => String(r[k] ?? "").toLowerCase().includes(s)));
  }, [rows, search, searchKeys]);

  const afterChange = () => {
    if (affectsLookups) invalidateLookups();
    reload();
  };

  const save = async (form) => {
    const payload = toPayload(fields, form);
    if (editing.id) await api.put(`${endpoint}/${editing.id}`, payload);
    else await api.post(endpoint, payload);
    notify(`${entity} ${editing.id ? "updated" : "created"}`);
    setEditing(null);
    afterChange();
  };

  const remove = async (row) => {
    if (!window.confirm(`Delete this ${entity.toLowerCase()}? This cannot be undone.`)) return;
    try {
      await api.delete(`${endpoint}/${row.id}`);
      notify(`${entity} deleted`);
      afterChange();
    } catch (err) {
      notify(errorMessage(err), "error");
    }
  };

  const initialForm = () => {
    if (editing?.id) {
      const base = toForm ? toForm(editing) : editing;
      const form = emptyForm(fields);
      for (const k of Object.keys(form)) form[k] = base[k] ?? (typeof form[k] === "boolean" ? false : "");
      return form;
    }
    const d = typeof defaults === "function" ? defaults(lookups, filterValues) : defaults;
    return emptyForm(fields, { ...filterValuesAsForm(filterValues), ...d });
  };

  const allColumns = [
    ...columns,
    {
      key: "_actions",
      label: "",
      className: "actions",
      render: (row) => (
        <>
          {rowActions?.(row, reload)}
          <button className="btn btn-ghost" title="Edit" onClick={() => setEditing(row)}>
            <Pencil size={15} />
          </button>
          {canDelete && (
            <button className="btn btn-ghost" title="Delete" onClick={() => remove(row)}>
              <Trash2 size={15} />
            </button>
          )}
        </>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title={title} subtitle={subtitle}>
        {headerExtra}
        <button className="btn btn-primary" onClick={() => setEditing({})}>
          <Plus size={16} /> Add {entity}
        </button>
      </PageHeader>

      <Card flush>
        {(filters.length > 0 || searchKeys.length > 0) && (
          <div className="toolbar" style={{ paddingTop: 16 }}>
            {searchKeys.length > 0 && <SearchBox value={search} onChange={setSearch} />}
            {filters.map((f) => (
              <select
                key={f.name}
                value={filterValues[f.name] || ""}
                onChange={(e) => setFilterValues((v) => ({ ...v, [f.name]: e.target.value }))}
              >
                <option value="">{f.label}</option>
                {f.options(lookups).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ))}
            <span className="muted" style={{ marginLeft: "auto", fontSize: 12.5 }}>
              {visible.length} record{visible.length === 1 ? "" : "s"}
            </span>
          </div>
        )}
        {error && (
          <div style={{ padding: "0 18px 14px" }}>
            <Alert>{error}</Alert>
          </div>
        )}
        {loading ? <Loader /> : <DataTable columns={allColumns} rows={visible} />}
      </Card>

      {editing && (
        <EditModal
          title={editing.id ? `Edit ${entity}` : `Add ${entity}`}
          fields={fields}
          initial={initialForm()}
          isEdit={Boolean(editing.id)}
          lookups={lookups}
          size={modalSize}
          onClose={() => setEditing(null)}
          onSubmit={save}
        />
      )}
    </div>
  );
}

const filterValuesAsForm = (f) => Object.fromEntries(Object.entries(f).filter(([, v]) => v));

/* -------------------------------------------------- option helpers */
export const opt = {
  classes: (l) => l.classes.map((c) => ({ value: c.id, label: c.label })),
  subjects: (l) => l.subjects.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
  years: (l) => l.academic_years.map((y) => ({ value: y.id, label: y.name + (y.is_current ? " (current)" : "") })),
  teachers: (l) => (l.teachers || []).map((t) => ({ value: t.id, label: `${t.name} (${t.employee_no})` })),
  list: (...items) => items.map((v) => (typeof v === "object" ? v : { value: v, label: v })),
};
