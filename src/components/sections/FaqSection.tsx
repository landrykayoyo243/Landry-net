import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Reveal, SectionHeading } from "@/components/portfolio/Reveal";
import { DEFAULT_FAQ } from "@/config/modules";

export function FaqSection() {
  const items = DEFAULT_FAQ.filter((f) => f.published);
  if (items.length === 0) return null;

  return (
    <section id="faq" className="scroll-mt-24 border-b border-border bg-background py-16 md:py-20">
      <div className="mx-auto w-full max-w-4xl px-5 md:px-8">
        <Reveal>
          <SectionHeading
            eyebrow="Questions fréquentes"
            title="Tout savoir avant de"
            accent="démarrer un projet."
            description="Réponses aux questions les plus courantes sur nos prestations, délais et modalités d'intervention."
          />
        </Reveal>

        <Reveal>
          <Accordion type="single" collapsible className="space-y-3">
            {items.map((item) => (
              <AccordionItem
                key={item.id}
                value={item.id}
                className="rounded-2xl border border-border/80 bg-card px-5 sm:px-6"
              >
                <AccordionTrigger className="py-4 text-left font-serif text-base font-medium text-foreground hover:no-underline sm:text-lg">
                  {item.question}
                </AccordionTrigger>
                <AccordionContent className="pb-5 text-sm leading-relaxed text-muted-foreground">
                  {item.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
      </div>
    </section>
  );
}
