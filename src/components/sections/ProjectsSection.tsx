import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Reveal, SectionHeading } from "@/components/portfolio/Reveal";
import { ProjectCard } from "@/components/portfolio/ProjectCard";
import { ContentError, ContentLoading } from "@/components/portfolio/ContentState";
import { projectsQuery } from "@/lib/content.queries";

export function ProjectsSection() {
  const projectsQ = useQuery(projectsQuery);
  const projects = projectsQ.data ?? [];
  const featured = projects.filter((project) => project.featured);

  return (
    <section id="projets" className="scroll-mt-24 border-b border-border bg-card py-16 md:py-20">
      <div className="mx-auto w-full max-w-6xl px-5 md:px-8">
        <Reveal>
          <SectionHeading
            eyebrow="Réalisations"
            title="Des problèmes réels,"
            accent="des solutions concrètes."
            description="Une sélection de projets et d'études de cas conçus pour répondre aux besoins du terrain."
          />
        </Reveal>
        {projectsQ.isPending ? (
          <ContentLoading rows={2} className="h-72" />
        ) : projectsQ.isError ? (
          <ContentError label="les réalisations" onRetry={() => projectsQ.refetch()} />
        ) : (
          <>
            <div className="grid gap-6 md:grid-cols-2">
              {featured.map((project) => (
                <ProjectCard key={project.slug} p={project} />
              ))}
            </div>
            <div className="mt-8 text-center">
              <Link
                to="/projets"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-primary px-6 py-3.5 text-sm font-semibold text-primary-foreground shadow-glow transition duration-300 hover:brightness-110"
              >
                Toutes les réalisations <ArrowRight size={16} />
              </Link>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
