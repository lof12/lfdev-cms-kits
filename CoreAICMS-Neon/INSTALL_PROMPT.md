# Prompt d'amorçage — `CoreAICMS-Neon` (Nouveau projet client "CMS-First" sur Neon)

> **Quand utiliser ce prompt ?**  
> Au **tout début** d'un nouveau projet Next.js (App Router) + Tailwind CSS sur **Neon Serverless Postgres** + stockage médias **S3-compatible** (Neon Object Storage ou Cloudflare R2), **avant** de coder la première page du site.

---

## Prompt à copier-coller à votre IA

```text
Tu vas initialiser le socle **CoreAICMS-Neon** (Neon Postgres + S3-compatible) dans ce projet Next.js vierge (App Router + TypeScript + Tailwind CSS) avant que nous commencions le développement des pages.

### Étape 1 : Installation du kit CoreAICMS-Neon
1. Copie `CoreAICMS-Neon/src/coreai-cms/` vers `src/coreai-cms/`.
2. Copie les routes suivantes vers `src/app/` :
   - `CoreAICMS-Neon/src/app/edit/page.tsx` → `src/app/edit/page.tsx`
   - `CoreAICMS-Neon/src/app/[slug]/page.tsx` → `src/app/[slug]/page.tsx`
   - `CoreAICMS-Neon/src/app/api/coreai-cms/` → `src/app/api/coreai-cms/`
   - `CoreAICMS-Neon/src/app/api/mcp/` → `src/app/api/mcp/`
   - `CoreAICMS-Neon/src/app/.well-known/` → `src/app/.well-known/`
3. Installe les dépendances requises :
   `npm install @neondatabase/serverless @aws-sdk/client-s3 server-only zod lucide-react`
4. Vérifie `next.config.*` : ajoute les en-têtes de sécurité HTTP (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`) et autorise le domaine public S3 (`S3_PUBLIC_URL`) dans `images.remotePatterns`.
5. Crée `.env.local` à partir de `CoreAICMS-Neon/env.example` (ne committe jamais `.env.local`) et indique-moi les variables à renseigner :
   - `DATABASE_URL` (Neon Serverless Postgres)
   - `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_URL` (Neon Object Storage ou Cloudflare R2)
   - `EDITOR_PASSWORD` (min. 16 caractères)
   - `EDITOR_SECRET` (min. 32 caractères hex)
   - `MCP_API_KEY` (min. 24 caractères hex)
   - `MCP_ALLOW_DIRECT_PUBLISH=false` (brouillon par défaut)
6. Prépare `db/schema.sql` (copié depuis `CoreAICMS-Neon/db/schema.sql`) avec les tables :
   `cms_content`, `cms_pages`, `cms_globals`, `cms_drafts`, `cms_audit_log`, `cms_login_attempts`.
   Tous les accès passent exclusivement par les routes API serveur sécurisées (requêtes SQL paramétrées).

### Étape 2 : Activer les règles CMS-First pour tout le développement futur
1. Copie le contenu de `CoreAICMS-Neon/CMS_RULES.md` dans `AGENTS.md` (et `.cursorrules` si le projet l'utilise) afin que **chaque future page, section ou composant** soit nativement éditable.
2. Enveloppe `src/app/layout.tsx` dans `<EditorProvider initialEditMode={await isEditorAuthenticated()}>` et monte `<EditorBar initialSite={...} initialNav={...} chromeConfig={...} initialSeoPages={[...]} />` (avec `siteScope` / `navScope` si différent de `siteSettings` / `navigation`). **Jamais d'édition inline (`EditableText`, `EditableImage`, `EditableSection`) dans le Header ni le Footer** : rends-les en lecture pure (avec `useLiveContentValue`) et édite-les uniquement via `ChromeEditorModal`.
   - **SEO des pages (OBLIGATOIRE sur tous les sites)** : passe **toujours** `initialSeoPages` (tableau `{ label, scope, url, seoTitle, seoDescription }`) avec **au minimum la page d'accueil (`/`)** à `<EditorBar>` pour activer le menu dédié **« SEO des pages »** (`SeoEditorModal.tsx`), et mets-le à jour à chaque nouvelle page créée.
   - **Blog & Articles (toujours affiché dès le départ + verrouillage inline strict)** : les 4 menus (**Modifier le Header**, **Modifier le Footer**, **Gérer le blog**, **SEO des pages**) sont toujours visibles dans `EditorBar`. Dans `src/app/layout.tsx`, charge **toujours** le scope `articles` (fallback `{ categories: [], items: [] }`) et passe `initialArticles`, `initialCategories` et `blogScope="articles"` à `<EditorBar>`. Tant qu'il n'y a aucun article, la modale **« Gérer le blog »** affiche *« Vous n'avez pas encore d'articles de blog sur votre site web »* ; dès qu'un blog/article est ajouté en cours de dev, il y apparaît **instantanément**. **Règle d'édition stricte** : le **titre**, le **slug** et la **catégorie** s'éditent **uniquement** dans **« Gérer le blog »** (`BlogEditorModal.tsx`), jamais en édition visuelle inline. Sur `/blog`, seul l'en-tête de la page est éditable (cartes en lecture seule + `<ArticleDraftImage>`). Sur `/blog/[slug]`, `title`, `category`, `slug` et `date` sont en HTML simple (non éditables inline) : l'éditeur visuel ne modifie **que le contenu** (`<EditableText>`) et **les images** (`<EditableImage>` avec `position` / `positionPath`, `zoom` / `zoomPath`).

### Étape 3 : Validation technique avant la première page
1. Exécute les tests de sécurité :
   `node --test CoreAICMS-Neon/tests/security.test.mjs`
2. Vérifie les types TypeScript :
   `npx tsc --noEmit`
3. Vérifie le build Next.js :
   `npm run build`
4. Résume :
   - Les fichiers copiés/modifiés,
   - La commande SQL à exécuter sur Neon (`psql "$DATABASE_URL" -f db/schema.sql`),
   - Le nom du connecteur MCP à configurer : `[Nom du site] - MCP` (`/api/mcp`).
```
