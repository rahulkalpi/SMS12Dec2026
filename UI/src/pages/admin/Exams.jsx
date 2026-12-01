import { BarChart3, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import api, { errorMessage } from "../../api/axios";
import CrudPage, { opt } from "../../components/CrudPage";
import { Alert, Badge, Loader, Modal } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { useApi } from "../../hooks/useApi";
import { fmtDate, pct } from "../../utils/format";

export default function Exams() {
  const notify = useToast();
  const [resultsFor, setResultsFor] = useState(null);

  const togglePublish = async (row, reload) => {
    const next = !row.is_published;
    if (next && !window.confirm(`Publish results of "${row.name}" for ${row.class_label}? Students will be able to see their marks.`)) return;
    try {
      await api.post(`/api/admin/exams/${row.id}/publish?published=${next}`);
      notify(next ? "Results published" : "Results unpublished");
      reload();
    } catch (err) {
      notify(errorMessage(err), "error");
    }
  };

  return (
    <>
      <CrudPage
        title="Exams & Results"
        subtitle="Schedule exams, review marks entered by teachers, then publish results to students."
        endpoint="/api/admin/exams"
        entity="Exam"
        searchKeys={["name", "class_label"]}
        filters={[{ name: "class_id", label: "All classes", options: opt.classes }]}
        defaults={(l) => ({ academic_year_id: l.academic_years.find((y) => y.is_current)?.id ?? "", max_marks: 100, pass_marks: 33 })}
        columns={[
          { key: "name", label: "Exam", render: (r) => <div><strong>{r.name}</strong><div className="muted" style={{ fontSize: 12 }}>{r.academic_year}</div></div> },
          { key: "class_label", label: "Class" },
          { key: "dates", label: "Dates", render: (r) => `${fmtDate(r.start_date)} – ${fmtDate(r.end_date)}` },
          { key: "max_marks", label: "Max / Pass", render: (r) => `${r.max_marks} / ${r.pass_marks}` },
          { key: "is_published", label: "Results", render: (r) => <Badge>{r.is_published ? "Published" : "Draft"}</Badge> },
        ]}
        fields={[
          { name: "name", label: "Exam name", required: true, placeholder: "Mid Term", maxLength: 100 },
          { name: "class_id", label: "Class", type: "select", required: true, options: opt.classes },
          { name: "academic_year_id", label: "Academic year", type: "select", required: true, options: opt.years },
          { name: "is_published", label: "Results published", type: "checkbox" },
          { name: "start_date", label: "Start date", type: "date", required: true },
          { name: "end_date", label: "End date", type: "date", required: true },
          { name: "max_marks", label: "Max marks (per subject)", type: "number", required: true, min: 1 },
          { name: "pass_marks", label: "Pass marks (per subject)", type: "number", required: true, min: 0 },
        ]}
        rowActions={(row, reload) => (
          <>
            <button className="btn btn-sm" onClick={() => setResultsFor(row)}>
              <BarChart3 size={14} /> Results
            </button>{" "}
            <button className="btn btn-sm" onClick={() => togglePublish(row, reload)}>
              {row.is_published ? <EyeOff size={14} /> : <Eye size={14} />} {row.is_published ? "Unpublish" : "Publish"}
            </button>
          </>
        )}
      />
      {resultsFor && <ResultsModal exam={resultsFor} onClose={() => setResultsFor(null)} />}
    </>
  );
}

function ResultsModal({ exam, onClose }) {
  const { data, loading, error } = useApi(`/api/admin/exams/${exam.id}/results`);
  const subjects = data?.rows?.[0]?.subjects || [];
  return (
    <Modal title={`${exam.name} — ${exam.class_label}`} onClose={onClose} size="xwide">
      {loading ? (
        <Loader />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : (
        <div className="stack" style={{ gap: 12 }}>
          {!exam.is_published && <Alert type="info">Draft: students cannot see these results until you publish them.</Alert>}
          <div className="table-wrap card">
            <table className="table">
              <thead>
                <tr>
                  <th>Roll</th>
                  <th>Student</th>
                  {subjects.map((s) => (
                    <th key={s.subject_id} className="num" title={s.subject_name}>{s.subject_code}</th>
                  ))}
                  <th className="num">Total</th>
                  <th className="num">%</th>
                  <th>Grade</th>
                  <th>Result</th>
                  <th className="num">Rank</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.student_id}>
                    <td className="muted">{r.roll_no}</td>
                    <td><strong>{r.full_name}</strong></td>
                    {r.subjects.map((s) => (
                      <td key={s.subject_id} className="num" style={{ color: s.passed === false ? "var(--red)" : undefined }}>
                        {s.is_absent ? "AB" : (s.marks_obtained ?? <span className="muted">—</span>)}
                      </td>
                    ))}
                    <td className="num">{r.total_obtained ?? "—"} <span className="muted">/ {r.total_max}</span></td>
                    <td className="num">{pct(r.percentage)}</td>
                    <td>{r.grade}</td>
                    <td><Badge>{r.result}</Badge></td>
                    <td className="num">{r.rank ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <small className="muted">Marks in red are below the pass mark ({exam.pass_marks}). “—” means not entered yet.</small>
        </div>
      )}
    </Modal>
  );
}
