import { useQuery } from "@tanstack/react-query";
import { homeSectionsQuery } from "@/lib/site-modules.queries";
import type { HomeSectionId } from "@/config/modules";
import { HeroSection } from "./HeroSection";
import { ConvictionSection } from "./ConvictionSection";
import { StatsSection } from "./StatsSection";
import { ServicesSection } from "./ServicesSection";
import { AboutSection } from "./AboutSection";
import { ProjectsSection } from "./ProjectsSection";
import { TestimonialsSection } from "./TestimonialsSection";
import { ProcessSection } from "./ProcessSection";
import { FaqSection } from "./FaqSection";
import { NewsletterSection } from "./NewsletterSection";
import { ContactSection } from "./ContactSection";
import type { ComponentType } from "react";

const SECTION_REGISTRY: Record<HomeSectionId, ComponentType> = {
  hero: HeroSection,
  conviction: ConvictionSection,
  stats: StatsSection,
  services: ServicesSection,
  about: AboutSection,
  projects: ProjectsSection,
  testimonials: TestimonialsSection,
  process: ProcessSection,
  faq: FaqSection,
  newsletter: NewsletterSection,
  contact: ContactSection,
};

export function SectionRenderer() {
  const { data: sections = [] } = useQuery(homeSectionsQuery);

  return (
    <>
      {sections
        .filter((s) => s.enabled !== false)
        .map((s) => {
          const Component = SECTION_REGISTRY[s.id];
          if (!Component) return null;
          return <Component key={s.id} />;
        })}
    </>
  );
}
