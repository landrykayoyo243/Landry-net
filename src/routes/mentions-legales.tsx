import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Header } from "@/components/portfolio/Header";
import { Footer } from "@/components/portfolio/Footer";
import { LandrySignature } from "@/components/LandrySignature";
import { profile, shareImage } from "@/content/portfolio";
import { absoluteUrl } from "@/lib/siteConfig";

export const Route = createFileRoute("/mentions-legales")({
  head: () => ({
    meta: [
      { title: "Mentions légales | Landry Net" },
      { name: "description", content: "Mentions légales et informations éditoriales du site Landry Net." },
      { property: "og:image", content: shareImage.url },
      { name: "twitter:image", content: shareImage.url },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/mentions-legales") }],
  }),
  component: MentionsLegalesPage,
});

function MentionsLegalesPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Header />
      <main className="flex-1 pt-24 pb-20 sm:pt-28">
        <div className="mx-auto w-full max-w-4xl px-5 md:px-8">
          <Link
            to="/"
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
          >
            <ArrowLeft size={14} /> Retour à l&apos;accueil
          </Link>

          <h1 className="font-serif text-3xl font-normal tracking-tight sm:text-4xl">Mentions légales</h1>

          <div className="mt-8 space-y-6 rounded-[28px] border border-border/80 bg-card p-6 shadow-xs sm:p-8 text-sm leading-relaxed text-muted-foreground sm:text-base">
            <section className="space-y-2">
              <h2 className="font-serif text-xl font-medium text-foreground">1. Éditeur du site</h2>
              <p>
                Le présent site est édité par <strong>Landry Net</strong> ({profile.fullName}), basé à {profile.location}.
              </p>
              <p>
                Email :{" "}
                <a href={`mailto:${profile.email}`} className="text-primary hover:underline">
                  {profile.email}
                </a>{" "}
                · Téléphone : {profile.phone}
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-serif text-xl font-medium text-foreground">2. Propriété intellectuelle</h2>
              <p>
                L&apos;ensemble des contenus présents sur ce site (textes, visuels, architectures, code et logos) est la propriété de Landry Net ou utilisé avec autorisation. Toute reproduction sans accord préalable est interdite.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-serif text-xl font-medium text-foreground">3. Responsabilité</h2>
              <p>
                Les informations publiées sur ce site sont fournies à titre indicatif et peuvent être mises à jour à tout moment.
              </p>
            </section>

            <div className="border-t border-border/60 pt-4">
              <LandrySignature size="md" />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
