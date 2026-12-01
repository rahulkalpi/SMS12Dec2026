import { useState } from "react";
import api, { errorMessage } from "../../api/axios";
import { Alert, Card, Field, PageHeader } from "../../components/ui";
import { useToast } from "../../context/ToastContext";

export default function ChangePassword() {
  const notify = useToast();
  const [form, setForm] = useState({ current_password: "", new_password: "", confirm: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.new_password !== form.confirm) {
      setError("New password and confirmation do not match");
      return;
    }
    setSaving(true);
    try {
      await api.post("/api/auth/change-password", {
        current_password: form.current_password,
        new_password: form.new_password,
      });
      notify("Password changed");
      setForm({ current_password: "", new_password: "", confirm: "" });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="Change Password" subtitle="Use at least 6 characters. You stay signed in after changing it." />
      <Card className="" title="Update your password">
        <form onSubmit={submit} className="stack" style={{ maxWidth: 420, gap: 14 }}>
          <Alert>{error}</Alert>
          <Field label="Current password" required>
            <input type="password" value={form.current_password} onChange={set("current_password")} required autoComplete="current-password" />
          </Field>
          <Field label="New password" required>
            <input type="password" value={form.new_password} onChange={set("new_password")} required minLength={6} autoComplete="new-password" />
          </Field>
          <Field label="Confirm new password" required>
            <input type="password" value={form.confirm} onChange={set("confirm")} required minLength={6} autoComplete="new-password" />
          </Field>
          <div>
            <button className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Change password"}
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}
