import { createFileRoute } from "@tanstack/react-router";
import { Header } from "@/components/portfolio/Header";
import { Footer } from "@/components/portfolio/Footer";
import { SectionRenderer } from "@/components/sections/SectionRenderer";
import { projectsQuery } from "@/lib/content.queries";
import {
  homeSectionsQuery,
  servicesQuery,
} from "@/lib/site-modules.queries";
import { shareImage } from "@/content/portfolio";
import { absoluteUrl } from "@/lib/siteConfig";
import { buildPersonSchema, buildWebSiteSchema } from "@/lib/seo";

const TITLE = "Landry Net | Systèmes, réseaux, cybersécurité & solutions web";
const DESC =
  "Landry Net accompagne les organisations à Lubumbashi et à distance : administration systèmes et réseaux, cybersécurité, développement web et maintenance.";
const KEYWORDS =
  "Landry Net, administrateur systèmes, réseaux, développeur web, Lubumbashi, RDC, cybersécurité, applications web, infrastructures informatiques";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { name: "keywords", content: KEYWORDS },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: absoluteUrl("/") },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: shareImage.url },
      { property: "og:image:secure_url", content: shareImage.url },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: String(shareImage.width) },
      { property: "og:image:height", content: String(shareImage.height) },
      { property: "og:image:alt", content: shareImage.alt },
      { name: "twitter:image", content: shareImage.url },
      { name: "twitter:image:alt", content: shareImage.alt },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESC },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/") }],
    scripts: [
      { type: "application/ld+json", children: JSON.stringify(buildPersonSchema()) },
      { type: "application/ld+json", children: JSON.stringify(buildWebSiteSchema()) },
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
