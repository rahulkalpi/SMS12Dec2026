import { Award, BarChart3, TrendingUp, Trophy } from "lucide-react";
import { Alert, Badge, Card, DataTable, Empty, Loader, PageHeader, Progress, StatCard } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { fmtDate, pct } from "../../utils/format";

export default function Results() {
  const { data, loading, error } = useApi("/api/student/results");
  if (loading) return <Loader />;
  if (error) return <Alert>{error}</Alert>;

  const rows = data.rows.map((r) => ({ ...r, id: r.exam.id }));
  const passed = rows.filter((r) => r.result === "Pass").length;

  // Subject averages across all published exams (percent of max)
  const subjectAvg = {};
  for (const r of rows) {
    for (const s of r.subjects) {
      if (s.marks_obtained == null) continue;
      (subjectAvg[s.subject_name] ??= []).push((s.marks_obtained / s.max_marks) * 100);
    }
  }
  const subjects = Object.entries(subjectAvg)
    .map(([name, list]) => ({ name, avg: list.reduce((a, b) => a + b, 0) / list.length }))
    .sort((a, b) => b.avg - a.avg);

  return (
    <div>
      <PageHeader title="Result" subtitle="Your performance across all published exams this year." />

      {rows.length === 0 ? (
        <Card><Empty icon={Trophy}>No results have been published yet.</Empty></Card>
      ) : (
        <>
          <div className="grid grid-stats">
            <StatCard icon={BarChart3} tone="blue" value={pct(data.average_percentage)} label="Average Percentage" />
            <StatCard icon={TrendingUp} tone="green" value={pct(data.best_percentage)} label="Best Percentage" />
            <StatCard icon={Award} tone="purple" value={`${passed} / ${rows.length}`} label="Exams Passed" />
          </div>

          <div className="grid grid-2">
            <Card title="Exam-wise Result" flush>
              <DataTable
                rows={rows}
                columns={[
                  { key: "exam", label: "Exam", render: (r) => <div><strong>{r.exam.name}</strong><div className="muted" style={{ fontSize: 12 }}>{fmtDate(r.exam.start_date)}</div></div> },
                  { key: "total", label: "Marks", className: "num", render: (r) => <span>{r.total_obtained ?? "—"} <span className="muted">/ {r.total_max}</span></span> },
                  { key: "percentage", label: "Percentage", render: (r) => <Progress value={r.percentage} /> },
                  { key: "grade", label: "Grade", render: (r) => <strong>{r.grade}</strong> },
                  { key: "rank", label: "Rank", className: "num", render: (r) => (r.rank ? `#${r.rank}` : "—") },
                  { key: "result", label: "Result", render: (r) => <Badge>{r.result}</Badge> },
                ]}
              />
            </Card>

            <Card title="Subject Strength">
              <ul className="kv-list">
                {subjects.map((s) => (
                  <li key={s.name} style={{ display: "block" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span>{s.name}</span>
                    </div>
                    <Progress value={s.avg} />
                  </li>
                ))}
              </ul>
              <small className="muted">Average score per subject across published exams.</small>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
