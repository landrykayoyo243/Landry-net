import { Link } from "@tanstack/react-router";
import { ArrowUp, Github, Linkedin, Mail, Phone, Youtube } from "lucide-react";
import { profile } from "@/content/portfolio";

const logo = { url: "/landry-net-logo.jpg" };

export function Footer() {
  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <footer className="border-t border-border bg-ink text-ink-foreground">
      <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:py-16 md:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3 md:gap-12">
          <div className="space-y-4 sm:col-span-2 lg:col-span-1">
            <Link to="/" hash="top" className="inline-flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <img src={logo.url} alt="Logo Landry Net" width={880} height={880} className="h-9 w-9 shrink-0 rounded-md sm:h-10 sm:w-10" />
              <span className="font-sans text-xl font-bold uppercase tracking-wide"><span className="text-primary">Landry</span>{" "}<span className="text-white">Net</span></span>
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-ink-foreground/75">
              Solutions en administration systèmes, réseaux, cybersécurité et développement web à {profile.location}.
            </p>
            <div className="pt-2"><span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-ink-foreground/80"><span className="h-1.5 w-1.5 rounded-full bg-primary-glow animate-pulse" />Disponible pour vos projets & infrastructures</span></div>
          </div>

          <div>
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-primary">Navigation</p>
            <ul className="space-y-2.5 text-sm">
              <li><Link to="/" className="text-ink-foreground/70 transition-colors hover:text-white">Accueil</Link></li>
              <li><Link to="/services" className="text-ink-foreground/70 transition-colors hover:text-white">Nos services</Link></li>
              <li><Link to="/projets" className="text-ink-foreground/70 transition-colors hover:text-white">Réalisations</Link></li>
              <li><Link to="/blog" className="text-ink-foreground/70 transition-colors hover:text-white">Blog</Link></li>
              <li><Link to="/a-propos" className="text-ink-foreground/70 transition-colors hover:text-white">À propos</Link></li>
              <li><Link to="/contact" className="text-ink-foreground/70 transition-colors hover:text-white">Demander un devis</Link></li>
            </ul>
          </div>

          <div>
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-primary">Réseaux & Contact</p>
            <ul className="space-y-2.5 text-sm">
              <li><a href={profile.linkedin} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-ink-foreground/70 transition-colors hover:text-white"><Linkedin size={15} /> LinkedIn</a></li>
              <li><a href={profile.github} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-ink-foreground/70 transition-colors hover:text-white"><Github size={15} /> GitHub</a></li>
              <li><a href={profile.youtube} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-ink-foreground/70 transition-colors hover:text-white"><Youtube size={15} /> YouTube</a></li>
              <li><a href={profile.facebook} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-ink-foreground/70 transition-colors hover:text-white"><span className="inline-flex h-[15px] w-[15px] items-center justify-center rounded-full bg-white/10 text-[10px] font-bold">f</span> Facebook</a></li>
              <li><a href={profile.x} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-ink-foreground/70 transition-colors hover:text-white"><span className="inline-flex h-[15px] w-[15px] items-center justify-center rounded-full bg-white/10 text-[9px] font-bold">𝕏</span> X</a></li>
              <li><a href={`mailto:${profile.email}`} className="inline-flex items-center gap-2 text-ink-foreground/70 transition-colors hover:text-white"><Mail size={15} /> {profile.email}</a></li>
              <li><a href={profile.phoneHref} className="inline-flex items-center gap-2 text-ink-foreground/70 transition-colors hover:text-white"><Phone size={15} /> {profile.phone}</a></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-ink-foreground/60 sm:flex-row">
          <p className="flex flex-wrap items-center justify-center gap-2">
            <span>© {new Date().getFullYear()} Landry Net.</span>
            <span>·</span>
            <span>{profile.location}</span>
            <span>·</span>
            <Link to="/mentions-legales" className="hover:text-white transition-colors">Mentions légales</Link>
            <span>·</span>
            <Link to="/confidentialite" className="hover:text-white transition-colors">Confidentialité</Link>
          </p>
          <button type="button" onClick={scrollToTop} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-ink-foreground/70 transition-all duration-200 hover:border-primary/40 hover:text-white">
            <ArrowUp size={13} /> Remonter
          </button>
        </div>
      </div>
    </footer>
  );
}
