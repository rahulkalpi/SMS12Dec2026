import { CheckCheck, Save } from "lucide-react";
import { useEffect, useState } from "react";
import api, { errorMessage } from "../../api/axios";
import { Alert, Card, Empty, Loader, PageHeader } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { useApi } from "../../hooks/useApi";
import { fmtDate, todayISO } from "../../utils/format";

const STATUSES = [
  ["Present", "P"],
  ["Absent", "A"],
  ["Late", "L"],
  ["Leave", "LV"],
];

export default function TeacherAttendance() {
  const notify = useToast();
  const classes = useApi("/api/teacher/classes", { initial: [] });
  const [classId, setClassId] = useState("");
  const [day, setDay] = useState(todayISO());
  const sheet = useApi(classId ? `/api/teacher/attendance?class_id=${classId}&day=${day}` : null);
  const [rows, setRows] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!classId && classes.data.length) {
      const homeroom = classes.data.find((c) => c.is_class_teacher) || classes.data[0];
      setClassId(String(homeroom.id));
    }
  }, [classes.data, classId]);

  useEffect(() => {
    setRows(sheet.data?.rows?.map((r) => ({ ...r })) || []);
  }, [sheet.data]);

  const setStatus = (id, status) => setRows((rs) => rs.map((r) => (r.student_id === id ? { ...r, status } : r)));
  const setRemarks = (id, remarks) => setRows((rs) => rs.map((r) => (r.student_id === id ? { ...r, remarks } : r)));
  const markAll = () => setRows((rs) => rs.map((r) => ({ ...r, status: "Present" })));

  const unmarked = rows.filter((r) => !r.status).length;

  const save = async () => {
    if (unmarked) {
      notify(`Choose a status for all students (${unmarked} left)`, "error");
      return;
    }
    setSaving(true);
    try {
      await api.post("/api/teacher/attendance", {
        class_id: Number(classId),
        date: day,
        records: rows.map((r) => ({ student_id: r.student_id, status: r.status, remarks: r.remarks || null })),
      });
      notify(`Attendance saved for ${fmtDate(day)}`);
      sheet.reload();
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const counts = Object.fromEntries(STATUSES.map(([s]) => [s, rows.filter((r) => r.status === s).length]));

  return (
    <div>
      <PageHeader title="Mark Attendance" subtitle="Choose a class and date, set each student's status, then save.">
        <select className="input" style={{ width: 250 }} value={classId} onChange={(e) => setClassId(e.target.value)}>
          {classes.data.map((c) => (
            <option key={c.id} value={c.id}>{c.label}{c.is_class_teacher ? " (class teacher)" : ""}</option>
          ))}
        </select>
        <input className="input" type="date" style={{ width: 170 }} value={day} max={todayISO()} onChange={(e) => setDay(e.target.value)} />
      </PageHeader>

      <Alert>{classes.error || sheet.error}</Alert>
      {!classes.loading && classes.data.length === 0 && <Card><Empty>You are not assigned to any class.</Empty></Card>}

      {classId && (
        <Card
          title={`${fmtDate(day)}`}
          badge={sheet.data?.already_marked ? <span className="pill tone-green">Already marked — editing</span> : <span className="pill tone-amber">Not marked yet</span>}
          action={
            <div className="page-actions">
              <span className="muted" style={{ fontSize: 12.5 }}>
                P {counts.Present} · A {counts.Absent} · L {counts.Late} · LV {counts.Leave}
              </span>
              <button className="btn btn-sm" onClick={markAll}><CheckCheck size={14} /> All present</button>
              <button className="btn btn-primary btn-sm" onClick={save} disabled={saving || !rows.length}>
                <Save size={14} /> {saving ? "Saving..." : "Save attendance"}
              </button>
            </div>
          }
          flush
        >
          {sheet.loading ? (
            <Loader />
          ) : rows.length === 0 ? (
            <Empty>No students in this class.</Empty>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Roll</th>
                    <th>Student</th>
                    <th>Status</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.student_id}>
                      <td className="muted">{r.roll_no}</td>
                      <td><strong>{r.full_name}</strong></td>
                      <td>
                        <div className="status-picker">
                          {STATUSES.map(([s, short]) => (
                            <button key={s} type="button" title={s} className={`${r.status === s ? "on" : ""} ${s}`} onClick={() => setStatus(r.student_id, s)}>
                              {short}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td style={{ width: "34%" }}>
                        <input className="input" placeholder="Optional" maxLength={200} value={r.remarks || ""} onChange={(e) => setRemarks(r.student_id, e.target.value)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
