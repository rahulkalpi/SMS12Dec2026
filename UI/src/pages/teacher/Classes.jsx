import { School, Users } from "lucide-react";
import { useState } from "react";
import { Alert, Badge, Card, DataTable, Empty, Loader, Modal, PageHeader } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function TeacherClasses() {
  const { data, loading, error } = useApi("/api/teacher/classes", { initial: [] });
  const [open, setOpen] = useState(null);

  return (
    <div>
      <PageHeader title="My Classes" subtitle="Classes you teach or are class teacher of." />
      <Alert>{error}</Alert>
      {loading ? (
        <Loader />
      ) : data.length === 0 ? (
        <Card><Empty icon={School}>You have not been assigned to any class yet. Ask the admin.</Empty></Card>
      ) : (
        <div className="grid grid-3">
          {data.map((c) => (
            <div key={c.id} className="card class-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <h4>{c.label}</h4>
                  <div className="muted" style={{ fontSize: 12.5 }}>Room {c.room || "—"} · Class teacher: {c.class_teacher_name || "—"}</div>
                </div>
                {c.is_class_teacher && <Badge tone="purple">Class Teacher</Badge>}
              </div>
              <div className="chips">
                {c.subjects.map((s) => (
                  <Badge key={s.id} tone={s.mine ? "blue" : "gray"}>{s.name}</Badge>
                ))}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 4 }}>
                <span className="muted"><Users size={14} style={{ verticalAlign: -2 }} /> {c.student_count} students</span>
                <button className="btn btn-sm" onClick={() => setOpen(c)}>View students</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {open && <StudentsModal cls={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function StudentsModal({ cls, onClose }) {
  const { data, loading, error } = useApi(`/api/teacher/classes/${cls.id}/students`, { initial: [] });
  return (
    <Modal title={`Students — ${cls.label}`} onClose={onClose} size="wide">
      <Alert>{error}</Alert>
      {loading ? (
        <Loader />
      ) : (
        <div className="card">
          <DataTable
            rows={data}
            columns={[
              { key: "roll_no", label: "Roll", className: "muted" },
              { key: "full_name", label: "Name", render: (r) => <strong>{r.full_name}</strong> },
              { key: "admission_no", label: "Admission no." },
              { key: "guardian_name", label: "Guardian" },
              { key: "guardian_phone", label: "Guardian phone" },
            ]}
          />
        </div>
      )}
    </Modal>
  );
}
