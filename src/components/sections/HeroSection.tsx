import { Link } from "@tanstack/react-router";
import { ArrowRight, Code2, Github, Linkedin, Network, ShieldCheck, Youtube } from "lucide-react";
import { profile } from "@/content/portfolio";
import { DEFAULT_SITE_IDENTITY } from "@/config/modules";

const focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const btnPrimary = `inline-flex items-center justify-center gap-2 rounded-full bg-gradient-primary px-6 py-3.5 text-sm font-semibold text-primary-foreground shadow-glow transition duration-300 hover:brightness-110 ${focus}`;
const container = "mx-auto w-full max-w-6xl px-5 md:px-8";

const heroHighlights = [
  { label: "Infrastructures", title: "Systèmes & réseaux", icon: Network, position: "left-0 top-[8%]" },
  { label: "Protection", title: "Cybersécurité", icon: ShieldCheck, position: "right-0 top-[20%]" },
  { label: "Applications", title: "Développement web", icon: Code2, position: "bottom-[8%] left-1/2 -translate-x-1/2" },
];

export function HeroSection() {
  const identity = DEFAULT_SITE_IDENTITY;

  return (
    <section className="relative overflow-hidden border-b border-border bg-background text-foreground">
      <div className={`${container} relative pb-12 pt-20 sm:pb-14 sm:pt-20 md:pb-16 md:pt-24`}>
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-12">
          <div className="mx-auto w-full max-w-3xl text-center lg:mx-0 lg:text-left">
            <p className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-primary/15 bg-primary/5 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary sm:text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />
              <span>{identity?.heroBadge ?? "Systèmes, Réseaux & Solutions Web"}</span>
            </p>
            <h1 className="mx-auto max-w-[22ch] font-serif text-balance text-4xl font-normal leading-[1.08] tracking-tight text-foreground sm:text-5xl md:text-6xl lg:mx-0 lg:max-w-[20ch] lg:text-5xl xl:text-6xl">
              {identity?.heroTitleLead ?? "Des systèmes fiables,"}{" "}
              <span className="block font-serif italic text-primary">
                {identity?.heroTitleAccent ?? "des solutions web durables."}
              </span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-[1.8] text-muted-foreground sm:mt-6 sm:text-lg lg:mx-0">
              {identity?.heroDescription}
            </p>
            <div className="mx-auto mt-7 flex w-full max-w-lg flex-col items-stretch justify-center gap-3 sm:mt-8 sm:flex-row sm:items-center lg:mx-0 lg:justify-start">
              <Link to="/services" className={`${btnPrimary} w-full sm:w-auto`}>
                {identity?.heroCtaPrimary ?? "Découvrir nos services"} <ArrowRight size={16} />
              </Link>
              <Link
                to="/projets"
                className={`inline-flex w-full items-center justify-center gap-2 rounded-full border border-border bg-card px-6 py-3.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/30 hover:bg-muted sm:w-auto ${focus}`}
              >
                {identity?.heroCtaSecondary ?? "Voir les réalisations"}
              </Link>
            </div>
            <Link
              to="/contact"
              className={`mx-auto mt-5 inline-flex w-fit items-center gap-2 text-sm font-semibold text-primary transition-colors hover:text-primary/75 lg:mx-0 ${focus}`}
            >
              Demander un devis ou un audit <ArrowRight size={15} />
            </Link>
            <div className="mt-8 flex flex-col items-center gap-3 lg:flex-row lg:gap-4">
              <span className="text-xs font-medium text-muted-foreground">Suivez-nous sur</span>
              <nav
                aria-label="Réseaux sociaux Landry Net"
                className="flex items-center justify-center gap-2.5 text-muted-foreground"
              >
                <a
                  href={profile.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="LinkedIn"
                  title="LinkedIn"
                  data-testid="social-link-linkedin"
                  className={`grid h-10 w-10 place-items-center rounded-full border border-border bg-card transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary ${focus}`}
                >
                  <Linkedin size={16} aria-hidden="true" />
                </a>
                <a
                  href={profile.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="GitHub"
                  title="GitHub"
                  data-testid="social-link-github"
                  className={`grid h-10 w-10 place-items-center rounded-full border border-border bg-card transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary ${focus}`}
                >
                  <Github size={16} aria-hidden="true" />
                </a>
                <a
                  href={profile.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="YouTube"
                  title="YouTube"
                  data-testid="social-link-youtube"
                  className={`grid h-10 w-10 place-items-center rounded-full border border-border bg-card transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary ${focus}`}
                >
                  <Youtube size={16} aria-hidden="true" />
                </a>
                <a
                  href={profile.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  title="Facebook"
                  data-testid="social-link-facebook"
                  className={`grid h-10 w-10 place-items-center rounded-full border border-border bg-card font-semibold transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary ${focus}`}
                >
                  <span aria-hidden="true">f</span>
                </a>
                <a
                  href={profile.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="X"
                  title="X"
                  data-testid="social-link-x"
                  className={`grid h-10 w-10 place-items-center rounded-full border border-border bg-card text-sm font-semibold transition-colors hover:border-primary/30 hover:bg-primary/5 hover:text-primary ${focus}`}
                >
                  <span aria-hidden="true">𝕏</span>
                </a>
              </nav>
            </div>
          </div>
          <div className="relative mx-auto hidden aspect-[1.1/1] w-full max-w-[430px] lg:block" aria-hidden="true">
            <div className="absolute inset-[8%] rounded-full border border-primary/10 bg-gradient-to-br from-primary/10 via-background to-secondary/60" />
            <div className="absolute inset-[20%] rounded-full border border-dashed border-primary/15" />
            <svg viewBox="0 0 420 380" className="absolute inset-0 h-full w-full text-primary/25">
              <path d="M210 190 76 72M210 190l134-82M210 190v135" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="5 7" />
              <circle cx="76" cy="72" r="4" fill="currentColor" />
              <circle cx="344" cy="108" r="4" fill="currentColor" />
              <circle cx="210" cy="325" r="4" fill="currentColor" />
            </svg>
            <div className="absolute left-1/2 top-1/2 z-10 grid h-28 w-28 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[2rem] bg-gradient-primary text-primary-foreground shadow-glow ring-8 ring-primary/5">
              <Network size={44} strokeWidth={1.6} />
            </div>
            {heroHighlights.map(({ label, title, icon: Icon, position }) => (
              <div
                key={label}
                className={`absolute z-20 flex w-[190px] items-center gap-3 rounded-2xl border border-border/80 bg-card/95 p-3.5 shadow-card backdrop-blur-sm ${position}`}
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon size={19} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{label}</span>
                  <span className="mt-0.5 block text-sm font-semibold leading-snug text-foreground">{title}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
