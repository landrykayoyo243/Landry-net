import { Mail, MapPin, MessageSquare, Phone } from "lucide-react";
import { ContactForm } from "@/components/portfolio/ContactForm";
import { Reveal } from "@/components/portfolio/Reveal";
import { profile } from "@/content/portfolio";

export function ContactSection() {
  return (
    <section id="contact" className="scroll-mt-24 border-b border-border bg-background py-16 md:py-20">
      <div className="mx-auto w-full max-w-6xl px-5 md:px-8">
        <div className="grid items-start gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
          <Reveal className="text-left">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Parlons de votre projet
            </div>
            <h2 className="font-serif text-3xl font-normal leading-tight text-foreground sm:text-4xl md:text-5xl">
              Construisons une collaboration{" "}
              <span className="font-serif italic text-primary">durable.</span>
            </h2>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Vous avez un réseau à sécuriser, un système à fiabiliser ou une application web à lancer ? Échangeons sur votre besoin.
            </p>

            <ul className="mt-8 space-y-3.5 text-sm text-muted-foreground">
              <li className="flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Mail size={16} />
                </span>
                <a href={`mailto:${profile.email}`} className="font-medium text-foreground hover:text-primary transition-colors">
                  {profile.email}
                </a>
              </li>
              <li className="flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Phone size={16} />
                </span>
                <a href={profile.phoneHref} className="font-medium text-foreground hover:text-primary transition-colors">
                  {profile.phone}
                </a>
              </li>
              <li className="flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <MessageSquare size={16} />
                </span>
                <a href={profile.whatsapp} target="_blank" rel="noreferrer" className="font-medium text-foreground hover:text-primary transition-colors">
                  Discuter sur WhatsApp
                </a>
              </li>
              <li className="flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <MapPin size={16} />
                </span>
                <span>{profile.location}</span>
              </li>
            </ul>
          </Reveal>

          <Reveal className="w-full">
            <div className="rounded-[28px] border border-border/80 bg-card p-6 shadow-card sm:p-8">
              <ContactForm />
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
