import CrudPage, { opt } from "../../components/CrudPage";
import { Alert, Badge } from "../../components/ui";

export default function Users() {
  return (
    <CrudPage
      title="User Accounts"
      subtitle="All logins. Use this page for admin accounts, resets and deactivation."
      endpoint="/api/users"
      entity="User"
      canDelete={false}
      searchKeys={["username", "full_name", "role"]}
      defaults={{ role: "admin", is_active: true }}
      headerExtra={
        <Alert type="info">Create students and teachers from their own pages so their profile is linked.</Alert>
      }
      columns={[
        { key: "username", label: "Username", render: (r) => <strong>{r.username}</strong> },
        { key: "full_name", label: "Full name" },
        { key: "role", label: "Role", render: (r) => <Badge>{r.role}</Badge> },
        { key: "is_active", label: "Status", render: (r) => <Badge>{r.is_active ? "Active" : "Inactive"}</Badge> },
      ]}
      fields={[
        { name: "username", label: "Username", required: true, disabledOnEdit: true, maxLength: 100 },
        { name: "full_name", label: "Full name", required: true, maxLength: 200 },
        { name: "password", label: "Password", type: "password", required: true, optionalOnEdit: true, editHint: "Leave blank to keep the current password" },
        {
          name: "role", label: "Role", type: "select", required: true, numeric: false,
          options: opt.list({ value: "admin", label: "Admin" }, { value: "teacher", label: "Teacher" }, { value: "student", label: "Student" }),
        },
        { name: "is_active", label: "Active (can sign in)", type: "checkbox", span: 2 },
      ]}
    />
  );
}
