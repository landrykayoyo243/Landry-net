import { createFileRoute } from "@tanstack/react-router";
import { Mail, MapPin, MessageSquare, Phone } from "lucide-react";
import { Header } from "@/components/portfolio/Header";
import { Footer } from "@/components/portfolio/Footer";
import { ContactForm } from "@/components/portfolio/ContactForm";
import { Reveal } from "@/components/portfolio/Reveal";
import { profile } from "@/content/portfolio";
import { absoluteUrl } from "@/lib/siteConfig";
import { buildBreadcrumbSchema, buildProfessionalServiceSchema, buildSeoMeta } from "@/lib/seo";

const TITLE = "Contact & Devis | Landry Net";
const DESC =
  "Contactez Landry Net pour un audit réseau, la sécurisation de vos systèmes ou un projet de développement web à Lubumbashi et à distance.";

export const Route = createFileRoute("/contact")({
  validateSearch: (search: Record<string, unknown>): { service?: string } =>
    typeof search["service"] === "string" ? { service: search["service"] } : {},
  head: () => ({
    meta: buildSeoMeta({
      title: TITLE,
      description: DESC,
      path: "/contact",
      keywords: "contact Landry Net, devis informatique Lubumbashi, audit réseau RDC, développeur web",
    }),
    links: [{ rel: "canonical", href: absoluteUrl("/contact") }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(
          buildBreadcrumbSchema([
            { name: "Accueil", path: "/" },
            { name: "Contact", path: "/contact" },
          ]),
        ),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify(buildProfessionalServiceSchema()),
      },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  const { service } = Route.useSearch();

  return (
    <div className="bg-background text-foreground">
      <Header />
      <main className="pt-20">
        <section className="border-b border-border bg-background py-14 sm:py-20">
          <div className="mx-auto w-full max-w-6xl px-5 md:px-8">
            <div className="grid items-start gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
              <Reveal>
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                  Contact & Devis
                </div>
                <h1 className="font-serif text-3xl font-normal leading-tight text-foreground sm:text-4xl md:text-5xl">
                  Parlons de votre <span className="italic text-primary">prochain projet.</span>
                </h1>
                <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
                  Décrivez-nous votre besoin technique, vos contraintes et vos délais. Nous vous répondons sous 24 heures ouvrées.
                </p>

                <ul className="mt-8 space-y-4 text-sm text-muted-foreground">
                  <li className="flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                      <Mail size={17} />
                    </span>
                    <a href={`mailto:${profile.email}`} className="font-medium text-foreground hover:text-primary transition-colors">
                      {profile.email}
                    </a>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                      <Phone size={17} />
                    </span>
                    <a href={profile.phoneHref} className="font-medium text-foreground hover:text-primary transition-colors">
                      {profile.phone}
                    </a>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                      <MessageSquare size={17} />
                    </span>
                    <a href={profile.whatsapp} target="_blank" rel="noreferrer" className="font-medium text-foreground hover:text-primary transition-colors">
                      Échanger sur WhatsApp
                    </a>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                      <MapPin size={17} />
                    </span>
                    <span>{profile.location}</span>
                  </li>
                </ul>
              </Reveal>

              <Reveal className="w-full">
                <div className="rounded-[28px] border border-border/80 bg-card p-6 shadow-card sm:p-8">
                  <ContactForm defaultService={service} />
                </div>
              </Reveal>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
