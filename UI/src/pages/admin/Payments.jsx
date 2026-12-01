import { AlertTriangle, IndianRupee, Plus, Wallet } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import api, { errorMessage } from "../../api/axios";
import { Alert, Badge, Card, DataTable, Field, Loader, Modal, PageHeader, SearchBox, StatCard, Tabs } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { useApi, useLookups } from "../../hooks/useApi";
import { fmtDate, fmtDateTime, money } from "../../utils/format";

export default function Payments() {
  const lookups = useLookups();
  const [tab, setTab] = useState("payments");
  const [classId, setClassId] = useState("");
  const [search, setSearch] = useState("");
  const [collect, setCollect] = useState(null); // null closed, {} new, {student_id} prefilled

  const q = classId ? `?class_id=${classId}` : "";
  const payments = useApi(`/api/admin/payments${q}`, { initial: [] });
  const dues = useApi(`/api/admin/fees/dues${q}`, { initial: [] });

  const totals = useMemo(
    () => ({
      collected: dues.data.reduce((s, r) => s + r.paid, 0),
      balance: dues.data.reduce((s, r) => s + r.balance, 0),
      overdue: dues.data.reduce((s, r) => s + r.overdue, 0),
      defaulters: dues.data.filter((r) => r.overdue > 0).length,
    }),
    [dues.data],
  );

  const match = (r) => !search || `${r.student_name || r.full_name} ${r.admission_no} ${r.reference || ""}`.toLowerCase().includes(search.toLowerCase());

  const onSaved = () => {
    setCollect(null);
    payments.reload();
    dues.reload();
  };

  return (
    <div>
      <PageHeader title="Fee Collection" subtitle="Online payments by students and offline payments recorded by the office.">
        <button className="btn btn-primary" onClick={() => setCollect({})}>
          <Plus size={16} /> Record Payment
        </button>
      </PageHeader>

      <div className="grid grid-stats">
        <StatCard icon={Wallet} tone="green" value={money(totals.collected)} label="Collected" />
        <StatCard icon={IndianRupee} tone="blue" value={money(totals.balance)} label="Outstanding" />
        <StatCard icon={AlertTriangle} tone="red" value={money(totals.overdue)} label="Overdue" />
        <StatCard icon={AlertTriangle} tone="amber" value={totals.defaulters} label="Students with overdue fees" />
      </div>

      <Card flush>
        <div className="toolbar" style={{ paddingTop: 16 }}>
          <Tabs value={tab} onChange={setTab} options={[{ value: "payments", label: "Payments" }, { value: "dues", label: "Dues by student" }]} />
          <SearchBox value={search} onChange={setSearch} placeholder="Search student or reference..." />
          <select value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">All classes</option>
            {lookups.classes.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
        </div>

        {tab === "payments" ? (
          payments.loading ? <Loader /> : (
            <>
              <Alert>{payments.error}</Alert>
              <DataTable
                rows={payments.data.filter(match)}
                empty="No payments yet."
                columns={[
                  { key: "paid_at", label: "Date", render: (r) => <span className="muted">{fmtDateTime(r.paid_at)}</span> },
                  { key: "student_name", label: "Student", render: (r) => <div><strong>{r.student_name}</strong><div className="muted" style={{ fontSize: 12 }}>{r.admission_no} · {r.class_label}</div></div> },
                  { key: "fee_type", label: "Fee" },
                  { key: "method", label: "Method", render: (r) => <Badge tone="indigo">{r.method}</Badge> },
                  { key: "reference", label: "Reference", render: (r) => <code style={{ fontSize: 12 }}>{r.reference}</code> },
                  { key: "amount", label: "Amount", className: "num", render: (r) => <strong>{money(r.amount)}</strong> },
                ]}
              />
            </>
          )
        ) : dues.loading ? <Loader /> : (
          <>
            <Alert>{dues.error}</Alert>
            <DataTable
              rowKey="student_id"
              rows={dues.data.filter(match)}
              columns={[
                { key: "full_name", label: "Student", render: (r) => <div><strong>{r.full_name}</strong><div className="muted" style={{ fontSize: 12 }}>{r.admission_no}</div></div> },
                { key: "class_label", label: "Class" },
                { key: "total", label: "Total", className: "num", render: (r) => money(r.total) },
                { key: "paid", label: "Paid", className: "num", render: (r) => money(r.paid) },
                { key: "balance", label: "Balance", className: "num", render: (r) => <strong>{money(r.balance)}</strong> },
                { key: "overdue", label: "Overdue", className: "num", render: (r) => (r.overdue > 0 ? <span style={{ color: "var(--red)", fontWeight: 650 }}>{money(r.overdue)}</span> : <span className="muted">—</span>) },
                { key: "x", label: "", className: "actions", render: (r) => r.balance > 0 && <button className="btn btn-sm" onClick={() => setCollect({ student_id: r.student_id })}>Collect</button> },
              ]}
            />
          </>
        )}
      </Card>

      {collect && <RecordPayment preset={collect} onClose={() => setCollect(null)} onSaved={onSaved} />}
    </div>
  );
}

function RecordPayment({ preset, onClose, onSaved }) {
  const notify = useToast();
  const students = useApi("/api/admin/students", { initial: [] });
  const [studentId, setStudentId] = useState(preset.student_id ? String(preset.student_id) : "");
  const detail = useApi(studentId ? `/api/admin/students/${studentId}` : null);
  const [form, setForm] = useState({ fee_structure_id: "", amount: "", method: "Cash", reference: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const open = (detail.data?.fees || []).filter((f) => f.balance > 0);
  const selected = open.find((f) => String(f.fee_structure_id) === form.fee_structure_id);

  useEffect(() => {
    setForm((f) => ({ ...f, fee_structure_id: "", amount: "" }));
  }, [studentId]);

  const pickFee = (id) => {
    const fee = open.find((f) => String(f.fee_structure_id) === id);
    setForm((f) => ({ ...f, fee_structure_id: id, amount: fee ? String(fee.balance) : "" }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api.post("/api/admin/payments", {
        student_id: Number(studentId),
        fee_structure_id: Number(form.fee_structure_id),
        amount: Number(form.amount),
        method: form.method,
        reference: form.reference || null,
      });
      notify("Payment recorded");
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Record offline payment"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="pay-form" disabled={saving || !selected}>
            {saving ? "Saving..." : "Record payment"}
          </button>
        </>
      }
    >
      <form id="pay-form" onSubmit={submit} className="stack" style={{ gap: 14 }}>
        <Alert>{error}</Alert>
        <Field label="Student" required>
          <select value={studentId} onChange={(e) => setStudentId(e.target.value)} required>
            <option value="">— Select student —</option>
            {students.data.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name} ({s.admission_no}) · {s.class_label || "No class"}
              </option>
            ))}
          </select>
        </Field>
        {studentId && detail.loading && <Loader text="Loading fees..." />}
        {studentId && !detail.loading && open.length === 0 && <Alert type="success">This student has no outstanding fees.</Alert>}
        {open.length > 0 && (
          <>
            <Field label="Fee" required>
              <select value={form.fee_structure_id} onChange={(e) => pickFee(e.target.value)} required>
                <option value="">— Select fee —</option>
                {open.map((f) => (
                  <option key={f.fee_structure_id} value={f.fee_structure_id}>
                    {f.fee_type} — balance {money(f.balance)} (due {fmtDate(f.due_date)})
                  </option>
                ))}
              </select>
            </Field>
            <div className="form-grid">
              <Field label="Amount (₹)" required hint={selected ? `Balance: ${money(selected.balance)}` : undefined}>
                <input type="number" min="1" step="0.01" max={selected?.balance} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
              </Field>
              <Field label="Method" required>
                <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
                  {["Cash", "Cheque", "BankTransfer", "Card", "UPI"].map((m) => <option key={m}>{m}</option>)}
                </select>
              </Field>
              <Field label="Reference / receipt no." span={2} hint="Leave blank to generate one">
                <input value={form.reference} maxLength={50} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
              </Field>
            </div>
          </>
        )}
      </form>
    </Modal>
  );
}
