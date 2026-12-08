import { Quote } from "lucide-react";
import { Reveal, SectionHeading } from "@/components/portfolio/Reveal";
import { DEFAULT_TESTIMONIALS } from "@/config/modules";

export function TestimonialsSection() {
  const items = DEFAULT_TESTIMONIALS.filter((t) => t.published);
  if (items.length === 0) return null;

  return (
    <section id="temoignages" className="scroll-mt-24 border-b border-border bg-muted/30 py-16 md:py-20">
      <div className="mx-auto w-full max-w-6xl px-5 md:px-8">
        <Reveal>
          <SectionHeading
            eyebrow="Retours clients"
            title="La confiance construite"
            accent="sur le terrain."
            description="Ce que disent nos clients, partenaires et collaborateurs techniques."
          />
        </Reveal>

        <div className="grid gap-5 md:grid-cols-3">
          {items.map((item) => (
            <Reveal key={item.id}>
              <figure className="flex h-full flex-col justify-between rounded-[28px] border border-border/70 bg-card p-7 shadow-xs">
                <div>
                  <div className="mb-4 grid h-10 w-10 place-items-center rounded-2xl bg-primary/10 text-primary">
                    <Quote size={18} />
                  </div>
                  <blockquote className="text-sm leading-relaxed text-muted-foreground">
                    « {item.quote} »
                  </blockquote>
                </div>
                <figcaption className="mt-6 border-t border-border/60 pt-4">
                  <p className="text-sm font-semibold text-foreground">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{item.role}</p>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
