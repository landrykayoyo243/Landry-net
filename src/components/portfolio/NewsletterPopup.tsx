import { useEffect, useState, type FormEvent } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { CheckCircle2, X } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";

const DISMISSED_KEY = "landrynet_newsletter_dismissed_at";
const SUBSCRIBED_KEY = "landrynet_newsletter_subscribed";
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const schema = z.object({
  name: z.string().trim().max(100).optional(),
  email: z.string().trim().email("Adresse e-mail invalide.").max(255),
});

const EXCLUDED_PREFIXES = ["/admin", "/desabonnement", "/connexion-requise", "/acces-refuse"];

export function NewsletterPopup() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isExcluded = EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isExcluded || typeof window === "undefined") return;

    try {
      if (localStorage.getItem(SUBSCRIBED_KEY) === "true") return;
      const dismissedRaw = localStorage.getItem(DISMISSED_KEY);
      if (dismissedRaw) {
        const elapsed = Date.now() - Number(dismissedRaw);
        if (!Number.isNaN(elapsed) && elapsed < DISMISS_TTL_MS) return;
      }
    } catch {
      // Ignore storage errors
    }

    let triggered = false;
    const show = () => {
      if (triggered) return;
      triggered = true;
      setMounted(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setVisible(true));
      });
    };

    const timer = window.setTimeout(show, 4500);
    const onScroll = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollable > 0 && window.scrollY / scrollable >= 0.25) {
        show();
        window.removeEventListener("scroll", onScroll);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [isExcluded]);

  if (isExcluded || !mounted) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      // Ignore
    }
    window.setTimeout(() => setMounted(false), 350);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (status === "loading") return;

    const parsed = schema.safeParse({ name: name || undefined, email });
    if (!parsed.success) {
      setStatus("error");
      setMessage(parsed.error.issues[0]?.message || "Adresse e-mail invalide.");
      return;
    }

    try {
      setStatus("loading");
      setMessage(null);
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Impossible de finaliser l'inscription.");

      setStatus("done");
      setMessage(data.message || "Inscription confirmée !");
      try {
        localStorage.setItem(SUBSCRIBED_KEY, "true");
      } catch {
        // Ignore
      }
      window.setTimeout(() => {
        setVisible(false);
        window.setTimeout(() => setMounted(false), 350);
      }, 2800);
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Erreur réseau.");
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Inscription à la newsletter Landry Net"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:block sm:px-0"
    >
      <div
        className={`pointer-events-auto relative w-full max-w-[440px] sm:max-w-[460px] overflow-hidden rounded-[28px] border border-border/80 border-t-4 border-t-primary bg-card p-7 shadow-2xl transition-all duration-500 ease-out sm:p-8 ${
          visible ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
        }`}
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="Fermer"
          className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
        >
          <X size={18} />
        </button>

        <div className="text-center">
          <h2 className="mx-auto max-w-[18ch] font-serif text-xl font-normal leading-snug tracking-tight text-foreground sm:text-2xl">
            1 newsletter Systèmes, Réseaux &amp; Web.
          </h2>
          <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            Nos analyses terrain, bonnes pratiques de sécurité et actualités de Landry Net directement par e-mail.
          </p>
        </div>

        {status === "done" ? (
          <div className="mt-5 flex items-center justify-center gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 size={17} className="shrink-0" />
            <span>{message}</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-2.5">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Prénom"
              aria-label="Prénom"
              className="h-11 w-full rounded-xl border border-border/70 bg-muted/60 px-4 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-primary focus:bg-background focus:outline-none focus:ring-2 focus:ring-primary/25"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Adresse e-mail"
              aria-label="Adresse e-mail"
              className="h-11 w-full rounded-xl border border-border/70 bg-muted/60 px-4 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-primary focus:bg-background focus:outline-none focus:ring-2 focus:ring-primary/25"
            />

            {status === "error" && message && (
              <p role="alert" className="text-center text-xs font-medium text-destructive">
                {message}
              </p>
            )}

            <Button
              type="submit"
              disabled={status === "loading"}
              className="mt-1 h-11 w-full rounded-full bg-gradient-primary text-xs font-bold uppercase tracking-wider text-primary-foreground shadow-sm transition hover:brightness-110"
            >
              {status === "loading" ? "Inscription..." : "Je m'abonne"}
            </Button>

            <p className="pt-1 text-center text-[11px] text-muted-foreground">
              Offert, sans spam.{" "}
              <Link to="/desabonnement" className="hover:underline">
                Désinscription en un clic.
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
