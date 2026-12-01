import CrudPage, { opt } from "../../components/CrudPage";
import { Badge } from "../../components/ui";
import { fmtDate, initials } from "../../utils/format";

export default function Teachers() {
  return (
    <CrudPage
      title="Teachers"
      subtitle="Teaching staff and their login accounts. Assign subjects under Subject Allocation."
      endpoint="/api/admin/teachers"
      entity="Teacher"
      modalSize="wide"
      affectsLookups
      searchKeys={["full_name", "employee_no", "email", "phone"]}
      defaults={{ is_active: true }}
      columns={[
        {
          key: "full_name",
          label: "Teacher",
          render: (r) => (
            <div className="cell-main">
              <div className="avatar" style={{ width: 30, height: 30, fontSize: 11, background: "var(--sky)" }}>{initials(r.full_name)}</div>
              <div>
                <strong>{r.full_name}</strong>
                <small>{r.employee_no}</small>
              </div>
            </div>
          ),
        },
        { key: "qualification", label: "Qualification" },
        { key: "phone", label: "Contact", render: (r) => <div>{r.phone || "—"}<div className="muted" style={{ fontSize: 12 }}>{r.email}</div></div> },
        { key: "joining_date", label: "Joined", render: (r) => fmtDate(r.joining_date) },
        { key: "is_active", label: "Status", render: (r) => <Badge>{r.is_active ? "Active" : "Inactive"}</Badge> },
      ]}
      fields={[
        { type: "section", label: "Teacher" },
        { name: "full_name", label: "Full name", required: true, maxLength: 200 },
        { name: "employee_no", label: "Employee no.", required: true, maxLength: 30, placeholder: "T005" },
        { name: "qualification", label: "Qualification", maxLength: 150 },
        { name: "gender", label: "Gender", type: "select", numeric: false, options: opt.list({ value: "M", label: "Male" }, { value: "F", label: "Female" }, { value: "O", label: "Other" }) },
        { name: "joining_date", label: "Joining date", type: "date" },
        { name: "phone", label: "Phone", maxLength: 20 },
        { name: "email", label: "Email", type: "email", maxLength: 150, span: 2 },
        { name: "address", label: "Address", maxLength: 300, span: 2 },
        { type: "section", label: "Login" },
        { name: "username", label: "Username", maxLength: 100, hint: "Leave blank to use the employee number" },
        { name: "password", label: "Password", type: "password", required: true, optionalOnEdit: true, editHint: "Leave blank to keep the current password" },
        { name: "is_active", label: "Account active (can sign in)", type: "checkbox", span: 2 },
      ]}
    />
  );
}
