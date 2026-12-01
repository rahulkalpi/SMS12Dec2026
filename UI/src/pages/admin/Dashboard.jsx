import { ArrowRight, CalendarCheck, GraduationCap, IndianRupee, Plus, Receipt, School, Users, Wallet } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Alert, Badge, Card, DataTable, Empty, Loader, PageHeader, StatCard } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useApi } from "../../hooks/useApi";
import { compactMoney, fmtDate, money, pct, relative } from "../../utils/format";

const CLASS_COLORS = ["#2f6bed", "#4f46e5", "#7c3aed", "#16a34a", "#d97706", "#0284c7", "#94a3b8"];

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error } = useApi("/api/admin/dashboard");

  if (loading) return <Loader text="Loading dashboard..." />;
  if (error) return <Alert>{error}</Alert>;

  const { stats, today_attendance: ta } = data;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={`Welcome back, ${user.full_name.split(" ")[0]}! Here's your school overview${data.academic_year ? ` for ${data.academic_year}` : ""}.`}
      >
        <button className="btn" onClick={() => navigate("/admin/payments")}>
          <Receipt size={15} /> Fee Report
        </button>
        <button className="btn btn-primary" onClick={() => navigate("/admin/students")}>
          <Plus size={16} /> Add Student
        </button>
      </PageHeader>

      <div className="grid grid-stats">
        <StatCard icon={GraduationCap} tone="blue" value={stats.students} label="Students" />
        <StatCard icon={Users} tone="green" value={stats.teachers} label="Teachers" />
        <StatCard icon={School} tone="purple" value={stats.classes} label="Classes" />
        <StatCard
          icon={CalendarCheck}
          tone="indigo"
          value={pct(stats.attendance_today)}
          label="Attendance Today"
          delta={stats.attendance_marked ? `${stats.attendance_marked} marked` : "Not marked yet"}
          deltaTone={stats.attendance_marked ? "green" : "amber"}
        />
        <StatCard icon={Wallet} tone="amber" value={compactMoney(stats.collected_month)} label="Collected This Month" delta={`${compactMoney(stats.collected_total)} total`} />
        <StatCard icon={IndianRupee} tone="red" value={compactMoney(stats.outstanding)} label="Fees Outstanding" />
      </div>

      <div className="grid grid-2">
        <div className="stack">
          <Card
            title="Recent Fee Payments"
            badge={<Badge tone="blue">Live</Badge>}
            action={<Link className="link-btn" to="/admin/payments">View all <ArrowRight size={14} /></Link>}
            flush
          >
            <DataTable
              rows={data.recent_payments}
              empty="No payments yet."
              columns={[
                {
                  key: "student_name",
                  label: "Student",
                  render: (r) => (
                    <div className="cell-main">
                      <div className="doc-icon"><Receipt size={14} /></div>
                      <div>
                        <strong>{r.student_name}</strong>
                        <small>{r.class_label}</small>
                      </div>
                    </div>
                  ),
                },
                { key: "fee_type", label: "Fee" },
                { key: "method", label: "Method", render: (r) => <Badge tone="green">{r.method}</Badge> },
                { key: "amount", label: "Amount", className: "num", render: (r) => <strong>{money(r.amount)}</strong> },
                { key: "paid_at", label: "Time", render: (r) => <span className="muted">{relative(r.paid_at)}</span> },
              ]}
            />
          </Card>

          <Card title="Upcoming Exams" action={<Link className="link-btn" to="/admin/exams">Manage <ArrowRight size={14} /></Link>} flush>
            <DataTable
              rows={data.upcoming_exams}
              empty="No upcoming exams."
              columns={[
                { key: "name", label: "Exam", render: (r) => <strong>{r.name}</strong> },
                { key: "class_label", label: "Class" },
                { key: "start_date", label: "Dates", render: (r) => `${fmtDate(r.start_date)} – ${fmtDate(r.end_date)}` },
                { key: "is_published", label: "Results", render: (r) => <Badge>{r.is_published ? "Published" : "Draft"}</Badge> },
              ]}
            />
          </Card>
        </div>

        <div className="stack">
          <Card title="Today's Attendance">
            <ul className="kv-list">
              <li><span className="k"><span className="dot" style={{ background: "var(--green)" }} />Present</span><span className="v">{ta.present}</span></li>
              <li><span className="k"><span className="dot" style={{ background: "var(--red)" }} />Absent</span><span className="v">{ta.absent}</span></li>
              <li><span className="k"><span className="dot" style={{ background: "var(--amber)" }} />Late</span><span className="v">{ta.late}</span></li>
              <li><span className="k"><span className="dot" style={{ background: "var(--sky)" }} />On leave</span><span className="v">{ta.leave}</span></li>
              <li><span className="k"><span className="dot" style={{ background: "#cbd2dd" }} />Not marked</span><span className="v">{ta.not_marked}</span></li>
            </ul>
          </Card>

          <Card title="Students by Class">
            {data.class_strength.length === 0 ? (
              <Empty>No classes yet.</Empty>
            ) : (
              <ul className="kv-list">
                {data.class_strength.map((c, i) => (
                  <li key={c.id}>
                    <span className="k">
                      <span className="dot" style={{ background: CLASS_COLORS[i % CLASS_COLORS.length], borderRadius: 3 }} />
                      {c.label}
                    </span>
                    <span className="v">{c.student_count}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Announcements" action={<Link className="link-btn" to="/admin/announcements">All <ArrowRight size={14} /></Link>}>
            {data.announcements.length === 0 ? (
              <Empty>No announcements.</Empty>
            ) : (
              <ul className="feed">
                {data.announcements.map((a) => (
                  <li key={a.id}>
                    <div className="title">{a.title}</div>
                    <div className="meta">{relative(a.created_at)}</div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
