import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Code2, Network, ShieldCheck } from "lucide-react";
import { Header } from "@/components/portfolio/Header";
import { Footer } from "@/components/portfolio/Footer";
import { Reveal } from "@/components/portfolio/Reveal";
import { aboutPage, shareImage } from "@/content/portfolio";
import { absoluteUrl } from "@/lib/siteConfig";
import { buildBreadcrumbSchema, buildPersonSchema } from "@/lib/seo";

const photo = {
  webp: "/landry-a-propos.webp",
  fallback: "/landry-a-propos.jpg",
};

const TITLE = "À propos — Landry Net | Systèmes, Réseaux & Solutions Web";
const DESC =
  "Découvrez l'approche et le parcours de Landry Net à Lubumbashi (RDC) : infrastructures réseaux, cybersécurité et développement d'applications web fiables.";
const KEYWORDS =
  "Landry Net, Landry Kayoyo, Don Bosco Lubumbashi, XSECURITY Lubumbashi, Administrateur systèmes Congo, Développeur web RDC";

export const Route = createFileRoute("/a-propos")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { name: "keywords", content: KEYWORDS },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: absoluteUrl("/a-propos") },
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
    links: [{ rel: "canonical", href: absoluteUrl("/a-propos") }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(
          buildBreadcrumbSchema([
            { name: "Accueil", path: "/" },
            { name: "À propos", path: "/a-propos" },
          ]),
        ),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify(buildPersonSchema()),
      },
    ],
  }),
  component: APropos,
});

const focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const btnPrimary = `inline-flex items-center justify-center gap-2 rounded-full bg-gradient-primary px-6 py-3.5 text-sm font-semibold text-primary-foreground shadow-glow transition duration-300 hover:brightness-110 ${focus}`;
const container = "mx-auto w-full max-w-6xl px-5 md:px-8";
const pillarIcons = [Network, ShieldCheck, Code2];

