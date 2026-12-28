import "server-only";
import crypto from "node:crypto";
import path from "node:path";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import {
  CMS_CONTENT_TABLE,
  getNeonSql,
  isNeonConfigured,
} from "./neon";
import {
  buildS3PublicUrl,
  s3ListObjects,
  s3UploadObject,
} from "./s3";
import { detectSafeImageType, hasForbiddenKeys } from "./security";
import {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_MIMES,
  MAX_IMAGE_BYTES,
  MAX_PAYLOAD_BYTES,
  MAX_UPDATES_PER_BATCH,
  applyDraftData,
  isValidMediaFilename,
  isValidScope,
  isValidUuid,
  normalizeScope,
  setNestedValue,
} from "./validation";

export {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_IMAGE_MIMES,
  MAX_IMAGE_BYTES,
  MAX_PAYLOAD_BYTES,
  MAX_UPDATES_PER_BATCH,
  applyDraftData,
  isValidMediaFilename,
  isValidScope,
  isValidUuid,
  normalizeScope,
  setNestedValue,
};

export type ContentChangeSource = "edit-ui" | "mcp";
export type DraftStatus = "pending" | "published" | "rejected";

export interface CmsDraft {
  id: string;
  scope: string;
  data: Record<string, unknown>;
  source: ContentChangeSource;
  status: DraftStatus;
  createdAt: string;
}

export interface ContentScopeSummary {
  scope: string;
  updatedAt: string;
  updatedBy: string;
}

export interface ContentUpdate {
  scope: string;
  path: string;
  value: unknown;
}

export interface UploadedMediaResult {
  url: string;
  filename: string;
  mime: string;
  size: number;
}

const GLOBAL_CACHE_TAG = "cms-content";

function scopeCacheTag(scope: string): string {
  return `cms:${scope}`;
}

function cloneJsonObject(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }
  return structuredClone(input) as Record<string, unknown>;
}

/**
 * Liste tous les scopes disponibles dans la table `cms_content`.
 */
export async function listScopes(): Promise<ContentScopeSummary[]> {
  const sql = getNeonSql();
  const rows = await sql`
    SELECT scope, updated_at, updated_by
    FROM cms_content
    ORDER BY scope ASC
  `;

  return rows.map((row) => ({
    scope: String(row.scope),
    updatedAt: String(row.updated_at ?? ""),
    updatedBy: String(row.updated_by ?? "edit-ui"),
  }));
}

