import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Header } from "@/components/portfolio/Header";
import { Footer } from "@/components/portfolio/Footer";
import { LandrySignature } from "@/components/LandrySignature";
import { profile, shareImage } from "@/content/portfolio";
import { absoluteUrl } from "@/lib/siteConfig";

export const Route = createFileRoute("/confidentialite")({
  head: () => ({
    meta: [
      { title: "Politique de confidentialité | Landry Net" },
      { name: "description", content: "Politique de confidentialité et gestion des données personnelles sur Landry Net." },
      { property: "og:image", content: shareImage.url },
      { name: "twitter:image", content: shareImage.url },
    ],
    links: [{ rel: "canonical", href: absoluteUrl("/confidentialite") }],
  }),
  component: ConfidentialitePage,
});

function ConfidentialitePage() {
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

          <h1 className="font-serif text-3xl font-normal tracking-tight sm:text-4xl">
            Politique de confidentialité
          </h1>

          <div className="mt-8 space-y-6 rounded-[28px] border border-border/80 bg-card p-6 shadow-xs sm:p-8 text-sm leading-relaxed text-muted-foreground sm:text-base">
            <section className="space-y-2">
              <h2 className="font-serif text-xl font-medium text-foreground">1. Données collectées</h2>
              <p>
                Les informations saisies dans le formulaire de contact (nom, adresse email, organisation, service souhaité et message) sont utilisées uniquement pour répondre à votre demande et établir un suivi commercial ou technique.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-serif text-xl font-medium text-foreground">2. Conservation et confidentialité</h2>
              <p>
                Vos données ne sont ni vendues ni cédées à des tiers. Elles sont conservées pendant la durée nécessaire au traitement de votre demande.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="font-serif text-xl font-medium text-foreground">3. Vos droits</h2>
              <p>
                Vous pouvez demander l&apos;accès, la rectification ou la suppression de vos données à tout moment en écrivant à{" "}
                <a href={`mailto:${profile.email}`} className="text-primary hover:underline">
                  {profile.email}
                </a>
                .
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