function APropos() {
  return (
    <div id="top" className="min-h-screen bg-background text-foreground flex flex-col">
      <Header />
      <main id="main" className="flex-1">
        {/* En-tête aligné */}
        <section className="border-b border-border/70 bg-background pt-24 pb-14 sm:pt-28 sm:pb-16">
          <div className={container}>
            <Link
              to="/"
              className={`mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground ${focus}`}
            >
              <ArrowLeft size={14} /> {aboutPage.back}
            </Link>

            <div className="grid items-center gap-10 md:grid-cols-[1.15fr_0.85fr] md:gap-12">
              <div>
                <p className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                  <span className="h-px w-6 bg-primary" aria-hidden />
                  <span>{aboutPage.eyebrow}</span>
                </p>

                <h1 className="max-w-[20ch] font-serif text-4xl font-normal leading-[1.1] tracking-tight text-foreground sm:text-5xl">
                  {aboutPage.titleLead}{" "}
                  <span className="italic text-primary">{aboutPage.titleAccent}</span>
                </h1>

                <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                  {aboutPage.intro}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <a href="#histoire" className={btnPrimary}>
                    {aboutPage.primaryCta} <ArrowRight size={16} />
                  </a>
                  <Link
                    to="/services"
                    className={`inline-flex items-center justify-center gap-2 rounded-full border border-border bg-card px-6 py-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted ${focus}`}
                  >
                    Découvrir nos services
                  </Link>
                </div>
              </div>

              <div className="mx-auto w-full max-w-[240px] sm:max-w-[280px] md:max-w-[380px]">
                <picture>
                  <source srcSet={photo.webp} type="image/webp" />
                  <img
                    src={photo.fallback}
                    alt="Landry Net — Administration systèmes, réseaux et développement web"
                    width={800}
                    height={1000}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    className="aspect-[4/5] w-full rounded-[2rem] border border-border/80 object-cover object-[55%_18%] shadow-card"
                  />
                </picture>
              </div>
            </div>
          </div>
        </section>

        {/* Histoire & Vision */}
        <section id="histoire" className="scroll-mt-24 border-b border-border/70 bg-card py-16 md:py-20">
          <div className={`${container} max-w-4xl`}>
            <Reveal className="text-center">
              <span className="inline-block rounded-full bg-primary/10 px-4 py-1 text-xs font-semibold uppercase tracking-widest text-primary">
                Notre approche
              </span>
              <h2 className="mt-4 font-serif text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
                La passion du concret,{" "}
                <span className="italic text-primary">l&apos;exigence du terrain.</span>
              </h2>
            </Reveal>

            <div className="mt-10 space-y-5 text-base leading-[1.85] text-muted-foreground sm:text-lg">
              {aboutPage.storyParagraphs.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>

            <div className="mt-12 rounded-2xl border-l-4 border-primary bg-muted/40 p-6 sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                {aboutPage.quote.lead}
              </p>
              <p className="mt-2 font-serif text-xl font-normal leading-snug text-foreground sm:text-2xl">
                « {aboutPage.quote.accent} »
              </p>
            </div>
          </div>
        </section>

        {/* Piliers d'expertise */}
        <section className="border-b border-border/70 bg-muted/30 py-16 md:py-20">
          <div className={container}>
            <div className="mx-auto max-w-2xl text-center">
              <span className="inline-block rounded-full bg-primary/10 px-4 py-1 text-xs font-semibold uppercase tracking-widest text-primary">
                {aboutPage.pillars.eyebrow}
              </span>
              <h2 className="mt-4 font-serif text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
                {aboutPage.pillars.title}{" "}
                <span className="italic text-primary">{aboutPage.pillars.accent}</span>
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                {aboutPage.pillars.lead}
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {aboutPage.pillars.items.map((item, index) => {
                const Icon = pillarIcons[index % pillarIcons.length];
                return (
                  <div
                    key={item.title}
                    className="flex h-full flex-col justify-between rounded-[28px] border border-border/70 bg-card p-7 shadow-xs transition-all duration-300 hover:border-primary/40 hover:shadow-card"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                          {item.tag}
                        </span>
                        <div className="grid h-10 w-10 place-items-center rounded-xl bg-secondary text-primary">
                          <Icon size={20} aria-hidden />
                        </div>
                      </div>

                      <h3 className="mt-5 font-serif text-2xl font-medium text-foreground">{item.title}</h3>
                      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                      <p className="mt-2.5 text-xs italic leading-relaxed text-muted-foreground/80">{item.subtext}</p>
                    </div>

                    <div className="mt-6 border-t border-border/60 pt-5">
                      <Link
                        to={item.linkHref === "/#projets" ? "/projets" : "/contact"}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                      >
                        {item.linkText}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Étapes clés */}
        <section className="border-b border-border/70 bg-background py-16 md:py-20">
          <div className={`${container} max-w-4xl`}>
            <div className="text-center">
              <span className="inline-block rounded-full bg-primary/10 px-4 py-1 text-xs font-semibold uppercase tracking-widest text-primary">
                {aboutPage.timeline.eyebrow}
              </span>
              <h2 className="mt-4 font-serif text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
                {aboutPage.timeline.title}{" "}
                <span className="italic text-primary">{aboutPage.timeline.accent}</span>
              </h2>
            </div>

            <div className="mt-12 space-y-5">
              {aboutPage.timeline.items.map((step) => (
                <div
                  key={step.year}
                  className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-card p-6 shadow-xs sm:flex-row sm:gap-8"
                >
                  <div className="sm:w-32 shrink-0">
                    <span className="font-serif text-2xl font-medium tracking-tight text-primary sm:text-3xl">
                      {step.year}
                    </span>
                  </div>
                  <div className="flex-1">
                    <h3 className="font-serif text-xl font-medium text-foreground">{step.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA final clair */}
        <section className="bg-card py-16 md:py-20">
          <div className={`${container} text-center`}>
            <div className="mx-auto max-w-2xl">
              <span className="inline-block rounded-full border border-primary/20 bg-primary/5 px-4 py-1 text-xs font-semibold uppercase tracking-widest text-primary">
                {aboutPage.cta.eyebrow}
              </span>
              <h2 className="mt-5 font-serif text-3xl font-normal leading-tight text-foreground sm:text-4xl md:text-5xl">
                {aboutPage.cta.title}{" "}
                <span className="italic text-primary">{aboutPage.cta.accent}</span>
              </h2>
              <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
                {aboutPage.cta.lead}
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-4">
                <Link to="/contact" className={btnPrimary}>
                  Demander un devis <ArrowRight size={16} />
                </Link>
                <Link
                  to="/projets"
                  className={`inline-flex items-center justify-center gap-2 rounded-full border border-border bg-background px-6 py-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted ${focus}`}
                >
                  Voir les réalisations
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export default APropos;
