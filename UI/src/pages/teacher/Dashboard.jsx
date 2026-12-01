import { ArrowRight, CalendarCheck, CalendarDays, ClipboardPen, FolderOpen, GraduationCap, School } from "lucide-react";
import { Link } from "react-router-dom";
import { toneFor } from "../../components/TimetableGrid";
import { Alert, Badge, Card, Empty, Loader, PageHeader, Progress, StatCard } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useApi } from "../../hooks/useApi";
import { relative } from "../../utils/format";

export default function TeacherDashboard() {
  const { user } = useAuth();
  const { data, loading, error } = useApi("/api/teacher/dashboard");

  if (loading) return <Loader text="Loading dashboard..." />;
  if (error) return <Alert>{error}</Alert>;
  const { stats } = data;

  return (
    <div>
      <PageHeader title="Dashboard" subtitle={`Good to see you, ${user.full_name.split(" ")[0]}. Here's your day at a glance.`}>
        <Link className="btn" to="/teacher/marks"><ClipboardPen size={15} /> Enter Marks</Link>
        <Link className="btn btn-primary" to="/teacher/attendance"><CalendarCheck size={15} /> Mark Attendance</Link>
      </PageHeader>

      <div className="grid grid-stats">
        <StatCard icon={School} tone="blue" value={stats.classes} label="My Classes" />
        <StatCard icon={GraduationCap} tone="green" value={stats.students} label="Students" />
        <StatCard icon={CalendarDays} tone="purple" value={stats.periods_today} label={`Periods Today (${data.today})`} />
        <StatCard icon={FolderOpen} tone="amber" value={stats.materials} label="Materials Shared" />
      </div>

      <div className="grid grid-2">
        <div className="stack">
          <Card title={`Today's Schedule`} badge={<Badge tone="blue">{data.today}</Badge>} action={<Link className="link-btn" to="/teacher/timetable">Full week <ArrowRight size={14} /></Link>}>
            {data.todays_timetable.length === 0 ? (
              <Empty icon={CalendarDays}>No classes scheduled today.</Empty>
            ) : (
              <ul className="feed">
                {data.todays_timetable.map((p) => (
                  <li key={p.id} style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <div className={`stat-icon tone-${toneFor(p.subject_name)}`} style={{ margin: 0, width: 54, fontSize: 11.5, fontWeight: 700 }}>P{p.period}</div>
                    <div style={{ flex: 1 }}>
                      <div className="title">{p.subject_name}</div>
                      <div className="meta">{p.class_label}</div>
                    </div>
                    <span className="muted" style={{ fontVariantNumeric: "tabular-nums" }}>{p.start_time} – {p.end_time}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Marks Pending" action={<Link className="link-btn" to="/teacher/marks">Marks entry <ArrowRight size={14} /></Link>}>
            {data.pending_marks.length === 0 ? (
              <Empty icon={ClipboardPen}>All caught up — no marks pending.</Empty>
            ) : (
              <ul className="feed">
                {data.pending_marks.map((m) => (
                  <li key={`${m.exam_id}-${m.subject_id}`} style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <div style={{ flex: 1 }}>
                      <div className="title">{m.exam_name} · {m.subject_name}</div>
                      <div className="meta">{m.class_label} — {m.entered} of {m.total} entered</div>
                    </div>
                    <div style={{ width: 160 }}><Progress value={m.entered} max={m.total || 1} /></div>
                    <Link className="btn btn-sm" to={`/teacher/marks?exam_id=${m.exam_id}&subject_id=${m.subject_id}`}>Enter</Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="stack">
          <Card title="To Do Today">
            {data.attendance_pending.length === 0 ? (
              <Alert type="success">Attendance is marked for your classes today.</Alert>
            ) : (
              <div className="stack" style={{ gap: 10 }}>
                {data.attendance_pending.map((c) => (
                  <Alert key={c} type="warn">Attendance not marked yet for <strong>{c}</strong>.</Alert>
                ))}
                <Link className="btn btn-primary" to="/teacher/attendance">Mark now</Link>
              </div>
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
