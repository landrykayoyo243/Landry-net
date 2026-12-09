import { heroSection, profile, testimonials as defaultTestimonials } from "@/content/portfolio";

export type HomeSectionId =
  | "hero"
  | "conviction"
  | "stats"
  | "services"
  | "about"
  | "projects"
  | "testimonials"
  | "process"
  | "faq"
  | "newsletter"
  | "contact";

export interface HomeSectionConfig {
  id: HomeSectionId;
  label: string;
  description: string;
  enabled: boolean;
  sort_order: number;
}

export const DEFAULT_HOME_SECTIONS: HomeSectionConfig[] = [
  { id: "hero", label: "Bannière principale (Hero)", description: "Accroche principale, proposition de valeur et boutons d'action.", enabled: true, sort_order: 0 },
  { id: "conviction", label: "Bandeau conviction", description: "Citation éditoriale et exigence de conception.", enabled: true, sort_order: 1 },
  { id: "stats", label: "Chiffres clés", description: "Indicateurs d'expérience et de fiabilité.", enabled: true, sort_order: 2 },
  { id: "services", label: "Services & Offres", description: "Présentation des domaines d'intervention.", enabled: true, sort_order: 3 },
  { id: "about", label: "À propos", description: "Présentation de Landry Net et de son approche.", enabled: true, sort_order: 4 },
  { id: "projects", label: "Réalisations", description: "Sélection des projets mis en avant.", enabled: true, sort_order: 5 },
  { id: "testimonials", label: "Témoignages clients", description: "Avis et retours d'expérience clients.", enabled: true, sort_order: 6 },
  { id: "process", label: "Notre méthode (4 étapes)", description: "Présentation structurée du déroulement d'un projet.", enabled: true, sort_order: 7 },
  { id: "faq", label: "Questions fréquentes (FAQ)", description: "Réponses aux questions courantes avant prise de contact.", enabled: true, sort_order: 8 },
  { id: "newsletter", label: "Newsletter (bloc fixe)", description: "Formulaire d'inscription fixe (le pop-up flottant reste actif).", enabled: false, sort_order: 9 },
  { id: "contact", label: "Formulaire de contact", description: "Prise de contact et demande de devis.", enabled: true, sort_order: 10 },
];

export type ServiceIconKey = "network" | "shield" | "code" | "server" | "wrench" | "globe";

export interface ServiceItem {
  id: string;
  slug: string;
  tag: string;
  title: string;
  description: string;
  deliverables: string[];
  icon: ServiceIconKey;
  ctaLabel: string;
  published: boolean;
  sort_order: number;
}

export const DEFAULT_SERVICES: ServiceItem[] = [
  {
    id: "srv-reseaux",
    slug: "systemes-et-reseaux",
    tag: "Infrastructures",
    title: "Systèmes & Réseaux",
    description:
      "Conception, déploiement et maintenance d'infrastructures informatiques résilientes : serveurs Linux & Windows, virtualisation et routage Cisco.",
    deliverables: [
      "Architecture & câblage LAN / VLAN",
      "Administration Windows Server & Linux",
      "Virtualisation & haute disponibilité",
      "Supervision et maintenance préventive",
    ],
    icon: "network",
    ctaLabel: "Demander un audit réseau",
    published: true,
    sort_order: 0,
  },
  {
    id: "srv-cyber",
    slug: "cybersecurite-et-donnees",
    tag: "Protection",
    title: "Cybersécurité & Données",
    description:
      "Politiques strictes de contrôle d'accès, segmentation réseau, sauvegardes automatisées et stratégies de reprise après sinistre.",
    deliverables: [
      "Audit de sécurité & durcissement",
      "Pare-feu, VPN & segmentation",
      "Sauvegardes automatisées 3-2-1",
      "Plan de reprise d'activité (PRA)",
    ],
    icon: "shield",
    ctaLabel: "Sécuriser mon système",
    published: true,
    sort_order: 1,
  },
  {
    id: "srv-web",
    slug: "developpement-web",
    tag: "Ingénierie",
    title: "Développement Web & Outils",
    description:
      "Création de sites web professionnels, plateformes métier et bases de données structurées pour automatiser vos opérations.",
    deliverables: [
      "Sites vitrines & plateformes sur mesure",
      "Applications web & tableaux de bord",
      "Modélisation de bases de données",
      "Mise en ligne, SEO & maintenance",
    ],
    icon: "code",
    ctaLabel: "Lancer un projet web",
    published: true,
    sort_order: 2,
  },
];

export interface TestimonialItem {
  id: string;
  name: string;
  role: string;
  quote: string;
  published: boolean;
  sort_order: number;
}

export const DEFAULT_TESTIMONIALS: TestimonialItem[] = defaultTestimonials.map((t, i) => ({
  id: `testi-${i + 1}`,
  name: t.name,
  role: t.role,
  quote: t.quote,
  published: true,
  sort_order: i,
}));

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  published: boolean;
  sort_order: number;
}

export const DEFAULT_FAQ: FaqItem[] = [
  {
    id: "faq-1",
    question: "Quels types d'organisations accompagnez-vous ?",
    answer:
      "Nous accompagnons les PME, institutions, cabinets, commerces et porteurs de projets à Lubumbashi et à distance pour leurs infrastructures réseau, la sécurisation de leurs données et la création d'applications web.",
    published: true,
    sort_order: 0,
  },
  {
    id: "faq-2",
    question: "Comment se déroule une demande de devis ou d'intervention ?",
    answer:
      "Après votre prise de contact via le formulaire ou WhatsApp, nous planifions un échange rapide pour qualifier votre besoin technique, puis vous recevez une proposition claire avec périmètre, délais et estimation.",
    published: true,
    sort_order: 1,
  },
  {
    id: "faq-3",
    question: "Proposez-vous un suivi et une maintenance après la mise en ligne ?",
    answer:
      "Oui. Chaque infrastructure déployée ou application livrée peut inclure un contrat de maintenance, des sauvegardes supervisées et un support technique réactif.",
    published: true,
    sort_order: 2,
  },
  {
    id: "faq-4",
    question: "Intervenez-vous uniquement à Lubumbashi ?",
    answer:
      "Les interventions physiques (câblage, serveurs, postes) ont lieu principalement à Lubumbashi et en RDC, tandis que le développement web, l'audit et l'administration à distance sont assurés partout.",
    published: true,
    sort_order: 3,
  },
];

export interface SiteIdentity {
  brandName: string;
  tagline: string;
  heroBadge: string;
  heroTitleLead: string;
  heroTitleAccent: string;
  heroDescription: string;
  heroCtaPrimary: string;
  heroCtaSecondary: string;
  availabilityBadge: string;
  email: string;
  phone: string;
  whatsappNumber: string;
  location: string;
}

export const DEFAULT_SITE_IDENTITY: SiteIdentity = {
  brandName: "Landry Net",
  tagline: profile.tagline,
  heroBadge: heroSection.badge,
  heroTitleLead: heroSection.titleLead,
  heroTitleAccent: heroSection.titleAccent,
  heroDescription: heroSection.description,
  heroCtaPrimary: "Découvrir nos services",
  heroCtaSecondary: "Voir les réalisations",
  availabilityBadge: "Disponible pour vos projets & infrastructures",
  email: profile.email,
  phone: profile.phone,
  whatsappNumber: profile.whatsappNumber,
  location: profile.location,
};
