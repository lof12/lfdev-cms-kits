import "server-only";
import { unstable_cache } from "next/cache";
import {
  CMS_GLOBALS_TABLE,
  CMS_PAGES_TABLE,
  getSupabaseAdminClient,
  getSupabasePublicClient,
  isSupabaseAdminConfigured,
  isSupabasePublicConfigured,
} from "./supabase";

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

function getReadClient() {
  return isSupabasePublicConfigured()
    ? getSupabasePublicClient()
    : getSupabaseAdminClient();
}

/**
 * Récupère une page publiée depuis `cms_pages` via son slug.
 * Retourne `null` si la page n'existe pas, est en brouillon (via RLS) ou si le slug est invalide.
 */
export async function getPageBySlug(rawSlug: string): Promise<CmsPage | null> {
  const slug = normalizeSlug(rawSlug);
  if (!slug || !SLUG_REGEX.test(slug)) {
    return null;
  }
  if (!isSupabasePublicConfigured() && !isSupabaseAdminConfigured()) {
    return null;
  }

  const readCached = unstable_cache(
    async () => {
      const client = getReadClient();
      const { data, error } = await client
        .from(CMS_PAGES_TABLE)
        .select(
          "id, slug, title, meta_title, meta_description, status, template, created_at, updated_at"
        )
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle();

      if (error) {
        throw new Error(
          `Impossible de lire la page "${slug}" dans Supabase : ${error.message}`
        );
      }
      return data ? mapPageRow(data as Record<string, unknown>) : null;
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
  if (!isSupabasePublicConfigured() && !isSupabaseAdminConfigured()) {
    return [];
  }

  const readCached = unstable_cache(
    async () => {
      const client = getReadClient();
      const { data, error } = await client
        .from(CMS_PAGES_TABLE)
        .select(
          "id, slug, title, meta_title, meta_description, status, template, created_at, updated_at"
        )
        .eq("status", "published")
        .order("slug", { ascending: true });

      if (error) {
        throw new Error(
          `Impossible de lister les pages publiées : ${error.message}`
        );
      }
      return (data ?? []).map((row) =>
        mapPageRow(row as Record<string, unknown>)
      );
    },
    ["coreai-cms-pages-published"],
    { tags: ["cms-content", "cms-pages"] }
  );

  return readCached();
}

/**
 * Lit un enregistrement global depuis `cms_globals` (logo, palette, coordonnées,
 * réseaux sociaux, header, footer) avec cache taggé `cms-globals`.
 */
export async function getGlobals<T extends CmsGlobalsData = CmsGlobalsData>(
  key = "site",
  fallback?: T
): Promise<T> {
  if (!isSupabasePublicConfigured() && !isSupabaseAdminConfigured()) {
    return (fallback ?? ({} as T));
  }

  const cleanKey = String(key || "site").trim();
  const readCached = unstable_cache(
    async () => {
      const client = getReadClient();
      const { data, error } = await client
        .from(CMS_GLOBALS_TABLE)
        .select("data")
        .eq("key", cleanKey)
        .maybeSingle();

      if (error) {
        throw new Error(
          `Impossible de lire les globals "${cleanKey}" dans Supabase : ${error.message}`
        );
      }
      if (!data || !data.data || typeof data.data !== "object") {
        return null;
      }
      return data.data as T;
    },
    ["coreai-cms-globals", cleanKey],
    { tags: ["cms-content", "cms-globals", `cms-globals:${cleanKey}`] }
  );

  try {
    const result = await readCached();
    if (!result) return (fallback ?? ({} as T));
    return fallback ? { ...fallback, ...result } : result;
  } catch {
    return (fallback ?? ({} as T));
  }
}
