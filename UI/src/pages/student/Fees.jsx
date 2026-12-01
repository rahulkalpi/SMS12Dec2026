import { AlertTriangle, Building2, Check, CreditCard, IndianRupee, Printer, Smartphone, Wallet } from "lucide-react";
import { useState } from "react";
import api, { errorMessage } from "../../api/axios";
import { Alert, Badge, Card, DataTable, Field, Loader, Modal, PageHeader, StatCard } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useApi } from "../../hooks/useApi";
import { fmtDate, fmtDateTime, money } from "../../utils/format";

export default function Fees() {
  const { data, loading, error, reload } = useApi("/api/student/fees");
  const [paying, setPaying] = useState(null);
  const [receipt, setReceipt] = useState(null);

  if (loading) return <Loader />;
  if (error) return <Alert>{error}</Alert>;
  const { summary } = data;

  return (
    <div>
      <PageHeader title="Pay Fees" subtitle="Your fee schedule for this academic year, payments and receipts." />

      <div className="grid grid-stats">
        <StatCard icon={Wallet} tone="blue" value={money(summary.total)} label="Total Fees" />
        <StatCard icon={Check} tone="green" value={money(summary.paid)} label="Paid" />
        <StatCard icon={IndianRupee} tone="amber" value={money(summary.balance)} label="Balance Due" />
        <StatCard icon={AlertTriangle} tone="red" value={money(summary.overdue)} label="Overdue" />
      </div>

      <div className="stack">
        <Card title="Fee Schedule" flush>
          <DataTable
            rowKey="fee_structure_id"
            rows={data.items}
            empty="No fees have been set for your class yet."
            columns={[
              { key: "fee_type", label: "Fee", render: (f) => <div><strong>{f.fee_type}</strong><div className="muted" style={{ fontSize: 12 }}>{f.description}</div></div> },
              { key: "due_date", label: "Due date", render: (f) => fmtDate(f.due_date) },
              { key: "amount", label: "Amount", className: "num", render: (f) => money(f.amount) },
              { key: "paid", label: "Paid", className: "num", render: (f) => money(f.paid) },
              { key: "balance", label: "Balance", className: "num", render: (f) => <strong>{money(f.balance)}</strong> },
              { key: "status", label: "Status", render: (f) => <Badge>{f.status}</Badge> },
              {
                key: "x",
                label: "",
                className: "actions",
                render: (f) =>
                  f.balance > 0 && (
                    <button className="btn btn-primary btn-sm" onClick={() => setPaying(f)}>
                      Pay {money(f.balance)}
                    </button>
                  ),
              },
            ]}
          />
        </Card>

        <Card title="Payment History" flush>
          <DataTable
            rows={data.payments}
            empty="No payments yet."
            columns={[
              { key: "paid_at", label: "Date", render: (p) => fmtDateTime(p.paid_at) },
              { key: "fee_type", label: "Fee" },
              { key: "method", label: "Method", render: (p) => <Badge tone="indigo">{p.method}</Badge> },
              { key: "reference", label: "Reference", render: (p) => <code style={{ fontSize: 12 }}>{p.reference}</code> },
              { key: "amount", label: "Amount", className: "num", render: (p) => <strong>{money(p.amount)}</strong> },
              { key: "x", label: "", className: "actions", render: (p) => <button className="btn btn-sm" onClick={() => setReceipt(p)}>Receipt</button> },
            ]}
          />
        </Card>
      </div>

      {paying && (
        <PayModal
          fee={paying}
          onClose={() => setPaying(null)}
          onPaid={(payment) => {
            setPaying(null);
            setReceipt(payment);
            reload();
          }}
        />
      )}
      {receipt && <ReceiptModal payment={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}

const METHODS = [
  ["UPI", Smartphone],
  ["Card", CreditCard],
  ["NetBanking", Building2],
];

function PayModal({ fee, onClose, onPaid }) {
  const [method, setMethod] = useState("UPI");
  const [amount, setAmount] = useState(String(fee.balance));
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);

  const pay = async (e) => {
    e.preventDefault();
    setPaying(true);
    setError("");
    try {
      const res = await api.post("/api/student/fees/pay", { fee_structure_id: fee.fee_structure_id, amount: Number(amount), method });
      onPaid(res.data);
    } catch (err) {
      setError(errorMessage(err, "Payment failed"));
      setPaying(false);
    }
  };

  return (
    <Modal
      title={`Pay ${fee.fee_type}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose} disabled={paying}>Cancel</button>
          <button className="btn btn-primary" form="pay" disabled={paying}>
            {paying ? "Processing..." : `Pay ${money(Number(amount) || 0)}`}
          </button>
        </>
      }
    >
      <form id="pay" onSubmit={pay} className="stack" style={{ gap: 14 }}>
        <Alert>{error}</Alert>
        <Alert type="info">Demo payment gateway: no money is charged. Connect a real gateway before going live.</Alert>
        <Field label="Amount (₹)" required hint={`Balance due: ${money(fee.balance)}. You can pay part of it.`}>
          <input type="number" min="1" step="0.01" max={fee.balance} value={amount} onChange={(e) => setAmount(e.target.value)} required />
        </Field>
        <div>
          <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-h)", marginBottom: 6 }}>Payment method</div>
          <div className="pay-methods">
            {METHODS.map(([m, Icon]) => (
              <button type="button" key={m} className={method === m ? "on" : ""} onClick={() => setMethod(m)}>
                <Icon size={20} />
                {m === "NetBanking" ? "Net Banking" : m}
              </button>
            ))}
          </div>
        </div>
        {method === "UPI" && (
          <Field label="UPI ID"><input placeholder="name@bank" required /></Field>
        )}
        {method === "Card" && (
          <div className="form-grid">
            <Field label="Card number" span={2}><input inputMode="numeric" placeholder="4111 1111 1111 1111" required /></Field>
            <Field label="Expiry"><input placeholder="MM/YY" required /></Field>
            <Field label="CVV"><input type="password" inputMode="numeric" maxLength={4} placeholder="•••" required /></Field>
          </div>
        )}
        {method === "NetBanking" && (
          <Field label="Bank">
            <select required defaultValue="">
              <option value="" disabled>— Select bank —</option>
              {["State Bank of India", "HDFC Bank", "ICICI Bank", "Axis Bank", "Kotak Mahindra Bank"].map((b) => <option key={b}>{b}</option>)}
            </select>
          </Field>
        )}
      </form>
    </Modal>
  );
}

function ReceiptModal({ payment, onClose }) {
  const { user } = useAuth();
  return (
    <Modal
      title="Payment receipt"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={() => window.print()}><Printer size={15} /> Print</button>
          <button className="btn btn-primary" onClick={onClose}>Done</button>
        </>
      }
    >
      <div className="receipt">
        <div className="check"><Check size={26} /></div>
        <div className="muted">Payment successful</div>
        <div className="big-number">{money(payment.amount)}</div>
      </div>
      <ul className="kv-list" style={{ marginTop: 10 }}>
        <li><span className="k">Student</span><span className="v">{payment.student_name || user.full_name}</span></li>
        <li><span className="k">Admission no.</span><span className="v">{payment.admission_no}</span></li>
        <li><span className="k">Fee</span><span className="v">{payment.fee_type}</span></li>
        <li><span className="k">Method</span><span className="v">{payment.method}</span></li>
        <li><span className="k">Reference</span><span className="v"><code>{payment.reference}</code></span></li>
        <li><span className="k">Date</span><span className="v">{fmtDateTime(payment.paid_at)}</span></li>
      </ul>
    </Modal>
  );
}
