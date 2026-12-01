import { useMemo } from "react";
import { useApi } from "../../hooks/useApi";

/** Classes the teacher is assigned to, and option builders for class/subject dropdowns. */
export function useTeaching() {
  const { data: classes, loading } = useApi("/api/teacher/classes", { initial: [] });
  return useMemo(
    () => ({
      classes,
      loading,
      classOptions: () => classes.map((c) => ({ value: c.id, label: c.label })),
      subjectOptions: (_lookups, form) => {
        const cls = classes.find((c) => String(c.id) === String(form?.class_id));
        return cls ? cls.subjects.map((s) => ({ value: s.id, label: s.name })) : [];
      },
    }),
    [classes, loading],
  );
}
