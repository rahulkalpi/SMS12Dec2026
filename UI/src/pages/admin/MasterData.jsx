import CrudPage, { opt } from "../../components/CrudPage";
import { Badge } from "../../components/ui";
import { fmtDate, fmtDateTime, money } from "../../utils/format";

export function AcademicYears() {
  return (
    <CrudPage
      title="Academic Years"
      subtitle="Session years. Mark one as current; fees and exams belong to a year."
      endpoint="/api/admin/academic-years"
      entity="Academic Year"
      affectsLookups
      columns={[
        { key: "name", label: "Year", render: (r) => <strong>{r.name}</strong> },
        { key: "start_date", label: "Starts", render: (r) => fmtDate(r.start_date) },
        { key: "end_date", label: "Ends", render: (r) => fmtDate(r.end_date) },
        { key: "is_current", label: "Status", render: (r) => (r.is_current ? <Badge tone="green">Current</Badge> : <span className="muted">—</span>) },
      ]}
      fields={[
        { name: "name", label: "Name", required: true, placeholder: "2026-27", maxLength: 20 },
        { name: "is_current", label: "Current year", type: "checkbox" },
        { name: "start_date", label: "Start date", type: "date", required: true },
        { name: "end_date", label: "End date", type: "date", required: true },
      ]}
    />
  );
}

export function Classes() {
  return (
    <CrudPage
      title="Classes"
      subtitle="Classes and sections, with their class teacher."
      endpoint="/api/admin/classes"
      listEndpoint="/api/admin/classes-detailed"
      entity="Class"
      affectsLookups
      searchKeys={["label", "class_teacher_name"]}
      columns={[
        { key: "label", label: "Class", render: (r) => <strong>{r.label}</strong> },
        { key: "room", label: "Room" },
        { key: "class_teacher_name", label: "Class Teacher", render: (r) => r.class_teacher_name || <span className="muted">Not assigned</span> },
        { key: "student_count", label: "Students", className: "num" },
      ]}
      fields={[
        { name: "name", label: "Class name", required: true, placeholder: "Grade 6", maxLength: 50 },
        { name: "section", label: "Section", required: true, placeholder: "A", maxLength: 10 },
        { name: "room", label: "Room", placeholder: "R-101", maxLength: 20 },
        { name: "class_teacher_id", label: "Class teacher", type: "select", options: opt.teachers },
      ]}
      defaults={{ section: "A" }}
    />
  );
}

export function Subjects() {
  return (
    <CrudPage
      title="Subjects"
      subtitle="Subjects taught in the school."
      endpoint="/api/admin/subjects"
      entity="Subject"
      affectsLookups
      searchKeys={["name", "code"]}
      columns={[
        { key: "code", label: "Code", render: (r) => <Badge tone="indigo">{r.code}</Badge> },
        { key: "name", label: "Subject", render: (r) => <strong>{r.name}</strong> },
      ]}
      fields={[
        { name: "code", label: "Code", required: true, placeholder: "MATH", maxLength: 20 },
        { name: "name", label: "Name", required: true, placeholder: "Mathematics", maxLength: 100 },
      ]}
    />
  );
}

export function SubjectAllocation() {
  return (
    <CrudPage
      title="Subject Allocation"
      subtitle="Which subjects each class studies and who teaches them."
      endpoint="/api/admin/class-subjects"
      entity="Allocation"
      searchKeys={["subject_name", "teacher_name", "class_label"]}
      filters={[{ name: "class_id", label: "All classes", options: opt.classes }]}
      columns={[
        { key: "class_label", label: "Class", render: (r) => <strong>{r.class_label}</strong> },
        { key: "subject_name", label: "Subject", render: (r) => `${r.subject_name} (${r.subject_code})` },
        { key: "teacher_name", label: "Teacher", render: (r) => r.teacher_name || <Badge tone="amber">Not assigned</Badge> },
      ]}
      fields={[
        { name: "class_id", label: "Class", type: "select", required: true, options: opt.classes },
        { name: "subject_id", label: "Subject", type: "select", required: true, options: opt.subjects },
        { name: "teacher_id", label: "Teacher", type: "select", options: opt.teachers, span: 2 },
      ]}
    />
  );
}

export function FeeStructures() {
  return (
    <CrudPage
      title="Fee Structures"
      subtitle="Fees each class must pay. Students see these on their Fees page."
      endpoint="/api/admin/fee-structures"
      entity="Fee"
      searchKeys={["fee_type", "class_label"]}
      filters={[
        { name: "class_id", label: "All classes", options: opt.classes },
        { name: "academic_year_id", label: "All years", options: opt.years },
      ]}
      defaults={(l) => ({ academic_year_id: l.academic_years.find((y) => y.is_current)?.id ?? "" })}
      columns={[
        { key: "fee_type", label: "Fee", render: (r) => <strong>{r.fee_type}</strong> },
        { key: "class_label", label: "Class" },
        { key: "academic_year", label: "Year" },
        { key: "amount", label: "Amount", className: "num", render: (r) => money(r.amount) },
        { key: "due_date", label: "Due", render: (r) => fmtDate(r.due_date) },
      ]}
      fields={[
        { name: "fee_type", label: "Fee type", required: true, placeholder: "Term 1 Tuition", maxLength: 50 },
        { name: "amount", label: "Amount (₹)", type: "number", required: true, min: 1, step: "0.01" },
        { name: "class_id", label: "Class", type: "select", required: true, options: opt.classes },
        { name: "academic_year_id", label: "Academic year", type: "select", required: true, options: opt.years },
        { name: "due_date", label: "Due date", type: "date", required: true },
        { name: "description", label: "Description", maxLength: 300 },
      ]}
    />
  );
}

export function Announcements() {
  return (
    <CrudPage
      title="Announcements"
      subtitle="Notices shown on teacher and student dashboards."
      endpoint="/api/admin/announcements"
      entity="Announcement"
      searchKeys={["title", "body"]}
      modalSize="wide"
      defaults={{ audience: "all" }}
      columns={[
        {
          key: "title",
          label: "Title",
          render: (r) => (
            <div>
              <strong>{r.title}</strong>
              <div className="muted" style={{ fontSize: 12, maxWidth: 520 }}>{r.body}</div>
            </div>
          ),
        },
        { key: "audience", label: "Audience", render: (r) => <Badge>{{ all: "Everyone", teacher: "Teachers", student: "Students" }[r.audience]}</Badge> },
        { key: "created_at", label: "Posted", render: (r) => <span className="muted">{fmtDateTime(r.created_at)}</span> },
      ]}
      fields={[
        { name: "title", label: "Title", required: true, maxLength: 200 },
        {
          name: "audience", label: "Audience", type: "select", required: true, numeric: false,
          options: opt.list({ value: "all", label: "Everyone" }, { value: "teacher", label: "Teachers" }, { value: "student", label: "Students" }),
        },
        { name: "body", label: "Message", type: "textarea", required: true, span: 2, rows: 5, maxLength: 2000 },
      ]}
    />
  );
}
