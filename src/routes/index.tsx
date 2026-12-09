import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/portfolio/Header";
import { Footer } from "@/components/portfolio/Footer";
import { SectionRenderer } from "@/components/sections/SectionRenderer";
import { projectsQuery } from "@/lib/content.queries";
import {
  homeSectionsQuery,
  servicesQuery,
} from "@/lib/site-modules.queries";
import { absoluteUrl } from "@/lib/siteConfig";
import {
  buildPersonSchema,
  buildProfessionalServiceSchema,
  buildSeoMeta,
  buildWebSiteSchema,
} from "@/lib/seo";

const TITLE = "Landry Net | Systèmes, réseaux, cybersécurité & solutions web";
const DESC =
  "Landry Net accompagne les organisations à Lubumbashi et à distance : administration systèmes et réseaux, cybersécurité, développement web et maintenance.";
const KEYWORDS =
  "Landry Net, administrateur systèmes, réseaux, développeur web, Lubumbashi, RDC, cybersécurité, applications web, infrastructures informatiques";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: buildSeoMeta({
      title: TITLE,
      description: DESC,
      path: "/",
      keywords: KEYWORDS,
    }),
    links: [{ rel: "canonical", href: absoluteUrl("/") }],
    scripts: [
      { type: "application/ld+json", children: JSON.stringify(buildPersonSchema()) },
      { type: "application/ld+json", children: JSON.stringify(buildWebSiteSchema()) },
      { type: "application/ld+json", children: JSON.stringify(buildProfessionalServiceSchema()) },
    ],
  }),
  loader: ({ context }) => {
    const task = Promise.all([
      context.queryClient.prefetchQuery(homeSectionsQuery),
      context.queryClient.prefetchQuery(servicesQuery),
      context.queryClient.prefetchQuery(projectsQuery),
    ]);
    return typeof window === "undefined" ? task : undefined;
  },
  component: Index,
});

function Index() {
  return (
    <div id="top" className="bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Aller au contenu
      </a>
      <Header />
      <main id="main">
        <SectionRenderer />
      </main>
      <Footer />
    </div>
  );
}

export default Index;
