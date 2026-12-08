import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/portfolio/Reveal";
import { about } from "@/content/portfolio";

const photo = {
  webp: "/landry-a-propos.webp",
  fallback: "/landry-a-propos.jpg",
};

export function AboutSection() {
  return (
    <section id="apropos" className="scroll-mt-24 border-b border-border bg-background py-16 md:py-20">
      <div className="mx-auto w-full max-w-6xl px-5 md:px-8">
        <Reveal>
          <div className="grid items-center gap-9 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] md:gap-14 lg:gap-16">
            <div className="relative mx-auto w-full max-w-[260px] sm:max-w-[320px] md:max-w-none">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] border border-border/80 bg-muted shadow-card">
                <picture>
                  <source srcSet={photo.webp} type="image/webp" />
                  <img
                    src={photo.fallback}
                    alt="Landry Net — Administration systèmes, réseaux et développement web à Lubumbashi"
                    width={800}
                    height={1000}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-[55%_18%]"
                  />
                </picture>
              </div>
            </div>
            <div className="mx-auto w-full max-w-2xl md:mx-0">
              <div className="mb-5 inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                <span className="h-px w-7 bg-primary" aria-hidden />
                À propos de Landry Net
              </div>
              <h2 className="max-w-[22ch] font-serif text-balance text-3xl font-medium leading-tight tracking-tight sm:text-4xl">
                Une expertise entre systèmes, réseaux et développement web.
              </h2>
              <div className="mt-6 space-y-4 text-pretty leading-[1.8] text-muted-foreground">
                {about.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
              <Link
                to="/a-propos"
                className="mt-7 inline-flex items-center gap-2 rounded-full border border-primary/20 px-5 py-3 text-sm font-semibold text-primary transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Découvrir notre approche <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
