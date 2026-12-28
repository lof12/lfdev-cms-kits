import fs from "node:fs";
import path from "node:path";
import { isValidContentPath } from "./storage";

const CONTENT_ROOT = path.resolve(process.cwd(), "src", "content");

export interface NavLink {
  label: string;
  href: string;
}

export interface SiteGlobals {
  siteName?: string;
  logo?: { src?: string; alt?: string };
  contact?: {
    email?: string;
    phone?: string;
    address?: string;
  };
  socials?: Record<string, string>;
  header?: {
    links?: NavLink[];
    ctaLabel?: string;
    ctaHref?: string;
  };
  footer?: {
    tagline?: string;
    copyright?: string;
    links?: NavLink[];
  };
  [key: string]: unknown;
}

function readJsonFile<T>(relativeFile: string): T | null {
  const clean = relativeFile.trim().replace(/\\/g, "/");
  if (!isValidContentPath(clean)) {
    throw new Error(`Chemin de contenu non autorisé : "${relativeFile}"`);
  }
  const fullPath = path.resolve(CONTENT_ROOT, clean);
  if (!fullPath.startsWith(CONTENT_ROOT + path.sep)) {
    throw new Error(`Accès hors de src/content/ bloqué : "${relativeFile}"`);
  }
  if (!fs.existsSync(fullPath)) {
    return null;
  }
  const raw = fs.readFileSync(fullPath, "utf-8");
  return JSON.parse(raw) as T;
}

/**
 * Lit les réglages globaux du site depuis `src/content/globals.json`
 * (logo, nom du site, coordonnées, réseaux, header, footer).
 */
export function getGlobals<T extends SiteGlobals = SiteGlobals>(
  fallback?: T
): T {
  const data = readJsonFile<T>("globals.json");
  if (!data) {
    return (fallback ?? ({} as T));
  }
  return fallback ? { ...fallback, ...data } : data;
}

/**
 * Lit le contenu JSON d'une page depuis `src/content/pages/<slug>.json`.
 * Retourne `fallback` (ou `null`) si le fichier n'existe pas encore.
 */
export function getPageContent<
  T extends Record<string, unknown> = Record<string, unknown>,
>(slug: string, fallback?: T): T | null {
  const normalized = String(slug ?? "")
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "")
    .replace(/\.json$/i, "");

  if (!normalized || !/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/.test(normalized)) {
    return fallback ?? null;
  }

  const data = readJsonFile<T>(`pages/${normalized}.json`);
  if (!data) {
    return fallback ?? null;
  }
  return fallback ? { ...fallback, ...data } : data;
}
