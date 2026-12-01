import { Download, ExternalLink, FileText, Link2, Trash2, Upload } from "lucide-react";
import { useState } from "react";
import api, { errorMessage } from "../../api/axios";
import { FormFields } from "../../components/CrudPage";
import { Alert, Badge, Card, DataTable, Loader, Modal, PageHeader } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { useApi } from "../../hooks/useApi";
import { downloadMaterial } from "../../utils/download";
import { fmtDate } from "../../utils/format";
import { useTeaching } from "./useTeaching";

export default function TeacherMaterials() {
  const notify = useToast();
  const { data, loading, error, reload } = useApi("/api/teacher/materials", { initial: [] });
  const [uploading, setUploading] = useState(false);

  const remove = async (m) => {
    if (!window.confirm(`Delete "${m.title}"?`)) return;
    try {
      await api.delete(`/api/teacher/materials/${m.id}`);
      notify("Material deleted");
      reload();
    } catch (err) {
      notify(errorMessage(err), "error");
    }
  };

  const download = async (m) => {
    try {
      await downloadMaterial(m);
    } catch (err) {
      notify(errorMessage(err, "Download failed"), "error");
    }
  };

  return (
    <div>
      <PageHeader title="Study Material" subtitle="Notes, worksheets and links shared with your classes.">
        <button className="btn btn-primary" onClick={() => setUploading(true)}>
          <Upload size={15} /> Upload Material
        </button>
      </PageHeader>
      <Alert>{error}</Alert>
      <Card flush>
        {loading ? (
          <Loader />
        ) : (
          <DataTable
            rows={data}
            empty="You have not shared any material yet."
            columns={[
              {
                key: "title",
                label: "Material",
                render: (m) => (
                  <div className="cell-main">
                    <div className="doc-icon">{m.has_file ? <FileText size={14} /> : <Link2 size={14} />}</div>
                    <div>
                      <strong>{m.title}</strong>
                      <small>{m.file_name || m.link_url}</small>
                    </div>
                  </div>
                ),
              },
              { key: "class_label", label: "Class" },
              { key: "subject_name", label: "Subject", render: (m) => <Badge tone="indigo">{m.subject_name}</Badge> },
              { key: "created_at", label: "Shared", render: (m) => <span className="muted">{fmtDate(m.created_at)}</span> },
              {
                key: "x",
                label: "",
                className: "actions",
                render: (m) => (
                  <>
                    {m.has_file && <button className="btn btn-ghost" title="Download" onClick={() => download(m)}><Download size={15} /></button>}
                    {m.link_url && <a className="btn btn-ghost" title="Open link" href={m.link_url} target="_blank" rel="noreferrer"><ExternalLink size={15} /></a>}
                    <button className="btn btn-ghost" title="Delete" onClick={() => remove(m)}><Trash2 size={15} /></button>
                  </>
                ),
              },
            ]}
          />
        )}
      </Card>
      {uploading && <UploadModal onClose={() => setUploading(false)} onDone={() => { setUploading(false); reload(); }} />}
    </div>
  );
}

function UploadModal({ onClose, onDone }) {
  const notify = useToast();
  const teaching = useTeaching();
  const [form, setForm] = useState({ class_id: "", subject_id: "", title: "", description: "", link_url: "" });
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const fields = [
    { name: "class_id", label: "Class", type: "select", required: true, options: teaching.classOptions },
    { name: "subject_id", label: "Subject", type: "select", required: true, options: teaching.subjectOptions },
    { name: "title", label: "Title", required: true, span: 2, maxLength: 200 },
    { name: "description", label: "Description", type: "textarea", span: 2, maxLength: 500, rows: 2 },
    { name: "link_url", label: "Link (optional)", type: "url", span: 2, placeholder: "https://...", maxLength: 500 },
  ];

  const submit = async (e) => {
    e.preventDefault();
    if (!file && !form.link_url) {
      setError("Attach a file or add a link");
      return;
    }
    setSaving(true);
    setError("");
    const body = new FormData();
    Object.entries(form).forEach(([k, v]) => v && body.append(k, v));
    if (file) body.append("file", file);
    try {
      await api.post("/api/teacher/materials", body);
      notify("Material shared");
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Upload study material"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" form="mat-form" disabled={saving}>{saving ? "Uploading..." : "Share"}</button>
        </>
      }
    >
      <form id="mat-form" onSubmit={submit} className="stack" style={{ gap: 14 }}>
        <Alert>{error}</Alert>
        <FormFields fields={fields} form={form} setForm={(fn) => setForm((f) => { const next = typeof fn === "function" ? fn(f) : fn; return next.class_id !== f.class_id ? { ...next, subject_id: "" } : next; })} lookups={{}} />
        <label className="field">
          <span>File (optional)</span>
          <input type="file" onChange={(e) => setFile(e.target.files[0] || null)} accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.zip,.mp4" />
          <small>PDF, Office documents, images, ZIP or MP4 — up to 20 MB.</small>
        </label>
      </form>
    </Modal>
  );
}
