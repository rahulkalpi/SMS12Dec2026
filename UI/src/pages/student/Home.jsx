import { ArrowRight, BarChart3, CalendarCheck, CalendarDays, CreditCard, NotebookPen, Trophy } from "lucide-react";
import { Link } from "react-router-dom";
import { toneFor } from "../../components/TimetableGrid";
import { Alert, Badge, Card, Empty, Loader, PageHeader, StatCard } from "../../components/ui";
import { fmtDate, initials, money, pct, relative } from "../../utils/format";
import { useApi } from "../../hooks/useApi";

export default function StudentHome() {
  const { data, loading, error } = useApi("/api/student/home");
  if (loading) return <Loader text="Loading your dashboard..." />;
  if (error) return <Alert>{error}</Alert>;

  const { profile: p, attendance: att, fees, latest_result: lr } = data;

  return (
    <div>
      <PageHeader title={`Hello, ${p.full_name.split(" ")[0]}!`} subtitle={`${p.class_label || "No class assigned"} · Roll no. ${p.roll_no ?? "—"} · ${p.admission_no}`}>
        <Link className="btn" to="/student/exam-report"><Trophy size={15} /> Exam Report</Link>
        {fees.total_due > 0 && <Link className="btn btn-primary" to="/student/fees"><CreditCard size={15} /> Pay Fees</Link>}
      </PageHeader>

      {fees.overdue > 0 && (
        <div className="mb-18">
          <Alert type="warn">
            You have overdue fees of <strong>{money(fees.overdue)}</strong>. <Link to="/student/fees">Pay now</Link>
          </Alert>
        </div>
      )}

      <div className="grid grid-stats">
        <StatCard
          icon={CalendarCheck}
          tone={att.percentage == null ? "gray" : att.percentage >= 75 ? "green" : "red"}
          value={pct(att.percentage)}
          label="Attendance"
          delta={`${att.present + att.late} / ${att.total_days} days`}
          deltaTone={att.percentage >= 75 ? "green" : "red"}
        />
        <StatCard icon={CreditCard} tone={fees.total_due > 0 ? "amber" : "green"} value={money(fees.total_due)} label="Fees Due" delta={fees.next_due ? `Next due ${fmtDate(fees.next_due)}` : "All paid"} deltaTone={fees.total_due > 0 ? "amber" : "green"} />
        <StatCard icon={BarChart3} tone="purple" value={lr ? pct(lr.percentage) : "—"} label={lr ? `Last Result · ${lr.exam_name}` : "No results yet"} delta={lr ? `Grade ${lr.grade}` : undefined} deltaTone="indigo" />
        <StatCard icon={NotebookPen} tone="blue" value={data.assignments.length} label="Assignments Due" />
      </div>

      <div className="grid grid-2">
        <div className="stack">
          <Card title="Today's Classes" badge={<Badge tone="blue">{data.today}</Badge>} action={<Link className="link-btn" to="/student/academics">Timetable <ArrowRight size={14} /></Link>}>
            {data.todays_timetable.length === 0 ? (
              <Empty icon={CalendarDays}>No classes today. Enjoy your day!</Empty>
            ) : (
              <ul className="feed">
                {data.todays_timetable.map((t) => (
                  <li key={t.id} style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <div className={`stat-icon tone-${toneFor(t.subject_name)}`} style={{ margin: 0, width: 54, fontSize: 11.5, fontWeight: 700 }}>P{t.period}</div>
                    <div style={{ flex: 1 }}>
                      <div className="title">{t.subject_name}</div>
                      <div className="meta">{t.teacher_name || "—"}</div>
                    </div>
                    <span className="muted">{t.start_time} – {t.end_time}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Assignments Due" action={<Link className="link-btn" to="/student/academics">All <ArrowRight size={14} /></Link>}>
            {data.assignments.length === 0 ? (
              <Empty icon={NotebookPen}>No pending assignments.</Empty>
            ) : (
              <ul className="feed">
                {data.assignments.map((a) => (
                  <li key={a.id}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                      <span className="title">{a.title}</span>
                      <Badge tone="amber">Due {relative(a.due_date)}</Badge>
                    </div>
                    <div className="meta">{a.subject_name} · {a.created_by}</div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="stack">
          <Card>
            <div className="profile-head" style={{ paddingTop: 14 }}>
              <div className="avatar" style={{ background: "var(--indigo)" }}>{initials(p.full_name)}</div>
              <div>
                <h3>{p.full_name}</h3>
                <div className="muted">{p.class_label}</div>
              </div>
            </div>
            <ul className="kv-list" style={{ marginTop: 10 }}>
              <li><span className="k">Admission no.</span><span className="v">{p.admission_no}</span></li>
              <li><span className="k">Guardian</span><span className="v">{p.guardian_name || "—"}</span></li>
              <li><span className="k">Phone</span><span className="v">{p.phone || "—"}</span></li>
            </ul>
            <Link className="link-btn" to="/student/profile">Update details <ArrowRight size={14} /></Link>
          </Card>

          <Card title="Upcoming Exams">
            {data.upcoming_exams.length === 0 ? (
              <Empty>No upcoming exams.</Empty>
            ) : (
              <ul className="kv-list">
                {data.upcoming_exams.map((e) => (
                  <li key={e.id}>
                    <span className="k"><span className="dot" style={{ background: "var(--primary)" }} />{e.name}</span>
                    <span className="v" style={{ fontWeight: 550 }}>{fmtDate(e.start_date)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Notices" action={<Link className="link-btn" to="/notices">All <ArrowRight size={14} /></Link>}>
            {data.announcements.length === 0 ? (
              <Empty>No notices.</Empty>
            ) : (
              <ul className="feed">
                {data.announcements.map((a) => (
                  <li key={a.id}>
                    <div className="title">{a.title}</div>
                    <div className="meta">{relative(a.created_at)}</div>
                    <p>{a.body}</p>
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
