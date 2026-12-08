import { AnimatedStats } from "@/components/portfolio/AnimatedStats";
import { Reveal } from "@/components/portfolio/Reveal";

export function StatsSection() {
  return (
    <section className="border-b border-border bg-background py-10 sm:py-14">
      <div className="mx-auto w-full max-w-5xl px-5 md:px-8">
        <Reveal className="mb-7 text-center sm:mb-9">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Repères concrets</p>
          <h2 className="mt-2 font-serif text-balance text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
            L’expertise en quelques chiffres
          </h2>
        </Reveal>
        <Reveal>
          <AnimatedStats />
        </Reveal>
      </div>
    </section>
  );
}
