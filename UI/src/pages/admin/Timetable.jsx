import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import api, { errorMessage } from "../../api/axios";
import { EditModal, opt, toPayload } from "../../components/CrudPage";
import TimetableGrid from "../../components/TimetableGrid";
import { Alert, Card, Empty, Loader, PageHeader } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { useApi, useLookups } from "../../hooks/useApi";
import { DAYS } from "../../utils/format";

const fields = [
  { name: "day_of_week", label: "Day", type: "select", required: true, options: () => DAYS.map((d, i) => ({ value: i + 1, label: d })) },
  { name: "period", label: "Period no.", type: "number", required: true, min: 1, max: 12 },
  { name: "start_time", label: "Starts", type: "time", required: true },
  { name: "end_time", label: "Ends", type: "time", required: true },
  { name: "subject_id", label: "Subject", type: "select", required: true, options: opt.subjects },
  { name: "teacher_id", label: "Teacher", type: "select", options: opt.teachers },
];

export default function Timetable() {
  const lookups = useLookups();
  const notify = useToast();
  const [classId, setClassId] = useState("");
  const [editing, setEditing] = useState(null);
  const { data: entries, loading, error, reload } = useApi(classId ? `/api/admin/timetable?class_id=${classId}` : null, { initial: [] });

  useEffect(() => {
    if (!classId && lookups.classes.length) setClassId(String(lookups.classes[0].id));
  }, [lookups.classes, classId]);

  // Fill start/end time from an existing period with the same number
  const timesFor = (period) => {
    const same = entries.find((e) => e.period === period);
    return same ? { start_time: same.start_time, end_time: same.end_time } : { start_time: "", end_time: "" };
  };

  const openCell = (entry, day, period) => {
    if (entry) setEditing(entry);
    else setEditing({ day_of_week: day, period, ...timesFor(period) });
  };

  const save = async (form) => {
    const payload = { ...toPayload(fields, form), class_id: Number(classId) };
    if (editing.id) await api.put(`/api/admin/timetable/${editing.id}`, payload);
    else await api.post("/api/admin/timetable", payload);
    notify("Timetable saved");
    setEditing(null);
    reload();
  };

  const remove = async () => {
    if (!window.confirm("Remove this period from the timetable?")) return;
    try {
      await api.delete(`/api/admin/timetable/${editing.id}`);
      notify("Period removed");
      setEditing(null);
      reload();
    } catch (err) {
      notify(errorMessage(err), "error");
    }
  };

  const initial = () => {
    const base = {};
    for (const f of fields) base[f.name] = editing?.[f.name] ?? "";
    return base;
  };

  return (
    <div>
      <PageHeader title="Timetable" subtitle="Click a cell to add or change a period.">
        <select className="input" style={{ width: 200 }} value={classId} onChange={(e) => setClassId(e.target.value)}>
          {lookups.classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <button className="btn btn-primary" disabled={!classId} onClick={() => setEditing({ day_of_week: 1, period: "" })}>
          <Plus size={16} /> Add Period
        </button>
      </PageHeader>
      <Alert>{error}</Alert>
      <Card>
        {!classId ? (
          <Empty>Create a class first.</Empty>
        ) : loading ? (
          <Loader />
        ) : entries.length === 0 ? (
          <Empty>No periods yet. Use “Add Period” to start this class’s timetable.</Empty>
        ) : (
          <TimetableGrid entries={entries} onCellClick={openCell} />
        )}
      </Card>

      {editing && (
        <EditModal
          title={editing.id ? "Edit period" : "Add period"}
          fields={fields}
          initial={initial()}
          isEdit={Boolean(editing.id)}
          lookups={lookups}
          onClose={() => setEditing(null)}
          onSubmit={save}
        >
          {editing.id && (
            <div>
              <button type="button" className="btn btn-danger btn-sm" onClick={remove}>
                Remove this period
              </button>
            </div>
          )}
        </EditModal>
      )}
    </div>
  );
}
