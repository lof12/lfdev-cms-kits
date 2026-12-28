-- ============================================================================
-- CoreAICMS-Neon — Schéma PostgreSQL standard (compatible Neon Serverless)
-- Script idempotent : peut être exécuté plusieurs fois dans le SQL Editor Neon
-- ou via `psql "$DATABASE_URL" -f db/schema.sql`.
--
-- Sécurité :
--   Contrairement à Supabase (RLS + PostgREST public), Neon n'expose aucune
--   API publique directe. Tous les accès passent exclusivement par les routes
--   API serveur Next.js sécurisées (HMAC-SHA256, CSRF, Zod, requêtes SQL
--   paramétrées anti-injection SQL).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE OR REPLACE FUNCTION public.coreai_cms_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. Table cms_content : contenus éditoriaux JSONB par scope
--    Exemples de scopes : 'home', 'about', 'pages/a-propos', 'services/plomberie'
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cms_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL UNIQUE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text NOT NULL DEFAULT 'edit-ui'
    CHECK (updated_by IN ('edit-ui', 'mcp', 'seed'))
);

CREATE INDEX IF NOT EXISTS idx_cms_content_scope
  ON public.cms_content (scope);

DROP TRIGGER IF EXISTS trg_cms_content_updated_at ON public.cms_content;
CREATE TRIGGER trg_cms_content_updated_at
  BEFORE UPDATE ON public.cms_content
  FOR EACH ROW
  EXECUTE FUNCTION public.coreai_cms_touch_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Table cms_audit_log : historique / traçabilité des modifications
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cms_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL,
  previous_data jsonb,
  new_data jsonb NOT NULL,
  source text NOT NULL
    CHECK (source IN ('edit-ui', 'mcp', 'seed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cms_audit_log_scope_created_at
  ON public.cms_audit_log (scope, created_at DESC);

-- ----------------------------------------------------------------------------
-- 3. Table cms_drafts : brouillons en attente de validation avant publication
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cms_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  source text NOT NULL
    CHECK (source IN ('edit-ui', 'mcp')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'published', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cms_drafts_status_created_at
  ON public.cms_drafts (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cms_drafts_scope_status
  ON public.cms_drafts (scope, status);

-- ----------------------------------------------------------------------------
-- 4. Table cms_pages : vraies pages gérées en base (façon WordPress headless)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cms_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE
    CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*(?:/[a-z0-9]+(?:-[a-z0-9]+)*)*$'),
  title text NOT NULL,
  meta_title text NOT NULL DEFAULT '',
  meta_description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published')),
  template text NOT NULL DEFAULT 'default',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cms_pages_status_slug
  ON public.cms_pages (status, slug);

DROP TRIGGER IF EXISTS trg_cms_pages_updated_at ON public.cms_pages;
CREATE TRIGGER trg_cms_pages_updated_at
  BEFORE UPDATE ON public.cms_pages
  FOR EACH ROW
  EXECUTE FUNCTION public.coreai_cms_touch_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Table cms_globals : réglages globaux du site (logo, palette autorisée,
--    coordonnées, réseaux sociaux, header, footer)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cms_globals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text NOT NULL DEFAULT 'edit-ui'
    CHECK (updated_by IN ('edit-ui', 'mcp', 'seed'))
);

DROP TRIGGER IF EXISTS trg_cms_globals_updated_at ON public.cms_globals;
CREATE TRIGGER trg_cms_globals_updated_at
  BEFORE UPDATE ON public.cms_globals
  FOR EACH ROW
  EXECUTE FUNCTION public.coreai_cms_touch_updated_at();

-- ----------------------------------------------------------------------------
-- 6. Table cms_login_attempts : rate limiting persistant anti brute-force
--    Stocke uniquement le hash SHA-256 de l'IP.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cms_login_attempts (
  ip_hash text PRIMARY KEY,
  attempts integer NOT NULL DEFAULT 1,
  reset_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
