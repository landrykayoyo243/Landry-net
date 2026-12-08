import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches the detail page for any slug", () => {
    const project = { slug: "exemple-de-projet" };
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes(`/projets/${project.slug}`);
    expect(matches.at(-1)?.routeId).toBe("/projets/$slug");
    expect(matches.at(-1)?.params).toMatchObject({ slug: project.slug });
  });
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("matches modular website and admin routes", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    for (const path of ["/services", "/contact", "/mentions-legales", "/confidentialite", "/desabonnement", "/admin/accueil", "/admin/services", "/admin/newsletter", "/admin/telegram"]) {
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId).toBe(path);
    }
  });
});
