import { Megaphone } from "lucide-react";
import { Alert, Badge, Card, Empty, Loader, PageHeader } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { fmtDateTime } from "../../utils/format";

export default function Notices() {
  const { data, loading, error } = useApi("/api/common/announcements", { initial: [] });
  return (
    <div>
      <PageHeader title="Notices" subtitle="Announcements from the school office." />
      <Alert>{error}</Alert>
      <Card>
        {loading ? (
          <Loader />
        ) : data.length === 0 ? (
          <Empty icon={Megaphone}>No announcements yet.</Empty>
        ) : (
          <ul className="feed">
            {data.map((a) => (
              <li key={a.id}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                  <span className="title">{a.title}</span>
                  {a.audience !== "all" && <Badge>{a.audience === "teacher" ? "Teachers" : "Students"}</Badge>}
                </div>
                <div className="meta">
                  {fmtDateTime(a.created_at)} · {a.created_by}
                </div>
                <p>{a.body}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
