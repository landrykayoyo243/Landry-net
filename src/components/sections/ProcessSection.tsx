import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Reveal, SectionHeading } from "@/components/portfolio/Reveal";

const STEPS = [
  {
    step: "01",
    title: "Audit & Diagnostic",
    description:
      "Analyse complète de votre infrastructure existante, de vos besoins métier et des points de vulnérabilité.",
  },
  {
    step: "02",
    title: "Architecture & Devis",
    description:
      "Proposition d'une solution claire, adaptée à votre budget, avec un calendrier d'exécution transparent.",
  },
  {
    step: "03",
    title: "Déploiement & Code",
    description:
      "Mise en place sécurisée de vos réseaux, serveurs ou applications web avec tests rigoureux avant livraison.",
  },
  {
    step: "04",
    title: "Suivi & Maintenance",
    description:
      "Accompagnement continu, sauvegardes supervisées et support technique réactif pour garantir la stabilité.",
  },
];

export function ProcessSection() {
  return (
    <section id="methode" className="scroll-mt-24 border-b border-border bg-card py-16 md:py-20">
      <div className="mx-auto w-full max-w-6xl px-5 md:px-8">
        <Reveal>
          <SectionHeading
            eyebrow="Notre méthode"
            title="Un processus clair,"
            accent="de l'audit à la mise en ligne."
            description="Chaque projet suit une démarche structurée pour garantir fiabilité, sécurité et respect des délais."
          />
        </Reveal>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((item) => (
            <div
              key={item.step}
              className="flex h-full flex-col rounded-[28px] border border-border/80 bg-background p-6 shadow-xs transition-all duration-300 hover:border-primary/40 hover:shadow-card"
            >
              <span className="inline-flex w-fit rounded-full bg-primary/10 px-3 py-1 font-mono text-xs font-bold text-primary">
                Étape {item.step}
              </span>
              <h3 className="mt-4 font-serif text-xl font-medium text-foreground">{item.title}</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
            </div>
          ))}
        </div>

        <div className="mt-9 text-center">
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 rounded-full bg-gradient-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:brightness-110"
          >
            Démarrer un projet <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </section>
  );
}
