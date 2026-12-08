import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ProjectEditor } from "@/components/admin/ProjectEditor";
import { adminProjectsQuery } from "@/lib/admin-data";

export const Route = createFileRoute("/admin/projets/nouveau")({ component: NewProject });

function NewProject() {
  const { data } = useQuery(adminProjectsQuery);
  const next = (data ?? []).reduce((m, p) => Math.max(m, p.sort_order + 1), 0);
  return <ProjectEditor row={null} nextOrder={next} />;
}
