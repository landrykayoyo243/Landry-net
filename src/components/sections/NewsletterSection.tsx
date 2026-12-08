import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Mail, Send } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";

const schema = z.object({
  email: z.string().trim().email("Veuillez saisir une adresse email valide.").max(255),
  name: z.string().trim().max(100).optional(),
});

export function NewsletterSection() {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (status === "loading") return;

    const parsed = schema.safeParse({ email, name: name || undefined });
    if (!parsed.success) {
      setStatus("error");
      setMessage(parsed.error.issues[0]?.message || "Adresse email invalide.");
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
      if (!res.ok) {
        throw new Error(data.error || "Impossible de valider l'inscription.");
      }
      setStatus("done");
      setMessage(data.message || "Inscription confirmée !");
      setEmail("");
      setName("");
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Erreur réseau.");
    }
  };

  return (
    <section id="newsletter" className="scroll-mt-24 border-b border-border bg-muted/30 py-14 md:py-16">
      <div className="mx-auto w-full max-w-4xl px-5 md:px-8">
        <div className="rounded-[28px] border border-border/80 bg-card p-7 shadow-card sm:p-10">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Mail size={22} />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Newsletter</p>
            <h2 className="mt-2 font-serif text-2xl font-normal tracking-tight text-foreground sm:text-3xl">
              Restez informé de nos{" "}
              <span className="italic text-primary">conseils &amp; nouveautés.</span>
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Recevez directement par email nos retours d&apos;expérience en réseaux, cybersécurité et développement web. Zéro spam, désabonnement en un clic.
            </p>
          </div>

          {status === "done" ? (
            <div className="mx-auto mt-7 flex max-w-lg items-center justify-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm font-medium text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 size={18} className="shrink-0" />
              <span>{message}</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="mx-auto mt-7 max-w-2xl space-y-3">
              <div className="grid gap-3 sm:grid-cols-[0.8fr_1.2fr_auto]">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Prénom (optionnel)"
                  aria-label="Votre prénom"
                  className="h-11 rounded-xl border border-border bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="votre.email@exemple.com"
                  aria-label="Votre adresse email"
                  className="h-11 rounded-xl border border-border bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                <Button
                  type="submit"
                  disabled={status === "loading"}
                  className="h-11 rounded-xl bg-gradient-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm hover:brightness-110"
                >
                  <Send size={15} />
                  <span>{status === "loading" ? "Envoi..." : "S'abonner"}</span>
                </Button>
              </div>

              {status === "error" && message && (
                <p role="alert" className="text-center text-xs font-medium text-destructive">
                  {message}
                </p>
              )}

              <p className="text-center text-[11px] text-muted-foreground">
                En vous inscrivant, vous acceptez notre{" "}
                <Link to="/confidentialite" className="text-primary hover:underline">
                  politique de confidentialité
                </Link>
                .
              </p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
