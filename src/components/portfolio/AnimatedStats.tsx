import { useQuery } from "@tanstack/react-query";
import { Clock, FolderCheck, ShieldCheck, Zap } from "lucide-react";
import { projectsQuery } from "@/lib/content.queries";

export function AnimatedStats() {
  const { data: projects = [] } = useQuery(projectsQuery);
  const projectCount = projects.length;

  const stats = [
    {
      icon: FolderCheck,
      value: projectCount > 0 ? `${projectCount}+` : "10+",
      label: "Réalisations livrées",
      sub: "Infrastructures & solutions web",
    },
    {
      icon: ShieldCheck,
      value: "100%",
      label: "Sécurité & fiabilité",
      sub: "Bonnes pratiques & sauvegardes",
    },
    {
      icon: Clock,
      value: "< 24h",
      label: "Délai de réponse",
      sub: "Audit, devis & prise en charge",
    },
    {
      icon: Zap,
      value: "24/7",
      label: "Continuité de service",
      sub: "Supervision & maintenance",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 rounded-[28px] border border-border/80 bg-card p-6 shadow-card sm:p-8 lg:grid-cols-4 lg:divide-x lg:divide-border/60 lg:gap-0">
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <div key={stat.label} className="flex flex-col items-center text-center lg:px-6">
            <div className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Icon size={20} />
            </div>
            <p className="font-sans text-3xl font-extrabold tracking-tight text-primary sm:text-4xl">
              {stat.value}
            </p>
            <p className="mt-1.5 text-sm font-semibold text-foreground">{stat.label}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{stat.sub}</p>
          </div>
        );
      })}
    </div>
  );
}
