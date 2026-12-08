import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, Code2, Globe, Network, Server, ShieldCheck, Wrench } from "lucide-react";
import { Reveal, SectionHeading } from "@/components/portfolio/Reveal";
import { servicesQuery } from "@/lib/site-modules.queries";
import type { ServiceIconKey } from "@/config/modules";

const iconMap: Record<ServiceIconKey, typeof Network> = {
  network: Network,
  shield: ShieldCheck,
  code: Code2,
  server: Server,
  wrench: Wrench,
  globe: Globe,
};

export function ServicesSection({ showAllCta = true }: { showAllCta?: boolean }) {
  const { data: services = [] } = useQuery(servicesQuery);

  return (
    <section id="services" className="scroll-mt-24 border-b border-border bg-muted/30 py-16 md:py-20">
      <div className="mx-auto w-full max-w-6xl px-5 md:px-8">
        <Reveal>
          <SectionHeading
            eyebrow="Nos services"
            title="Du réseau à l’application,"
            accent="une offre complète."
            description="Nous intervenons sur les fondations numériques des organisations pour concevoir des solutions fiables, sécurisées et pérennes."
          />
        </Reveal>

        <div className="grid gap-5 md:grid-cols-3">
          {services.map((service, index) => {
            const Icon = iconMap[service.icon] ?? Network;
            return (
              <Reveal key={service.id} delay={index * 100}>
                <article className="pillar-card flex h-full flex-col rounded-[28px] border border-border/70 bg-card p-7 shadow-xs sm:p-8">
                  <div className="flex items-center justify-between gap-3">
                    <div className="grid h-11 w-11 place-items-center rounded-2xl bg-primary/10 text-primary">
                      <Icon size={20} />
                    </div>
                    <span className="rounded-full border border-border bg-muted/60 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {service.tag}
                    </span>
                  </div>
                  <h3 className="mt-5 font-serif text-2xl font-medium text-foreground">{service.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{service.description}</p>

                  {service.deliverables.length > 0 && (
                    <ul className="mt-5 space-y-2 border-t border-border/60 pt-4 text-xs text-muted-foreground">
                      {service.deliverables.slice(0, 3).map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-primary" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <Link
                    to="/contact"
                    search={{ service: service.slug }}
                    className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-semibold text-primary hover:underline"
                  >
                    {service.ctaLabel || "Demander un devis"} <ArrowRight size={14} />
                  </Link>
                </article>
              </Reveal>
            );
          })}
        </div>

        {showAllCta && (
          <div className="mt-9 text-center">
            <Link
              to="/services"
              className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-card px-6 py-3 text-sm font-semibold text-primary transition-colors hover:bg-primary/5"
            >
              Explorer tous nos services <ArrowRight size={15} />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
