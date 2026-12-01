import { useEffect, useState } from "react";
import api, { errorMessage } from "../../api/axios";
import { Alert, Card, Field, Loader, PageHeader } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { useApi } from "../../hooks/useApi";
import { fmtDate, initials } from "../../utils/format";

const EDITABLE = ["email", "phone", "address", "blood_group", "guardian_name", "guardian_relation", "guardian_phone"];

export default function StudentProfile() {
  const notify = useToast();
  const { data, loading, error, setData } = useApi("/api/student/profile");
  const [form, setForm] = useState(Object.fromEntries(EDITABLE.map((k) => [k, ""])));
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setForm(Object.fromEntries(EDITABLE.map((k) => [k, data[k] || ""])));
  }, [data]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveError("");
    try {
      const res = await api.put("/api/student/profile", form);
      setData(res.data);
      notify("Your details were updated");
    } catch (err) {
      setSaveError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader />;
  if (error) return <Alert>{error}</Alert>;

  return (
    <div>
      <PageHeader title="Update Student Details" subtitle="Keep your contact and guardian information current." />
      <div className="grid grid-2">
        <Card title="Contact & guardian">
          <form onSubmit={submit} className="stack" style={{ gap: 14 }}>
            <Alert>{saveError}</Alert>
            <div className="form-grid">
              <div className="form-section">Contact</div>
              <Field label="Email"><input type="email" value={form.email} onChange={set("email")} maxLength={150} /></Field>
              <Field label="Phone"><input value={form.phone} onChange={set("phone")} maxLength={20} /></Field>
              <Field label="Address" span={2}><textarea value={form.address} onChange={set("address")} maxLength={300} rows={2} /></Field>
              <Field label="Blood group">
                <select value={form.blood_group} onChange={set("blood_group")}>
                  <option value="">—</option>
                  {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((b) => <option key={b}>{b}</option>)}
                </select>
              </Field>
              <div />
              <div className="form-section">Guardian</div>
              <Field label="Guardian name"><input value={form.guardian_name} onChange={set("guardian_name")} maxLength={150} /></Field>
              <Field label="Relation"><input value={form.guardian_relation} onChange={set("guardian_relation")} maxLength={30} placeholder="Father / Mother" /></Field>
              <Field label="Guardian phone"><input value={form.guardian_phone} onChange={set("guardian_phone")} maxLength={20} /></Field>
            </div>
            <div><button className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button></div>
          </form>
        </Card>

        <Card>
          <div className="stack" style={{ paddingTop: 14 }}>
            <div className="profile-head">
              <div className="avatar" style={{ background: "var(--indigo)" }}>{initials(data.full_name)}</div>
              <div>
                <h3>{data.full_name}</h3>
                <div className="muted">{data.class_label} · Roll {data.roll_no ?? "—"}</div>
              </div>
            </div>
            <div className="info-grid">
              <div><div className="label">Admission no.</div><div className="value">{data.admission_no}</div></div>
              <div><div className="label">Date of birth</div><div className="value">{fmtDate(data.dob)}</div></div>
              <div><div className="label">Gender</div><div className="value">{{ M: "Male", F: "Female", O: "Other" }[data.gender] || "—"}</div></div>
              <div><div className="label">Admitted on</div><div className="value">{fmtDate(data.admission_date)}</div></div>
            </div>
            <small className="muted">Name, class, roll number and date of birth can only be changed by the school office.</small>
          </div>
        </Card>
      </div>
    </div>
  );
}
