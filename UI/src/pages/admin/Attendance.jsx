import { CalendarCheck, Clock, UserCheck, UserX } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, Badge, Card, DataTable, Empty, Loader, PageHeader, Progress, StatCard } from "../../components/ui";
import { useApi, useLookups } from "../../hooks/useApi";
import { fmtDate, todayISO } from "../../utils/format";

export default function Attendance() {
  const lookups = useLookups();
  const [classId, setClassId] = useState("");
  const [day, setDay] = useState(todayISO());
  const { data, loading, error } = useApi(classId ? `/api/admin/attendance?class_id=${classId}&day=${day}` : null);

  useEffect(() => {
    if (!classId && lookups.classes.length) setClassId(String(lookups.classes[0].id));
  }, [lookups.classes, classId]);

  const rows = data?.rows || [];
  const count = (s) => rows.filter((r) => r.status === s).length;
  const notMarked = rows.filter((r) => !r.status).length;

  return (
    <div>
      <PageHeader title="Attendance" subtitle="Daily attendance marked by class teachers.">
        <select className="input" style={{ width: 190 }} value={classId} onChange={(e) => setClassId(e.target.value)}>
          {lookups.classes.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
        <input className="input" type="date" style={{ width: 170 }} value={day} max={todayISO()} onChange={(e) => setDay(e.target.value)} />
      </PageHeader>

      <div className="grid grid-stats">
        <StatCard icon={UserCheck} tone="green" value={count("Present")} label="Present" />
        <StatCard icon={UserX} tone="red" value={count("Absent")} label="Absent" />
        <StatCard icon={Clock} tone="amber" value={count("Late")} label="Late" />
        <StatCard icon={CalendarCheck} tone="sky" value={count("Leave")} label="On leave" />
        <StatCard icon={CalendarCheck} tone="gray" value={notMarked} label="Not marked" />
      </div>

      <Alert>{error}</Alert>
      <Card title={`Attendance on ${fmtDate(day)}`} flush>
        {loading ? (
          <Loader />
        ) : rows.length === 0 ? (
          <Empty>No students in this class.</Empty>
        ) : (
          <>
            {notMarked === rows.length && (
              <div style={{ padding: "0 18px 12px" }}>
                <Alert type="warn">Attendance has not been marked for this day.</Alert>
              </div>
            )}
            <DataTable
              rowKey="student_id"
              rows={rows}
              columns={[
                { key: "roll_no", label: "Roll", className: "muted" },
                { key: "full_name", label: "Student", render: (r) => <strong>{r.full_name}</strong> },
                { key: "status", label: "Status", render: (r) => (r.status ? <Badge>{r.status}</Badge> : <span className="muted">Not marked</span>) },
                { key: "remarks", label: "Remarks", render: (r) => r.remarks || <span className="muted">—</span> },
                { key: "overall", label: "Overall attendance", render: (r) => <Progress value={r.overall} /> },
              ]}
            />
          </>
        )}
      </Card>
    </div>
  );
}
