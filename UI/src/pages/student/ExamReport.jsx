import { Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, Badge, Card, Empty, Loader, PageHeader, StatCard } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useApi } from "../../hooks/useApi";
import { fmtDate, pct } from "../../utils/format";
import { Award, BarChart3, Hash, Trophy } from "lucide-react";

export default function ExamReport() {
  const { user } = useAuth();
  const exams = useApi("/api/student/exams", { initial: [] });
  const published = exams.data.filter((e) => e.is_published);
  const [examId, setExamId] = useState("");
  const report = useApi(examId ? `/api/student/exams/${examId}/report` : null);

  useEffect(() => {
    if (!examId && published.length) setExamId(String(published[0].id));
  }, [published, examId]);

  const r = report.data;

  return (
    <div>
      <PageHeader title="Exam Report" subtitle="Subject-wise marks for each published exam.">
        <select className="input" style={{ width: 220 }} value={examId} onChange={(e) => setExamId(e.target.value)}>
          {published.length === 0 && <option value="">No published results</option>}
          {published.map((e) => (
            <option key={e.id} value={e.id}>{e.name}</option>
          ))}
        </select>
        {r && <button className="btn" onClick={() => window.print()}><Printer size={15} /> Print</button>}
      </PageHeader>

      <Alert>{exams.error || report.error}</Alert>

      {exams.loading || report.loading ? (
        <Loader />
      ) : !r ? (
        <Card>
          <Empty icon={Trophy}>
            No results have been published yet.
            {exams.data.length > 0 && (
              <div style={{ marginTop: 6 }}>
                Upcoming: {exams.data.filter((e) => !e.is_published).map((e) => `${e.name} (${fmtDate(e.start_date)})`).join(", ")}
              </div>
            )}
          </Empty>
        </Card>
      ) : (
        <>
          <div className="grid grid-stats">
            <StatCard icon={BarChart3} tone="blue" value={pct(r.percentage)} label="Percentage" />
            <StatCard icon={Award} tone="purple" value={r.grade} label="Overall Grade" />
            <StatCard icon={Trophy} tone={r.result === "Pass" ? "green" : r.result === "Fail" ? "red" : "gray"} value={r.result} label="Result" />
            <StatCard icon={Hash} tone="amber" value={r.rank ? `#${r.rank}` : "—"} label={`Rank in class of ${r.class_size}`} />
          </div>

          <Card title={`${r.exam.name} — ${user.full_name}`} badge={<Badge tone="gray">{r.exam.class_label}</Badge>} flush>
            <div className="muted" style={{ padding: "0 18px 10px", fontSize: 12.5 }}>
              {fmtDate(r.exam.start_date)} – {fmtDate(r.exam.end_date)} · Max {r.exam.max_marks} per subject · Pass {r.exam.pass_marks}
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th className="num">Max</th>
                    <th className="num">Obtained</th>
                    <th>Grade</th>
                    <th>Status</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {r.subjects.map((s) => (
                    <tr key={s.subject_id}>
                      <td><strong>{s.subject_name}</strong> <span className="muted">({s.subject_code})</span></td>
                      <td className="num muted">{s.max_marks}</td>
                      <td className="num"><strong>{s.is_absent ? "AB" : (s.marks_obtained ?? "—")}</strong></td>
                      <td>{s.grade}</td>
                      <td>{s.passed == null ? <Badge>Pending</Badge> : <Badge>{s.passed ? "Pass" : "Fail"}</Badge>}</td>
                      <td className="muted">{s.remarks || "—"}</td>
                    </tr>
                  ))}
                  <tr>
                    <td><strong>Total</strong></td>
                    <td className="num muted">{r.total_max}</td>
                    <td className="num"><strong>{r.total_obtained ?? "—"}</strong></td>
                    <td><strong>{r.grade}</strong></td>
                    <td><Badge>{r.result}</Badge></td>
                    <td />
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
          <p className="muted" style={{ fontSize: 12 }}>
            Grades: A+ ≥ 90% · A ≥ 80% · B+ ≥ 70% · B ≥ 60% · C ≥ 50% · D ≥ 40% · E below 40%. AB = absent.
          </p>
        </>
      )}
    </div>
  );
}
