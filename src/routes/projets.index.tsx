import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Filter } from "lucide-react";
import { Header } from "@/components/portfolio/Header";
import { Footer } from "@/components/portfolio/Footer";
import { ProjectCard } from "@/components/portfolio/ProjectCard";
import { useQuery } from "@tanstack/react-query";
import { ContentError, ContentLoading } from "@/components/portfolio/ContentState";
import { projectsQuery } from "@/lib/content.queries";
import { shareImage } from "@/content/portfolio";
import { absoluteUrl } from "@/lib/siteConfig";
import { buildBreadcrumbSchema } from "@/lib/seo";

const TITLE = "Réalisations — Landry Net | Systèmes, Réseaux & Web";
const DESC =
  "Découvrez les réalisations techniques de Landry Net : infrastructures réseau résilientes, haute disponibilité, cybersécurité et applications web déployées.";
const KEYWORDS =
  "Réalisations Landry Net, Réseaux Lubumbashi, Études de cas Cisco, PayLix, XSECURITY, Applications web RDC";

export const Route = createFileRoute("/projets/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { name: "keywords", content: KEYWORDS },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: absoluteUrl("/projets") },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: shareImage.url },
      { property: "og:image:secure_url", content: shareImage.url },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: String(shareImage.width) },
      { property: "og:image:height", content: String(shareImage.height) },
      { property: "og:image:alt", content: shareImage.alt },
      { name: "twitter:image", content: shareImage.url },
      { name: "twitter:image:alt", content: shareImage.alt },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/projets") }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(
          buildBreadcrumbSchema([
            { name: "Accueil", path: "/" },
            { name: "Réalisations", path: "/projets" },
          ]),
        ),
      },
    ],
  }),
  loader: ({ context }) => {
    const task = context.queryClient.prefetchQuery(projectsQuery);
    return typeof window === "undefined" ? task : undefined;
  },
  component: ProjectsPage,
});

const container = "mx-auto w-full max-w-6xl px-5 md:px-8";
const focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function ProjectsPage() {
  const { data: projects, isPending, isError, refetch } = useQuery(projectsQuery);
  const [selectedTag, setSelectedTag] = useState<string>("Tous");

  const allProjects = projects ?? [];
  const tags = ["Tous", ...Array.from(new Set(allProjects.map((p) => p.tag).filter(Boolean)))];

  const filteredProjects =
    selectedTag === "Tous"
      ? allProjects
      : allProjects.filter((p) => p.tag === selectedTag);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Header />
      <main className="flex-1">
        {/* En-tête aligné */}
        <section className="border-b border-border/70 bg-background pt-24 pb-10 sm:pt-28 sm:pb-12">
          <div className={container}>
            <Link
              to="/"
              className={`mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground ${focus}`}
            >
              <ArrowLeft size={14} /> Retour à l&apos;accueil
            </Link>

            <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              <span className="h-px w-6 bg-primary" aria-hidden />
              <span>Réalisations &amp; Études de cas</span>
            </p>

            <h1 className="max-w-3xl font-serif text-4xl font-normal leading-[1.1] tracking-tight text-foreground sm:text-5xl">
              Toutes nos réalisations, <span className="italic text-primary">conçues pour durer.</span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Infrastructures haute disponibilité, réseaux locaux d&apos;entreprises, déploiements sécurisés et applications web modernes.
            </p>

            {tags.length > 1 && (
              <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-border/60 pt-6">
                <span className="mr-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Filter size={13} /> Filtrer :
                </span>
                {tags.map((tag) => {
                  const isActive = selectedTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setSelectedTag(tag)}
                      className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${focus} ${
                        isActive
                          ? "bg-gradient-primary text-primary-foreground shadow-sm"
                          : "border border-border/80 bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Grille des réalisations */}
        <section className="bg-muted/30 py-12 sm:py-16">
          <div className={container}>
            {isPending ? (
              <ContentLoading rows={2} className="h-80" />
            ) : isError ? (
              <ContentError label="les réalisations" onRetry={() => refetch()} />
            ) : filteredProjects.length === 0 ? (
              <div className="rounded-[28px] border border-border/80 bg-card p-12 text-center">
                <p className="font-serif text-xl font-medium text-foreground">
                  Aucune réalisation trouvée dans cette catégorie
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedTag("Tous")}
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-xs font-semibold text-primary transition hover:bg-primary/20 cursor-pointer"
                >
                  Réinitialiser les filtres
                </button>
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:gap-8">
                {filteredProjects.map((p) => (
                  <ProjectCard key={p.slug} p={p} />
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
