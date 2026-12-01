import { CalendarCheck, Clock, UserCheck, UserX } from "lucide-react";
import { useState } from "react";
import { Alert, Badge, Card, Empty, Loader, PageHeader, Progress, StatCard } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { todayISO } from "../../utils/format";

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function StudentAttendance() {
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const { data, loading, error } = useApi(`/api/student/attendance?month=${month}`);

  return (
    <div>
      <PageHeader title="Attendance" subtitle="Your daily attendance as marked by your class teacher.">
        <input className="input" type="month" style={{ width: 180 }} value={month} max={todayISO().slice(0, 7)} onChange={(e) => e.target.value && setMonth(e.target.value)} />
      </PageHeader>
      <Alert>{error}</Alert>
      {loading || !data ? (
        <Loader />
      ) : (
        <>
          <div className="grid grid-stats">
            <StatCard icon={UserCheck} tone="green" value={data.month_summary.present} label="Present (this month)" />
            <StatCard icon={UserX} tone="red" value={data.month_summary.absent} label="Absent" />
            <StatCard icon={Clock} tone="amber" value={data.month_summary.late} label="Late" />
            <StatCard icon={CalendarCheck} tone="sky" value={data.month_summary.leave} label="Leave" />
          </div>
          <div className="grid grid-2">
            <Card title={new Date(`${month}-01T00:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}>
              <Calendar month={month} records={data.records} />
              <div className="chips" style={{ marginTop: 14 }}>
                {["Present", "Absent", "Late", "Leave"].map((s) => <Badge key={s}>{s}</Badge>)}
              </div>
            </Card>
            <div className="stack">
              <Card title="This month">
                <Progress value={data.month_summary.percentage} />
                <small className="muted">{data.month_summary.total_days} school days recorded</small>
              </Card>
              <Card title="Whole year">
                <Progress value={data.overall_summary.percentage} />
                <small className="muted">
                  {data.overall_summary.present + data.overall_summary.late} of {data.overall_summary.total_days} days attended
                </small>
                {data.overall_summary.percentage != null && data.overall_summary.percentage < 75 && (
                  <div style={{ marginTop: 10 }}>
                    <Alert type="warn">Your attendance is below the 75% minimum.</Alert>
                  </div>
                )}
              </Card>
              <Card title="Remarks">
                {data.records.filter((r) => r.remarks).length === 0 ? (
                  <Empty>No remarks this month.</Empty>
                ) : (
                  <ul className="feed">
                    {data.records.filter((r) => r.remarks).map((r) => (
                      <li key={r.date}><div className="title">{r.date}</div><p>{r.remarks}</p></li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Calendar({ month, records }) {
  const [y, m] = month.split("-").map(Number);
  const days = new Date(y, m, 0).getDate();
  const firstDow = (new Date(y, m - 1, 1).getDay() + 6) % 7; // Monday = 0
  const byDate = Object.fromEntries(records.map((r) => [r.date, r.status]));
  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(<div key={`b${i}`} className="day blank" />);
  for (let d = 1; d <= days; d++) {
    const iso = `${month}-${String(d).padStart(2, "0")}`;
    const status = byDate[iso];
    cells.push(
      <div key={iso} className={`day ${status || ""}`} title={status || "No record"}>
        {d}
        {status && <small>{status === "Leave" ? "LV" : status[0]}</small>}
      </div>,
    );
  }
  return (
    <div className="cal">
      {DOW.map((d) => <div key={d} className="dow">{d}</div>)}
      {cells}
    </div>
  );
}
