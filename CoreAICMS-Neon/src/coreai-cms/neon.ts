import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

export const CMS_CONTENT_TABLE = "cms_content";
export const CMS_PAGES_TABLE = "cms_pages";
export const CMS_GLOBALS_TABLE = "cms_globals";
export const CMS_AUDIT_LOG_TABLE = "cms_audit_log";
export const CMS_DRAFTS_TABLE = "cms_drafts";
export const CMS_LOGIN_ATTEMPTS_TABLE = "cms_login_attempts";

let sqlClient: NeonQueryFunction<false, false> | null = null;

export function isNeonConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

/**
 * Retourne le client Neon Serverless Postgres (serveur uniquement — protégé par `import "server-only"`).
 * Toutes les requêtes doivent utiliser les template literals tagués (requêtes SQL paramétrées).
 * Ne JAMAIS exposer `DATABASE_URL` ou ce client côté navigateur.
 */
export function getNeonSql(): NeonQueryFunction<false, false> {
  if (sqlClient) return sqlClient;

  const databaseUrl = process.env.DATABASE_URL?.trim() || "";
  if (!databaseUrl) {
    throw new Error(
      "Variable DATABASE_URL manquante. Copiez CoreAICMS-Neon/env.example vers .env.local et renseignez votre chaîne de connexion Neon Postgres."
    );
  }

  sqlClient = neon(databaseUrl);
  return sqlClient;
}
