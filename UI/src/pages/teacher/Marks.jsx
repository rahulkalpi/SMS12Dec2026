import { Lock, Save } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api, { errorMessage } from "../../api/axios";
import { Alert, Badge, Card, Empty, Field, Loader, PageHeader } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { useApi } from "../../hooks/useApi";
import { fmtDate } from "../../utils/format";

export default function Marks() {
  const notify = useToast();
  const [params, setParams] = useSearchParams();
  const exams = useApi("/api/teacher/exams", { initial: [] });
  const classes = useApi("/api/teacher/classes", { initial: [] });
  const examId = params.get("exam_id") || "";
  const subjectId = params.get("subject_id") || "";
  const sheet = useApi(examId && subjectId ? `/api/teacher/marks?exam_id=${examId}&subject_id=${subjectId}` : null);
  const [rows, setRows] = useState([]);
  const [saving, setSaving] = useState(false);

  const exam = exams.data.find((e) => String(e.id) === examId);
  const subjects = useMemo(() => {
    const cls = classes.data.find((c) => c.id === exam?.class_id);
    return cls ? cls.subjects : [];
  }, [classes.data, exam]);

  useEffect(() => {
    setRows(sheet.data?.rows?.map((r) => ({ ...r, marks_obtained: r.marks_obtained ?? "" })) || []);
  }, [sheet.data]);

  const choose = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === "exam_id") next.delete("subject_id");
    setParams(next, { replace: true });
  };

  // Auto-select the subject when the teacher has only one in that class
  useEffect(() => {
    if (examId && !subjectId && subjects.length === 1) choose("subject_id", String(subjects[0].id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId, subjectId, subjects]);

  const update = (id, patch) => setRows((rs) => rs.map((r) => (r.student_id === id ? { ...r, ...patch } : r)));
  const locked = sheet.data?.exam?.is_published;
  const max = sheet.data?.exam?.max_marks;

  const save = async () => {
    const bad = rows.find((r) => r.marks_obtained !== "" && (Number(r.marks_obtained) < 0 || Number(r.marks_obtained) > max));
    if (bad) {
      notify(`Marks for ${bad.full_name} must be between 0 and ${max}`, "error");
      return;
    }
    setSaving(true);
    try {
      const res = await api.post("/api/teacher/marks", {
        exam_id: Number(examId),
        subject_id: Number(subjectId),
        records: rows.map((r) => ({
          student_id: r.student_id,
          is_absent: r.is_absent,
          marks_obtained: r.is_absent || r.marks_obtained === "" ? null : Number(r.marks_obtained),
          remarks: r.remarks || null,
        })),
      });
      notify(`Saved marks for ${res.data.saved} student(s)`);
      sheet.reload();
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const entered = rows.filter((r) => r.is_absent || r.marks_obtained !== "").length;

  return (
    <div>
      <PageHeader title="Marks Entry" subtitle="Pick an exam and subject, type marks, then save. Leave blank if not yet evaluated." />

      <Card className="mb-18">
        <div className="form-grid" style={{ paddingTop: 14 }}>
          <Field label="Exam">
            <select value={examId} onChange={(e) => choose("exam_id", e.target.value)}>
              <option value="">— Select exam —</option>
              {exams.data.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} · {e.class_label} {e.is_published ? "(published)" : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Subject">
            <select value={subjectId} onChange={(e) => choose("subject_id", e.target.value)} disabled={!examId}>
              <option value="">— Select subject —</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>
        </div>
      </Card>

      <Alert>{exams.error || sheet.error}</Alert>

      {!examId || !subjectId ? (
        <Card><Empty>Select an exam and subject to enter marks.</Empty></Card>
      ) : sheet.loading ? (
        <Loader />
      ) : sheet.data ? (
        <Card
          title={`${exam?.name} — ${sheet.data.exam.class_label}`}
          badge={<Badge tone="gray">Max {max} · Pass {sheet.data.exam.pass_marks}</Badge>}
          action={
            locked ? (
              <span className="pill tone-gray"><Lock size={12} /> Results published — read only</span>
            ) : (
              <div className="page-actions">
                <span className="muted" style={{ fontSize: 12.5 }}>{entered} / {rows.length} entered</span>
                <button className="btn btn-primary btn-sm" onClick={save} disabled={saving}>
                  <Save size={14} /> {saving ? "Saving..." : "Save marks"}
                </button>
              </div>
            )
          }
          flush
        >
          <div className="muted" style={{ padding: "0 18px 10px", fontSize: 12.5 }}>
            Exam dates: {fmtDate(sheet.data.exam.start_date)} – {fmtDate(sheet.data.exam.end_date)}
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Roll</th>
                  <th>Student</th>
                  <th className="num">Marks / {max}</th>
                  <th>Absent</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const low = r.marks_obtained !== "" && !r.is_absent && Number(r.marks_obtained) < sheet.data.exam.pass_marks;
                  return (
                    <tr key={r.student_id}>
                      <td className="muted">{r.roll_no}</td>
                      <td><strong>{r.full_name}</strong></td>
                      <td className="num">
                        <input
                          className="input marks-input"
                          type="number"
                          min="0"
                          max={max}
                          step="0.5"
                          disabled={locked || r.is_absent}
                          value={r.is_absent ? "" : r.marks_obtained}
                          onChange={(e) => update(r.student_id, { marks_obtained: e.target.value })}
                          style={low ? { borderColor: "var(--red)", color: "var(--red)" } : undefined}
                        />
                      </td>
                      <td>
                        <label className="check-row">
                          <input type="checkbox" disabled={locked} checked={r.is_absent} onChange={(e) => update(r.student_id, { is_absent: e.target.checked })} />
                        </label>
                      </td>
                      <td style={{ width: "34%" }}>
                        <input className="input" disabled={locked} maxLength={200} placeholder="Optional" value={r.remarks || ""} onChange={(e) => update(r.student_id, { remarks: e.target.value })} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
