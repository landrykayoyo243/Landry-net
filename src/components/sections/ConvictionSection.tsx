import { Reveal } from "@/components/portfolio/Reveal";
import { conviction } from "@/content/portfolio";

export function ConvictionSection() {
  return (
    <section className="relative overflow-hidden border-b border-border bg-card py-12 md:py-16">
      <div className="mx-auto w-full max-w-6xl px-5 text-center md:px-8">
        <Reveal className="mx-auto max-w-3xl">
          <blockquote className="text-balance font-serif text-lg font-normal leading-relaxed text-foreground sm:text-xl md:text-2xl">
            « {conviction.text}{" "}
            <span className="font-serif font-medium italic text-primary">{conviction.highlight}</span> »
          </blockquote>
          <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-muted-foreground/70">
            Philosophie & exigence de conception
          </p>
        </Reveal>
      </div>
    </section>
  );
}
