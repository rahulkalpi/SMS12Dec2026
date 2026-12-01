import { Download, ExternalLink, FileText, Library, Link2 } from "lucide-react";
import { useMemo, useState } from "react";
import { errorMessage } from "../../api/axios";
import { toneFor } from "../../components/TimetableGrid";
import { Alert, Badge, Card, Empty, Loader, PageHeader, SearchBox } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { useApi } from "../../hooks/useApi";
import { downloadMaterial } from "../../utils/download";
import { fmtDate } from "../../utils/format";

export default function StudentMaterials() {
  const notify = useToast();
  const { data, loading, error } = useApi("/api/student/materials", { initial: [] });
  const [subject, setSubject] = useState("");
  const [search, setSearch] = useState("");

  const subjects = useMemo(() => [...new Set(data.map((m) => m.subject_name))].sort(), [data]);
  const visible = data.filter(
    (m) => (!subject || m.subject_name === subject) && (!search || `${m.title} ${m.description}`.toLowerCase().includes(search.toLowerCase())),
  );

  const download = async (m) => {
    try {
      await downloadMaterial(m);
    } catch (err) {
      notify(errorMessage(err, "Download failed"), "error");
    }
  };

  return (
    <div>
      <PageHeader title="Study Material" subtitle="Notes, worksheets and links shared by your teachers." />
      <Alert>{error}</Alert>
      <Card flush>
        <div className="toolbar" style={{ paddingTop: 16 }}>
          <SearchBox value={search} onChange={setSearch} placeholder="Search material..." />
          <select value={subject} onChange={(e) => setSubject(e.target.value)}>
            <option value="">All subjects</option>
            {subjects.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        {loading ? (
          <Loader />
        ) : visible.length === 0 ? (
          <Empty icon={Library}>No study material yet.</Empty>
        ) : (
          <div className="grid grid-3" style={{ padding: "0 18px 18px" }}>
            {visible.map((m) => (
              <div key={m.id} className="card class-card">
                <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <div className={`stat-icon tone-${toneFor(m.subject_name)}`} style={{ margin: 0 }}>
                    {m.has_file ? <FileText size={16} /> : <Link2 size={16} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ color: "var(--text-h)" }}>{m.title}</strong>
                    <div className="muted" style={{ fontSize: 12 }}>{m.uploaded_by} · {fmtDate(m.created_at)}</div>
                  </div>
                </div>
                {m.description && <div style={{ fontSize: 13 }}>{m.description}</div>}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "auto" }}>
                  <Badge tone={toneFor(m.subject_name)}>{m.subject_name}</Badge>
                  <div style={{ display: "flex", gap: 6 }}>
                    {m.has_file && <button className="btn btn-sm" onClick={() => download(m)}><Download size={13} /> Download</button>}
                    {m.link_url && <a className="btn btn-sm" href={m.link_url} target="_blank" rel="noreferrer"><ExternalLink size={13} /> Open</a>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