async function fetchScopeRaw(
  scope: string
): Promise<Record<string, unknown> | null> {
  const sql = getNeonSql();
  const rows = await sql`
    SELECT data
    FROM cms_content
    WHERE scope = ${scope}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row || !row.data || typeof row.data !== "object") {
    return null;
  }
  return row.data as Record<string, unknown>;
}

/**
 * Lit le JSONB d'un `scope` depuis `cms_content` (Neon) avec cache Next.js taggé
 * (`cms-content` + `cms:${scope}`), invalidé instantanément à chaque sauvegarde.
 */
export async function getContent<
  T extends Record<string, unknown> = Record<string, unknown>,
>(rawScope: string): Promise<T> {
  const scope = normalizeScope(rawScope);
  if (!isValidScope(scope)) {
    throw new Error(`Scope de contenu non autorisé : "${rawScope}"`);
  }

  const readCached = unstable_cache(
    async () => fetchScopeRaw(scope),
    ["coreai-cms-scope", scope],
    { tags: [GLOBAL_CACHE_TAG, scopeCacheTag(scope)] }
  );

  const result = await readCached();
  if (!result) {
    throw new Error(
      `Scope "${scope}" introuvable dans la table ${CMS_CONTENT_TABLE}. Avez-vous exécuté le seed SQL ?`
    );
  }
  return result as T;
}

/**
 * Variante tolérante pour les pages Next.js : retourne `fallback` si le scope
 * n'est pas encore seedé ou si `DATABASE_URL` n'est pas configurée en dev local.
 */
export async function getContentOrFallback<
  T extends Record<string, unknown> = Record<string, unknown>,
>(rawScope: string, fallback: T): Promise<T> {
  if (!isNeonConfigured()) {
    return fallback;
  }
  try {
    const data = await getContent<T>(rawScope);
    return { ...fallback, ...data };
  } catch {
    return fallback;
  }
}

/**
 * Applique un lot de mises à jour partielles (dot-paths) sur un ou plusieurs scopes
 * via requêtes SQL paramétrées Neon :
 * - Valide scopes, chemins, clés (anti prototype pollution) et taille max du payload.
 * - Enregistre l'état précédent et le nouvel état dans `cms_audit_log`.
 * - Met à jour `cms_content` (UPSERT).
 * - Déclenche `revalidateTag` et `revalidatePath` pour une mise en ligne instantanée.
 */
export async function saveContentUpdates(
  updates: ContentUpdate[],
  source: ContentChangeSource
): Promise<{ updatedScopes: string[]; totalChanges: number }> {
  if (!Array.isArray(updates) || updates.length === 0) {
    return { updatedScopes: [], totalChanges: 0 };
  }
  if (updates.length > MAX_UPDATES_PER_BATCH) {
    throw new Error(
      `Trop de modifications simultanées (maximum ${MAX_UPDATES_PER_BATCH}).`
    );
  }

  const serializedBytes = Buffer.byteLength(JSON.stringify(updates), "utf-8");
  if (serializedBytes > MAX_PAYLOAD_BYTES) {
    throw new Error("Payload trop volumineux (maximum 1 Mo).");
  }

  if (hasForbiddenKeys(updates)) {
    throw new Error(
      "Clés JSON interdites détectées (protection prototype pollution)."
    );
  }

  const byScope = new Map<string, ContentUpdate[]>();
  for (const update of updates) {
    const scope = normalizeScope(update?.scope);
    const dotPath = String(update?.path ?? "").trim();
    if (!isValidScope(scope)) {
      throw new Error(`Scope non autorisé : "${update?.scope}"`);
    }
    if (!dotPath) {
      throw new Error(`Chemin vide pour le scope "${scope}".`);
    }
    const list = byScope.get(scope) ?? [];
    list.push({ scope, path: dotPath, value: update.value });
    byScope.set(scope, list);
  }

  const sql = getNeonSql();
  const updatedScopes: string[] = [];
  let totalChanges = 0;

  for (const [scope, scopeUpdates] of byScope.entries()) {
    const existingRows = await sql`
      SELECT data
      FROM cms_content
      WHERE scope = ${scope}
      LIMIT 1
    `;

    const previousData = cloneJsonObject(existingRows[0]?.data);
    const nextData = cloneJsonObject(existingRows[0]?.data);

    for (const ch of scopeUpdates) {
      setNestedValue(nextData, ch.path, ch.value);
    }

    const previousJson = JSON.stringify(previousData);
    const nextJson = JSON.stringify(nextData);

    await sql`
      INSERT INTO cms_audit_log (scope, previous_data, new_data, source)
      VALUES (${scope}, ${previousJson}::jsonb, ${nextJson}::jsonb, ${source})
    `;

    await sql`
      INSERT INTO cms_content (scope, data, updated_at, updated_by)
      VALUES (${scope}, ${nextJson}::jsonb, now(), ${source})
      ON CONFLICT (scope)
      DO UPDATE SET
        data = EXCLUDED.data,
        updated_at = now(),
        updated_by = EXCLUDED.updated_by
    `;

    revalidateTag(scopeCacheTag(scope));
    updatedScopes.push(scope);
    totalChanges += scopeUpdates.length;
  }

  revalidateTag(GLOBAL_CACHE_TAG);
  revalidatePath("/", "layout");

  return { updatedScopes, totalChanges };
}

/**
 * Liste les images disponibles dans le bucket S3-compatible (Neon Object Storage / Cloudflare R2).
 */
export async function listMediaFiles(): Promise<
  Array<{ name: string; url: string }>
> {
  const keys = await s3ListObjects(200);
  return keys
    .filter((key) => {
      if (!key || key.startsWith(".")) return false;
      return ALLOWED_IMAGE_EXTENSIONS.has(path.extname(key).toLowerCase());
    })
    .map((key) => ({
      name: key,
      url: buildS3PublicUrl(key),
    }));
}

/**
 * Upload une image sécurisée dans le bucket S3-compatible :
 * - Vérifie la taille max (5 Mo), le MIME (si fourni) et les magic bytes (bloque .svg / exécutables).
 * - Renomme avec un slug sûr + timestamp + suffixe aléatoire.
 * - Retourne l'URL publique S3 / CDN.
 */
export async function uploadMedia(
  buffer: Buffer,
  filename: string,
  contentType?: string
): Promise<UploadedMediaResult> {
  if (buffer.length === 0) {
    throw new Error("Fichier image vide.");
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new Error("Image trop volumineuse (maximum 5 Mo).");
  }

  if (contentType) {
    const cleanMime = contentType.split(";")[0].trim().toLowerCase();
    if (cleanMime && !ALLOWED_IMAGE_MIMES.has(cleanMime)) {
      throw new Error(
        "Type MIME non autorisé. Seuls JPG, PNG, WebP et AVIF sont acceptés (SVG bloqué)."
      );
    }
  }

  const detected = detectSafeImageType(buffer);
  if (!detected) {
    throw new Error(
      "Format d'image non autorisé ou invalide. Seuls JPG, PNG, WebP et AVIF sont acceptés (SVG bloqué)."
    );
  }

  const baseName =
    path
      .basename(filename || "image", path.extname(filename || ""))
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9_-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase()
      .slice(0, 50) || "image";

  const randomSuffix = crypto.randomBytes(4).toString("hex");
  const safeName = `${baseName}-${Date.now()}-${randomSuffix}${detected.ext}`;

  if (!isValidMediaFilename(safeName)) {
    throw new Error("Nom de fichier image invalide.");
  }

  const url = await s3UploadObject(safeName, buffer, detected.mime);

  return {
    url,
    filename: safeName,
    mime: detected.mime,
    size: buffer.length,
  };
}

function mapDraftRow(row: Record<string, unknown>): CmsDraft {
  return {
    id: String(row.id),
    scope: String(row.scope),
    data: cloneJsonObject(row.data),
    source: row.source === "mcp" ? "mcp" : "edit-ui",
    status:
      row.status === "published" || row.status === "rejected"
        ? row.status
        : "pending",
    createdAt: String(row.created_at ?? ""),
  };
}

/**
 * Liste les brouillons enregistrés dans `cms_drafts` (par défaut : `pending`).
 */
export async function listDrafts(
  status: DraftStatus | "all" = "pending"
): Promise<CmsDraft[]> {
  const sql = getNeonSql();
  const rows =
    status === "all"
      ? await sql`
          SELECT id, scope, data, source, status, created_at
          FROM cms_drafts
          ORDER BY created_at DESC
          LIMIT 100
        `
      : await sql`
          SELECT id, scope, data, source, status, created_at
          FROM cms_drafts
          WHERE status = ${status}
          ORDER BY created_at DESC
          LIMIT 100
        `;

  return rows.map((row) => mapDraftRow(row as Record<string, unknown>));
}

/**
 * Crée un brouillon (`status = 'pending'`) dans `cms_drafts` sans modifier
 * le site en production.
 */
export async function createDraft(
  rawScope: string,
  data: Record<string, unknown>,
  source: ContentChangeSource
): Promise<CmsDraft> {
  const scope = normalizeScope(rawScope);
  if (!isValidScope(scope)) {
    throw new Error(`Scope non autorisé : "${rawScope}"`);
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Les données du brouillon doivent être un objet JSON.");
  }
  if (hasForbiddenKeys(data)) {
    throw new Error(
      "Clés JSON interdites détectées (protection prototype pollution)."
    );
  }
  const serializedBytes = Buffer.byteLength(JSON.stringify(data), "utf-8");
  if (serializedBytes > MAX_PAYLOAD_BYTES) {
    throw new Error("Brouillon trop volumineux (maximum 1 Mo).");
  }

  const sql = getNeonSql();
  const rows = await sql`
    INSERT INTO cms_drafts (scope, data, source, status)
    VALUES (${scope}, ${JSON.stringify(data)}::jsonb, ${source}, 'pending')
    RETURNING id, scope, data, source, status, created_at
  `;

  if (!rows[0]) {
    throw new Error(`Échec de la création du brouillon pour "${scope}".`);
  }

  return mapDraftRow(rows[0] as Record<string, unknown>);
}

/**
 * Publie un brouillon `pending` :
 * - Applique ses données sur `cms_content`
 * - Enregistre l'historique dans `cms_audit_log`
 * - Passe son statut à `published` dans `cms_drafts`
 * - Déclenche `revalidateTag` et `revalidatePath`
 */
export async function publishDraft(
  id: string
): Promise<{ published: true; id: string; scope: string }> {
  const cleanId = String(id || "").trim();
  if (!isValidUuid(cleanId)) {
    throw new Error("Identifiant de brouillon invalide (UUID attendu).");
  }

  const sql = getNeonSql();
  const draftRows = await sql`
    SELECT id, scope, data, source, status, created_at
    FROM cms_drafts
    WHERE id = ${cleanId}::uuid
    LIMIT 1
  `;

  if (!draftRows[0]) {
    throw new Error(`Brouillon introuvable : ${cleanId}`);
  }

  const draft = mapDraftRow(draftRows[0] as Record<string, unknown>);
  if (draft.status !== "pending") {
    throw new Error(
      `Ce brouillon ne peut pas être publié (statut actuel : ${draft.status}).`
    );
  }
  if (!isValidScope(draft.scope)) {
    throw new Error(`Scope non autorisé dans le brouillon : "${draft.scope}"`);
  }

  const existingRows = await sql`
    SELECT data
    FROM cms_content
    WHERE scope = ${draft.scope}
    LIMIT 1
  `;

  const previousData = cloneJsonObject(existingRows[0]?.data);
  const nextData = applyDraftData(previousData, draft.data);
  const previousJson = JSON.stringify(previousData);
  const nextJson = JSON.stringify(nextData);

  await sql`
    INSERT INTO cms_audit_log (scope, previous_data, new_data, source)
    VALUES (${draft.scope}, ${previousJson}::jsonb, ${nextJson}::jsonb, ${draft.source})
  `;

  await sql`
    INSERT INTO cms_content (scope, data, updated_at, updated_by)
    VALUES (${draft.scope}, ${nextJson}::jsonb, now(), ${draft.source})
    ON CONFLICT (scope)
    DO UPDATE SET
      data = EXCLUDED.data,
      updated_at = now(),
      updated_by = EXCLUDED.updated_by
  `;

  await sql`
    UPDATE cms_drafts
    SET status = 'published'
    WHERE id = ${draft.id}::uuid
  `;

  revalidateTag(scopeCacheTag(draft.scope));
  revalidateTag(GLOBAL_CACHE_TAG);
  revalidatePath("/", "layout");

  return { published: true, id: draft.id, scope: draft.scope };
}

/**
 * Rejette un brouillon en attente (`status = 'rejected'`, sans suppression destructive).
 */
export async function deleteDraft(
  id: string
): Promise<{ rejected: true; id: string }> {
  const cleanId = String(id || "").trim();
  if (!isValidUuid(cleanId)) {
    throw new Error("Identifiant de brouillon invalide (UUID attendu).");
  }

  const sql = getNeonSql();
  const rows = await sql`
    UPDATE cms_drafts
    SET status = 'rejected'
    WHERE id = ${cleanId}::uuid
      AND status = 'pending'
    RETURNING id
  `;

  if (!rows[0]) {
    throw new Error(
      `Brouillon en attente introuvable ou déjà traité : ${cleanId}`
    );
  }

  return { rejected: true, id: cleanId };
}
