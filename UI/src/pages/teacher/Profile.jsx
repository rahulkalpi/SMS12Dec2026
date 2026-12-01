import { useEffect, useState } from "react";
import api, { errorMessage } from "../../api/axios";
import { Alert, Card, Field, Loader, PageHeader } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { useApi } from "../../hooks/useApi";
import { fmtDate, initials } from "../../utils/format";

export default function TeacherProfile() {
  const notify = useToast();
  const { data, loading, error, setData } = useApi("/api/teacher/profile");
  const [form, setForm] = useState({ email: "", phone: "", qualification: "", address: "" });
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setForm({ email: data.email || "", phone: data.phone || "", qualification: data.qualification || "", address: data.address || "" });
  }, [data]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveError("");
    try {
      const res = await api.put("/api/teacher/profile", form);
      setData(res.data);
      notify("Profile updated");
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
      <PageHeader title="My Profile" subtitle="Keep your contact details up to date." />
      <div className="grid grid-2">
        <Card title="Contact details">
          <form onSubmit={submit} className="stack" style={{ gap: 14 }}>
            <Alert>{saveError}</Alert>
            <div className="form-grid">
              <Field label="Email"><input type="email" value={form.email} onChange={set("email")} maxLength={150} /></Field>
              <Field label="Phone"><input value={form.phone} onChange={set("phone")} maxLength={20} /></Field>
              <Field label="Qualification" span={2}><input value={form.qualification} onChange={set("qualification")} maxLength={150} /></Field>
              <Field label="Address" span={2}><textarea value={form.address} onChange={set("address")} maxLength={300} rows={2} /></Field>
            </div>
            <div><button className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button></div>
          </form>
        </Card>
        <Card>
          <div className="stack" style={{ paddingTop: 14 }}>
            <div className="profile-head">
              <div className="avatar" style={{ background: "var(--sky)" }}>{initials(data.full_name)}</div>
              <div>
                <h3>{data.full_name}</h3>
                <div className="muted">Employee no. {data.employee_no}</div>
              </div>
            </div>
            <div className="info-grid">
              <div><div className="label">Username</div><div className="value">{data.username}</div></div>
              <div><div className="label">Joined</div><div className="value">{fmtDate(data.joining_date)}</div></div>
              <div><div className="label">Gender</div><div className="value">{data.gender || "—"}</div></div>
            </div>
            <small className="muted">Name and employee number can only be changed by the admin.</small>
          </div>
        </Card>
      </div>
    </div>
  );
}
