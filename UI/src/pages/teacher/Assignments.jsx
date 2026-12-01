import CrudPage from "../../components/CrudPage";
import { Badge } from "../../components/ui";
import { fmtDate, todayISO } from "../../utils/format";
import { useTeaching } from "./useTeaching";

export default function TeacherAssignments() {
  const teaching = useTeaching();
  return (
    <CrudPage
      title="Assignments"
      subtitle="Homework and projects. Students see these on their Academics page."
      endpoint="/api/teacher/assignments"
      entity="Assignment"
      modalSize="wide"
      searchKeys={["title", "class_label", "subject_name"]}
      columns={[
        { key: "title", label: "Assignment", render: (r) => <div><strong>{r.title}</strong><div className="muted" style={{ fontSize: 12, maxWidth: 420 }}>{r.description}</div></div> },
        { key: "class_label", label: "Class" },
        { key: "subject_name", label: "Subject", render: (r) => <Badge tone="indigo">{r.subject_name}</Badge> },
        {
          key: "due_date",
          label: "Due",
          render: (r) => (
            <span>
              {fmtDate(r.due_date)} {r.due_date < todayISO() ? <Badge tone="gray">Closed</Badge> : <Badge tone="green">Open</Badge>}
            </span>
          ),
        },
      ]}
      fields={[
        { name: "class_id", label: "Class", type: "select", required: true, options: teaching.classOptions },
        { name: "subject_id", label: "Subject", type: "select", required: true, options: teaching.subjectOptions },
        { name: "title", label: "Title", required: true, span: 2, maxLength: 200 },
        { name: "description", label: "Instructions", type: "textarea", span: 2, maxLength: 1000, rows: 4 },
        { name: "due_date", label: "Due date", type: "date", required: true },
      ]}
    />
  );
}
