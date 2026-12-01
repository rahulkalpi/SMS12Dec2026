import { Eye } from "lucide-react";
import { useState } from "react";
import CrudPage, { opt } from "../../components/CrudPage";
import { Alert, Badge, DataTable, Loader, Modal, Progress } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { fmtDate, initials, money } from "../../utils/format";

const fields = [
  { type: "section", label: "Student" },
  { name: "full_name", label: "Full name", required: true, maxLength: 200 },
  { name: "admission_no", label: "Admission no.", required: true, maxLength: 30, placeholder: "ADM2026016" },
  { name: "class_id", label: "Class", type: "select", options: opt.classes },
  { name: "roll_no", label: "Roll no.", type: "number", min: 1 },
  { name: "dob", label: "Date of birth", type: "date" },
  { name: "gender", label: "Gender", type: "select", numeric: false, options: opt.list({ value: "M", label: "Male" }, { value: "F", label: "Female" }, { value: "O", label: "Other" }) },
  { name: "blood_group", label: "Blood group", type: "select", numeric: false, options: opt.list("A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-") },
  { name: "admission_date", label: "Admission date", type: "date" },
  { type: "section", label: "Contact" },
  { name: "email", label: "Email", type: "email", maxLength: 150 },
  { name: "phone", label: "Phone", maxLength: 20 },
  { name: "address", label: "Address", span: 2, maxLength: 300 },
  { type: "section", label: "Guardian" },
  { name: "guardian_name", label: "Guardian name", maxLength: 150 },
  { name: "guardian_relation", label: "Relation", maxLength: 30, placeholder: "Father / Mother" },
  { name: "guardian_phone", label: "Guardian phone", maxLength: 20 },
  { type: "section", label: "Login" },
  { name: "username", label: "Username", maxLength: 100, hint: "Leave blank to use the admission number" },
  { name: "password", label: "Password", type: "password", required: true, optionalOnEdit: true, editHint: "Leave blank to keep the current password" },
  { name: "is_active", label: "Account active (can sign in)", type: "checkbox", span: 2 },
];

export default function Students() {
  const [viewing, setViewing] = useState(null);
  return (
    <>
      <CrudPage
        title="Students"
        subtitle="Admissions, class placement and student login accounts."
        endpoint="/api/admin/students"
        entity="Student"
        modalSize="wide"
        searchKeys={["full_name", "admission_no", "guardian_name", "phone"]}
        filters={[{ name: "class_id", label: "All classes", options: opt.classes }]}
        defaults={{ is_active: true }}
        columns={[
          {
            key: "full_name",
            label: "Student",
            render: (r) => (
              <div className="cell-main">
                <div className="avatar" style={{ width: 30, height: 30, fontSize: 11 }}>{initials(r.full_name)}</div>
                <div>
                  <strong>{r.full_name}</strong>
                  <small>{r.admission_no}</small>
                </div>
              </div>
            ),
          },
          { key: "class_label", label: "Class", render: (r) => r.class_label || <Badge tone="amber">Unassigned</Badge> },
          { key: "roll_no", label: "Roll", className: "num" },
          { key: "guardian_name", label: "Guardian", render: (r) => (r.guardian_name ? <div>{r.guardian_name}<div className="muted" style={{ fontSize: 12 }}>{r.guardian_phone}</div></div> : "—") },
          { key: "is_active", label: "Status", render: (r) => <Badge>{r.is_active ? "Active" : "Inactive"}</Badge> },
        ]}
        fields={fields}
        rowActions={(row) => (
          <button className="btn btn-ghost" title="View details" onClick={() => setViewing(row.id)}>
            <Eye size={15} />
          </button>
        )}
      />
      {viewing && <StudentDetail id={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}

function StudentDetail({ id, onClose }) {
  const { data: s, loading, error } = useApi(`/api/admin/students/${id}`);
  return (
    <Modal title="Student details" onClose={onClose} size="wide">
      {loading ? (
        <Loader />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : (
        <div className="stack">
          <div className="profile-head">
            <div className="avatar">{initials(s.full_name)}</div>
            <div>
              <h3>{s.full_name}</h3>
              <div className="muted">
                {s.admission_no} · {s.class_label || "No class"} · Roll {s.roll_no ?? "—"}
              </div>
            </div>
          </div>
          <div className="info-grid">
            {[
              ["Date of birth", fmtDate(s.dob)],
              ["Gender", s.gender],
              ["Blood group", s.blood_group],
              ["Phone", s.phone],
              ["Email", s.email],
              ["Guardian", s.guardian_name && `${s.guardian_name} (${s.guardian_relation || "—"})`],
              ["Guardian phone", s.guardian_phone],
              ["Login", s.username],
            ].map(([k, v]) => (
              <div key={k}>
                <div className="label">{k}</div>
                <div className="value">{v || "—"}</div>
              </div>
            ))}
          </div>
          <div>
            <div className="label muted" style={{ marginBottom: 4 }}>Attendance</div>
            <Progress value={s.attendance.percentage} />
            <small className="muted">
              {s.attendance.present} present · {s.attendance.absent} absent · {s.attendance.late} late · {s.attendance.leave} leave
            </small>
          </div>
          <div className="card">
            <DataTable
              rowKey="fee_structure_id"
              rows={s.fees}
              empty="No fees apply to this student's class."
              columns={[
                { key: "fee_type", label: "Fee" },
                { key: "due_date", label: "Due", render: (r) => fmtDate(r.due_date) },
                { key: "amount", label: "Amount", className: "num", render: (r) => money(r.amount) },
                { key: "paid", label: "Paid", className: "num", render: (r) => money(r.paid) },
                { key: "balance", label: "Balance", className: "num", render: (r) => money(r.balance) },
                { key: "status", label: "Status", render: (r) => <Badge>{r.status}</Badge> },
              ]}
            />
          </div>
        </div>
      )}
    </Modal>
  );
}
