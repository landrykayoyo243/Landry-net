import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Search, Sparkles } from "lucide-react";
import { Header } from "@/components/portfolio/Header";
import { Footer } from "@/components/portfolio/Footer";
import { BlogCard } from "@/components/portfolio/BlogCard";
import { NewsletterSection } from "@/components/sections/NewsletterSection";
import { blogPostsQuery } from "@/lib/blog-data";
import { absoluteUrl } from "@/lib/siteConfig";
import { shareImage } from "@/content/portfolio";
import { buildBlogIndexSchema, buildBreadcrumbSchema } from "@/lib/seo";

const SITE_BLOG_URL = absoluteUrl("/blog");

export const Route = createFileRoute("/blog/")({
  loader: ({ context }) => {
    const task = context.queryClient.prefetchQuery(blogPostsQuery);
    return typeof window === "undefined" ? task : undefined;
  },
  head: () => ({
    meta: [
      { title: "Blog technique & retours d'expérience — Landry Net" },
      {
        name: "description",
        content:
          "Articles techniques, tutoriels et retours d'expérience sur l'administration systèmes, réseaux Cisco, cybersécurité et développement web.",
      },
      { property: "og:title", content: "Blog technique & retours d'expérience — Landry Net" },
      {
        property: "og:description",
        content:
          "Articles techniques, tutoriels et retours d'expérience sur l'administration systèmes, réseaux Cisco, cybersécurité et développement web.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: SITE_BLOG_URL },
      { property: "og:image", content: shareImage.url },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: shareImage.url },
    ],
    links: [{ rel: "canonical", href: SITE_BLOG_URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(
          buildBreadcrumbSchema([
            { name: "Accueil", path: "/" },
            { name: "Blog", path: "/blog" },
          ]),
        ),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify(buildBlogIndexSchema()),
      },
    ],
  }),
  component: BlogIndexPage,
});

const ALL_CATEGORIES = "Tous";
const container = "mx-auto w-full max-w-6xl px-5 md:px-8";
const focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function BlogIndexPage() {
  const posts = useQuery(blogPostsQuery).data ?? [];
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState(ALL_CATEGORIES);

  const categories = useMemo(() => {
    const set = new Set<string>();
    posts.forEach((p) => {
      if (p.category) set.add(p.category.trim());
    });
    return [ALL_CATEGORIES, ...Array.from(set)];
  }, [posts]);

  const filtered = useMemo(() => {
    return posts.filter((p) => {
      const matchCat = activeCategory === ALL_CATEGORIES || p.category === activeCategory;
      const q = search.trim().toLowerCase();
      if (!q) return matchCat;
      const matchSearch =
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.seo_description.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q));
      return matchCat && matchSearch;
    });
  }, [posts, activeCategory, search]);

  const featured = useMemo(
    () => filtered.find((p) => p.featured) || (filtered.length > 0 ? filtered[0] : null),
    [filtered],
  );
  const rest = useMemo(
    () => (featured && filtered.length > 1 ? filtered.filter((p) => p.id !== featured.id) : filtered),
    [filtered, featured],
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <Header />

      <main className="flex-1">
        {/* En-tête aligné */}
        <section className="border-b border-border/70 bg-background pt-24 pb-10 sm:pt-28 sm:pb-12">
          <div className={container}>
            <Link
              to="/"
              className={`mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground ${focus}`}
            >
              <ArrowLeft size={14} /> Retour à l&apos;accueil
            </Link>

            <div className="mb-3 flex flex-wrap items-center gap-3">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                <span className="h-px w-6 bg-primary" aria-hidden />
                <span>Blog Landry Net</span>
              </p>
              <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                {posts.length} article{posts.length > 1 ? "s" : ""}
              </span>
            </div>

            <h1 className="max-w-3xl font-serif text-4xl font-normal leading-[1.1] tracking-tight text-foreground sm:text-5xl">
              Articles techniques &amp;{" "}
              <span className="italic text-primary">retours du terrain.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Infrastructures réseaux, administration systèmes, sécurité informatique et conception d&apos;applications web utiles.
            </p>

            {/* Recherche + filtres */}
            <div className="mt-8 flex flex-col gap-4 border-t border-border/60 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  placeholder="Rechercher par titre, mot-clé, tag..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-card pl-10 pr-4 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 sm:text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${focus} ${
                      activeCategory === cat
                        ? "bg-gradient-primary text-primary-foreground shadow-xs"
                        : "border border-border/80 bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Contenu articles */}
        <section className="bg-muted/30 py-12 sm:py-16">
          <div className={container}>
            {!search && featured && filtered.length > 1 && (
              <div className="mb-10">
                <p className="mb-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  <Sparkles size={12} className="text-primary" /> À la une
                </p>
                <article className="group overflow-hidden rounded-[28px] border border-border bg-card shadow-xs transition-all duration-300 hover:shadow-card">
                  <div className="grid grid-cols-1 gap-0 md:grid-cols-12">
                    {featured.cover_url && (
                      <Link
                        to="/blog/$slug"
                        params={{ slug: featured.slug }}
                        className="block aspect-[16/10] overflow-hidden bg-muted md:col-span-5 md:aspect-auto"
                      >
                        <img
                          src={featured.cover_url}
                          alt={featured.cover_alt || featured.title}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </Link>
                    )}
                    <div
                      className={`flex flex-col justify-center p-6 sm:p-8 ${
                        featured.cover_url ? "md:col-span-7" : "md:col-span-12"
                      }`}
                    >
                      <div className="mb-3 flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
                        {featured.category && (
                          <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                            {featured.category}
                          </span>
                        )}
                        <span>
                          {new Date(featured.published_at || featured.created_at).toLocaleDateString("fr-FR", {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                          })}
                        </span>
                        {featured.reading_time > 0 && <span>· {featured.reading_time} min de lecture</span>}
                      </div>

                      <Link to="/blog/$slug" params={{ slug: featured.slug }}>
                        <h2 className="mb-3 font-serif text-xl font-medium leading-snug text-foreground transition-colors group-hover:text-primary sm:text-2xl">
                          {featured.title}
                        </h2>
                      </Link>

                      <p className="mb-5 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                        {featured.seo_description || featured.summary}
                      </p>

                      <Link
                        to="/blog/$slug"
                        params={{ slug: featured.slug }}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                      >
                        <span>Lire l&apos;article complet</span>
                        <ArrowRight size={14} />
                      </Link>
                    </div>
                  </div>
                </article>
              </div>
            )}

            {rest.length > 0 ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((post) => (
                  <BlogCard key={post.id} post={post} />
                ))}
              </div>
            ) : (
              <div className="rounded-[28px] border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
                <BookOpen size={36} className="mx-auto mb-3 text-primary opacity-40" />
                <p className="font-semibold text-foreground">Aucun article trouvé</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {search ? "Aucun article ne correspond à votre recherche." : "Les prochains articles seront publiés très prochainement."}
                </p>
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="mt-3 cursor-pointer text-xs font-semibold text-primary hover:underline"
                  >
                    Réinitialiser la recherche
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        <NewsletterSection />
      </main>

      <Footer />
    </div>
  );
}
