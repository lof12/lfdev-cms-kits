import "server-only";
import { unstable_cache } from "next/cache";
import { getNeonSql, isNeonConfigured } from "./neon";

export type CmsPageStatus = "draft" | "published";

export interface CmsPage {
  id: string;
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  status: CmsPageStatus;
  template: string;
  createdAt: string;
  updatedAt: string;
}

export interface CmsGlobalsData {
  logo?: { src?: string; alt?: string };
  palette?: {
    primary?: string;
    secondary?: string;
    accent?: string;
  };
  contact?: {
    email?: string;
    phone?: string;
    address?: string;
  };
  socials?: Record<string, string>;
  header?: Record<string, unknown>;
  footer?: Record<string, unknown>;
  [key: string]: unknown;
}

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/;

function normalizeSlug(raw: string): string {
  return String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "");
}

function mapPageRow(row: Record<string, unknown>): CmsPage {
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title ?? ""),
    metaTitle: String(row.meta_title ?? ""),
    metaDescription: String(row.meta_description ?? ""),
    status: row.status === "published" ? "published" : "draft",
    template: String(row.template ?? "default"),
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
  };
}

/**
 * Récupère une page publiée depuis `cms_pages` (Neon) via son slug.
 * Retourne `null` si la page n'existe pas, est en brouillon ou si le slug est invalide.
 */
export async function getPageBySlug(rawSlug: string): Promise<CmsPage | null> {
  const slug = normalizeSlug(rawSlug);
  if (!slug || !SLUG_REGEX.test(slug) || !isNeonConfigured()) {
    return null;
  }

  const readCached = unstable_cache(
    async () => {
      const sql = getNeonSql();
      const rows = await sql`
        SELECT id, slug, title, meta_title, meta_description, status, template, created_at, updated_at
        FROM cms_pages
        WHERE slug = ${slug}
          AND status = 'published'
        LIMIT 1
      `;
      return rows[0] ? mapPageRow(rows[0] as Record<string, unknown>) : null;
    },
    ["coreai-cms-page", slug],
    { tags: ["cms-content", "cms-pages", `cms-page:${slug}`] }
  );

  return readCached();
}

/**
 * Liste les pages publiées dans `cms_pages` (utile pour `generateStaticParams` et `sitemap.ts`).
 */
export async function listPublishedPages(): Promise<CmsPage[]> {
  if (!isNeonConfigured()) {
    return [];
  }

  const readCached = unstable_cache(
    async () => {
      const sql = getNeonSql();
      const rows = await sql`
        SELECT id, slug, title, meta_title, meta_description, status, template, created_at, updated_at
        FROM cms_pages
        WHERE status = 'published'
        ORDER BY slug ASC
      `;
      return rows.map((row) => mapPageRow(row as Record<string, unknown>));
    },
    ["coreai-cms-pages-published"],
    { tags: ["cms-content", "cms-pages"] }
  );

  return readCached();
}

/**
 * Lit un enregistrement global depuis `cms_globals` (Neon) avec cache taggé `cms-globals`.
 */
export async function getGlobals<T extends CmsGlobalsData = CmsGlobalsData>(
  key = "site",
  fallback?: T
): Promise<T> {
  if (!isNeonConfigured()) {
    return fallback ?? ({} as T);
  }

  const cleanKey = String(key || "site").trim();
  const readCached = unstable_cache(
    async () => {
      const sql = getNeonSql();
      const rows = await sql`
        SELECT data
        FROM cms_globals
        WHERE key = ${cleanKey}
        LIMIT 1
      `;
      const row = rows[0];
      if (!row || !row.data || typeof row.data !== "object") {
        return null;
      }
      return row.data as T;
    },
    ["coreai-cms-globals", cleanKey],
    { tags: ["cms-content", "cms-globals", `cms-globals:${cleanKey}`] }
  );

  try {
    const result = await readCached();
    if (!result) return fallback ?? ({} as T);
    return fallback ? { ...fallback, ...result } : result;
  } catch {
    return fallback ?? ({} as T);
  }
}
