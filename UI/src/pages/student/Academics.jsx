import { useState } from "react";
import TimetableGrid from "../../components/TimetableGrid";
import { Alert, Badge, Card, DataTable, Loader, PageHeader, Tabs } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { fmtDate, todayISO } from "../../utils/format";

export default function Academics() {
  const { data, loading, error } = useApi("/api/student/academics");
  const [tab, setTab] = useState("open");

  if (loading) return <Loader />;
  if (error) return <Alert>{error}</Alert>;

  const today = todayISO();
  const assignments = data.assignments.filter((a) => (tab === "open" ? a.due_date >= today : a.due_date < today));

  return (
    <div>
      <PageHeader title="Academics" subtitle={`${data.class.label} · Room ${data.class.room || "—"} · Class teacher: ${data.class.class_teacher_name || "—"}`} />

      <div className="stack">
        <Card title="Weekly Timetable">
          <TimetableGrid entries={data.timetable} />
        </Card>

        <div className="grid grid-halves">
          <Card title="My Subjects" flush>
            <DataTable
              rows={data.subjects}
              columns={[
                { key: "code", label: "Code", render: (s) => <Badge tone="indigo">{s.code}</Badge> },
                { key: "name", label: "Subject", render: (s) => <strong>{s.name}</strong> },
                { key: "teacher_name", label: "Teacher", render: (s) => s.teacher_name || <span className="muted">—</span> },
              ]}
            />
          </Card>

          <Card
            title="Assignments"
            action={<Tabs value={tab} onChange={setTab} options={[{ value: "open", label: "Open" }, { value: "past", label: "Past" }]} />}
            flush
          >
            <DataTable
              rows={assignments}
              empty={tab === "open" ? "No open assignments." : "No past assignments."}
              columns={[
                { key: "title", label: "Assignment", render: (a) => <div><strong>{a.title}</strong><div className="muted" style={{ fontSize: 12 }}>{a.description}</div></div> },
                { key: "subject_name", label: "Subject" },
                { key: "due_date", label: "Due", render: (a) => fmtDate(a.due_date) },
              ]}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
