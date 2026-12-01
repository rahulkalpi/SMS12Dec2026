import { DAYS } from "../utils/format";
import { Empty } from "./ui";

const TONES = ["blue", "green", "purple", "amber", "sky", "indigo", "red"];

export function toneFor(name = "") {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}

/**
 * Weekly grid. entries: [{ day_of_week, period, start_time, end_time, subject_name, teacher_name?, class_label? }]
 * show: "teacher" shows the teacher under the subject, "class" shows the class.
 */
export default function TimetableGrid({ entries, show = "teacher", onCellClick }) {
  if (!entries?.length) return <Empty>No timetable has been set up yet.</Empty>;

  const periods = [...new Set(entries.map((e) => e.period))].sort((a, b) => a - b);
  const times = {};
  for (const e of entries) times[e.period] ??= `${e.start_time} – ${e.end_time}`;
  const byKey = Object.fromEntries(entries.map((e) => [`${e.day_of_week}-${e.period}`, e]));
  const today = new Date().getDay(); // 0 = Sunday, 1 = Monday

  return (
    <div className="table-wrap">
      <div className="tt-grid" style={{ gridTemplateColumns: `90px repeat(${periods.length}, minmax(110px, 1fr))` }}>
        <div />
        {periods.map((p) => (
          <div key={p} className="tt-head">
            Period {p}
            <div style={{ textTransform: "none", fontWeight: 500, letterSpacing: 0 }}>{times[p]}</div>
          </div>
        ))}
        {DAYS.map((day, i) => (
          <Row key={day} day={day} dayNo={i + 1} periods={periods} byKey={byKey} show={show} isToday={today === i + 1} onCellClick={onCellClick} />
        ))}
      </div>
    </div>
  );
}

function Row({ day, dayNo, periods, byKey, show, isToday, onCellClick }) {
  return (
    <>
      <div className="tt-day">{day.slice(0, 3)}</div>
      {periods.map((p) => {
        const e = byKey[`${dayNo}-${p}`];
        if (!e) {
          return (
            <div
              key={p}
              className={`tt-cell ${isToday ? "today" : ""}`}
              onClick={onCellClick ? () => onCellClick(null, dayNo, p) : undefined}
              style={onCellClick ? { cursor: "pointer" } : undefined}
            />
          );
        }
        return (
          <div
            key={p}
            className={`tt-cell filled tone-${toneFor(e.subject_name)} ${isToday ? "today" : ""}`}
            onClick={onCellClick ? () => onCellClick(e, dayNo, p) : undefined}
            style={onCellClick ? { cursor: "pointer" } : undefined}
          >
            <strong>{e.subject_name}</strong>
            <div className="t">{show === "class" ? e.class_label : e.teacher_name || "No teacher"}</div>
          </div>
        );
      })}
    </>
  );
}
