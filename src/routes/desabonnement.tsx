import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, CheckCircle2, MailX, RotateCcw } from "lucide-react";
import { Header } from "@/components/portfolio/Header";
import { Footer } from "@/components/portfolio/Footer";
import { LandrySignature } from "@/components/LandrySignature";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/desabonnement")({
  validateSearch: (search: Record<string, unknown>): { token?: string; email?: string } => ({
    ...(typeof search["token"] === "string" ? { token: search["token"] } : {}),
    ...(typeof search["email"] === "string" ? { email: search["email"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Désabonnement Newsletter | Landry Net" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: DesabonnementPage,
});

function DesabonnementPage() {
  const { token, email: searchEmail } = Route.useSearch();
  const [emailInput, setEmailInput] = useState(searchEmail ?? "");
  const [status, setStatus] = useState<"idle" | "loading" | "unsubscribed" | "resubscribed" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [resolvedEmail, setResolvedEmail] = useState<string | undefined>(searchEmail);

  const runAction = async (action: "unsubscribe" | "resubscribe", payload: { token?: string; email?: string }) => {
    try {
      setStatus("loading");
      setMessage(null);
      const res = await fetch("/api/newsletter/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, action }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
        email?: string;
      };
      if (!res.ok) throw new Error(data.error || "Impossible de traiter votre demande.");
      if (data.email) setResolvedEmail(data.email);
      setStatus(action === "resubscribe" ? "resubscribed" : "unsubscribed");
      setMessage(data.message ?? null);
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Erreur lors de l'opération.");
    }
  };

  useEffect(() => {
    if (token) {
      void runAction("unsubscribe", { token });
    } else if (searchEmail) {
      void runAction("unsubscribe", { email: searchEmail });
    }
  }, [token, searchEmail]);

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    void runAction("unsubscribe", { email: emailInput.trim() });
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Header />
      <main className="flex-1 pt-24 pb-20 sm:pt-28">
        <div className="mx-auto w-full max-w-xl px-5 md:px-8">
          <Link
            to="/"
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
          >
            <ArrowLeft size={14} /> Retour à l&apos;accueil
          </Link>

          <div className="rounded-[28px] border border-border/80 bg-card p-7 shadow-card sm:p-10">
            <div className="text-center">
              <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
                {status === "resubscribed" ? <CheckCircle2 size={24} /> : <MailX size={24} />}
              </div>
              <h1 className="font-serif text-2xl font-normal tracking-tight text-foreground sm:text-3xl">
                {status === "unsubscribed"
                  ? "Désabonnement confirmé"
                  : status === "resubscribed"
                  ? "Abonnement réactivé"
                  : "Se désabonner de la newsletter"}
              </h1>
            </div>

            {status === "loading" && (
              <p className="mt-6 text-center text-sm text-muted-foreground">Traitement en cours…</p>
            )}

            {status === "unsubscribed" && (
              <div className="mt-6 space-y-5 text-center">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {resolvedEmail ? (
                    <>
                      L&apos;adresse <strong className="text-foreground">{resolvedEmail}</strong> ne recevra plus nos emails de newsletter.
                    </>
                  ) : (
                    message || "Vous ne recevrez plus nos emails."
                  )}
                </p>
                <div className="rounded-2xl border border-border bg-muted/30 p-4">
                  <p className="text-xs text-muted-foreground">Vous avez cliqué par erreur ?</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      void runAction("resubscribe", {
                        ...(token ? { token } : {}),
                        ...(resolvedEmail ? { email: resolvedEmail } : {}),
                      })
                    }
                    className="mt-2.5 gap-1.5 rounded-full"
                  >
                    <RotateCcw size={14} /> Me réabonner
                  </Button>
                </div>
              </div>
            )}

            {status === "resubscribed" && (
              <div className="mt-6 space-y-4 text-center">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Merci ! Votre inscription à la newsletter Landry Net est de nouveau active.
                </p>
                <Button asChild className="rounded-full bg-gradient-primary">
                  <Link to="/blog">Découvrir les derniers articles</Link>
                </Button>
              </div>
            )}

            {(status === "idle" || status === "error") && (
              <form onSubmit={handleManualSubmit} className="mt-6 space-y-4">
                <p className="text-center text-sm text-muted-foreground">
                  Saisissez votre adresse email pour vous désabonner immédiatement de la newsletter Landry Net.
                </p>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="votre.email@exemple.com"
                  className="h-11 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                {status === "error" && message && (
                  <p role="alert" className="text-center text-xs font-medium text-destructive">
                    {message}
                  </p>
                )}
                <Button type="submit" className="w-full rounded-xl bg-gradient-primary">
                  Confirmer le désabonnement
                </Button>
              </form>
            )}

            <div className="mt-8 border-t border-border/60 pt-4">
              <LandrySignature size="sm" />
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
