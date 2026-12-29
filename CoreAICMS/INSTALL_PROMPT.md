# Prompt d'amorçage — `CoreAICMS` (Nouveau projet client "CMS-First")

> **Quand utiliser ce prompt ?**  
> Au **tout début** d'un nouveau projet Next.js (App Router) + Tailwind CSS **avant** de coder la première page du site.  
> Contrairement à `FastAICMS` et `PowerAICMS` (greffés après coup), `CoreAICMS` pose une fondation **WordPress-like headless** pour que 100 % du code généré ensuite soit nativement éditable sans refactorisation.

---

## Prompt à copier-coller à votre IA

```text
Tu vas initialiser le socle **CoreAICMS** dans ce projet Next.js vierge (App Router + TypeScript + Tailwind CSS) avant que nous commencions le développement des pages.

### Étape 1 : Installation du kit CoreAICMS
1. Copie `CoreAICMS/src/coreai-cms/` vers `src/coreai-cms/`.
2. Copie les routes suivantes vers `src/app/` :
   - `CoreAICMS/src/app/edit/page.tsx` → `src/app/edit/page.tsx`
   - `CoreAICMS/src/app/[slug]/page.tsx` → `src/app/[slug]/page.tsx`
   - `CoreAICMS/src/app/api/coreai-cms/` → `src/app/api/coreai-cms/`
   - `CoreAICMS/src/app/api/mcp/` → `src/app/api/mcp/`
   - `CoreAICMS/src/app/.well-known/` → `src/app/.well-known/`
3. Installe les dépendances requises :
   `npm install @supabase/supabase-js server-only zod lucide-react`
4. Vérifie `next.config.*` : ajoute les en-têtes de sécurité HTTP (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`) et autorise le domaine Supabase Storage (`*.supabase.co`) dans `images.remotePatterns`.
5. Crée `.env.local` à partir de `CoreAICMS/env.example` (ne committe jamais `.env.local`) et indique-moi les variables à renseigner :
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `EDITOR_PASSWORD` (min. 16 caractères)
   - `EDITOR_SECRET` (min. 32 caractères hex)
   - `MCP_API_KEY` (min. 24 caractères hex)
   - `MCP_ALLOW_DIRECT_PUBLISH=false` (brouillon par défaut)
   - `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` (obligatoire en production si activé)
6. Prépare `supabase/schema.sql` (copié depuis `CoreAICMS/supabase/schema.sql`) avec :
   - `cms_content`, `cms_pages`, `cms_globals`, `cms_drafts`, `cms_audit_log`, `cms_login_attempts`
   - RLS activée (lecture publique sur `cms_content`, `cms_globals`, `cms_pages` publiées ; écritures strictement réservées à `service_role`)
   - Bucket Storage `cms-media` (JPG/PNG/WebP/AVIF uniquement, max 5 Mo, SVG bloqué).
   Crée aussi un fichier `supabase/seed.sql` initial vide mais structuré avec l'entrée `globals` (`cms_globals`).

### Étape 2 : Activer les règles CMS-First pour tout le développement futur
1. Copie le contenu de `CoreAICMS/CMS_RULES.md` dans `AGENTS.md` (et `.cursorrules` si le projet l'utilise) afin que **chaque future page, section ou composant** soit automatiquement :
   - sans texte métier ni image en dur dans les TSX,
   - encapsulé dans `<EditableSection scope="..." label="...">`,
   - branché via `getContent(scope)` / `<EditableText>` / `<EditableImage>` / `<EditableIcon>`,
   - enregistré dans `supabase/seed.sql`,
   - avec structure `Hn`, slugs et classes Tailwind verrouillés.
2. Enveloppe `src/app/layout.tsx` dans `<EditorProvider initialEditMode={await isEditorAuthenticated()}>` et monte `<EditorBar initialSite={...} initialNav={...} chromeConfig={...} initialSeoPages={[...]} />` (avec `siteScope` / `navScope` si différent de `siteSettings` / `navigation`). **Jamais d'édition inline (`EditableText`, `EditableImage`, `EditableSection`) dans le Header ni le Footer** : rends-les en lecture pure (avec `useLiveContentValue`) et édite-les uniquement via `ChromeEditorModal`.
   - **SEO des pages (OBLIGATOIRE sur tous les sites)** : passe **toujours** `initialSeoPages` (tableau `{ label, scope, url, seoTitle, seoDescription }`) avec **au minimum la page d'accueil (`/`)** à `<EditorBar>` pour activer le menu dédié **« SEO des pages »** (`SeoEditorModal.tsx`), et mets-le à jour à chaque nouvelle page créée.
   - **Blog & Articles (conditionnel)** : **ne pas configurer** s'il n'y a pas de blog ni d'articles sur le site (ne pas passer `initialArticles`, le bouton reste masqué). Dès qu'un blog (`/blog` + `/blog/[slug]`) est ajouté plus tard, passe `initialArticles`, `initialCategories` et `blogScope` (défaut `"articles"`) à `<EditorBar>` pour faire apparaître **« Gérer le blog »** (`BlogEditorModal.tsx` : titre, slug, catégories), utilise `<ArticleDraftImage>` sur les cartes `/blog`, et `<EditableText allowFormatting allowBlockHtml />` + `<EditableImage>` (`position` / `positionPath`, `zoom` / `zoomPath`) sur `/blog/[slug]`.

### Étape 3 : Validation technique avant la première page
1. Exécute les tests de sécurité :
   `node --test CoreAICMS/tests/security.test.mjs`
2. Vérifie les types TypeScript :
   `npx tsc --noEmit`
3. Vérifie le build Next.js :
   `npm run build`
4. Résume :
   - Les fichiers copiés/modifiés,
   - L'action SQL à exécuter dans Supabase (`schema.sql` puis `seed.sql`),
   - Le nom du connecteur MCP à configurer : `[Nom du site] - MCP` (`/api/mcp`).
```
