import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CheckCircle2, Code2, Globe, Network, Server, ShieldCheck, Wrench } from "lucide-react";
import { Header } from "@/components/portfolio/Header";
import { Footer } from "@/components/portfolio/Footer";
import { FaqSection } from "@/components/sections/FaqSection";
import { ContactSection } from "@/components/sections/ContactSection";
import { servicesQuery } from "@/lib/site-modules.queries";
import type { ServiceIconKey } from "@/config/modules";
import { shareImage } from "@/content/portfolio";
import { absoluteUrl } from "@/lib/siteConfig";
import { buildBreadcrumbSchema } from "@/lib/seo";

const TITLE = "Services | Landry Net — Systèmes, Réseaux, Cybersécurité & Web";
const DESC =
  "Découvrez nos prestations : architecture réseaux, administration systèmes Linux/Windows, cybersécurité, développement web sur mesure et maintenance.";

export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: absoluteUrl("/services") },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: shareImage.url },
      { name: "twitter:image", content: shareImage.url },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/services") }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(
          buildBreadcrumbSchema([
            { name: "Accueil", path: "/" },
            { name: "Services", path: "/services" },
          ]),
        ),
      },
    ],
  }),
  loader: ({ context }) => {
    const task = context.queryClient.prefetchQuery(servicesQuery);
    return typeof window === "undefined" ? task : undefined;
  },
  component: ServicesPage,
});

const container = "mx-auto w-full max-w-6xl px-5 md:px-8";
const focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const iconMap: Record<ServiceIconKey, typeof Network> = {
  network: Network,
  shield: ShieldCheck,
  code: Code2,
  server: Server,
  wrench: Wrench,
  globe: Globe,
};

function ServicesPage() {
  const { data: services = [] } = useQuery(servicesQuery);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Header />
      <main className="flex-1">
        {/* En-tête aligné */}
        <section className="border-b border-border/70 bg-background pt-24 pb-14 sm:pt-28 sm:pb-16">
          <div className={container}>
            <Link
              to="/"
              className={`mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground ${focus}`}
            >
              <ArrowLeft size={14} /> Retour à l&apos;accueil
            </Link>

            <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              <span className="h-px w-6 bg-primary" aria-hidden />
              <span>Nos services</span>
            </p>

            <h1 className="max-w-3xl font-serif text-4xl font-normal leading-[1.1] tracking-tight text-foreground sm:text-5xl">
              Des solutions techniques{" "}
              <span className="italic text-primary">fiables et sur mesure.</span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              De la conception de votre infrastructure réseau à la mise en ligne de vos applications métier, nous accompagnons chaque étape avec rigueur.
            </p>
          </div>
        </section>

        {/* Grille des services */}
        <section className="border-b border-border/70 bg-muted/30 py-14 sm:py-16">
          <div className={container}>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {services.map((service) => {
                const Icon = iconMap[service.icon] ?? Network;
                return (
                  <article
                    key={service.id}
                    className="flex h-full flex-col rounded-[28px] border border-border/80 bg-card p-7 shadow-xs transition-all duration-300 hover:border-primary/40 hover:shadow-card"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                        <Icon size={22} />
                      </div>
                      <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {service.tag}
                      </span>
                    </div>

                    <h2 className="mt-5 font-serif text-2xl font-medium text-foreground">{service.title}</h2>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{service.description}</p>

                    {service.deliverables.length > 0 && (
                      <ul className="mt-6 space-y-2.5 border-t border-border/60 pt-5 text-sm text-muted-foreground">
                        {service.deliverables.map((item) => (
                          <li key={item} className="flex items-start gap-2.5">
                            <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-primary" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="mt-auto pt-7">
                      <Link
                        to="/contact"
                        search={{ service: service.slug }}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:brightness-110"
                      >
                        {service.ctaLabel || "Demander un devis"} <ArrowRight size={15} />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <FaqSection />
        <ContactSection />
      </main>
      <Footer />
    </div>
  );
}
