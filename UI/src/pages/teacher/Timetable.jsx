import TimetableGrid from "../../components/TimetableGrid";
import { Alert, Card, Loader, PageHeader } from "../../components/ui";
import { useApi } from "../../hooks/useApi";

export default function TeacherTimetable() {
  const { data, loading, error } = useApi("/api/teacher/timetable", { initial: [] });
  return (
    <div>
      <PageHeader title="My Timetable" subtitle="Your weekly teaching schedule. Today is outlined in blue." />
      <Alert>{error}</Alert>
      <Card>{loading ? <Loader /> : <TimetableGrid entries={data} show="class" />}</Card>
    </div>
  );
}
