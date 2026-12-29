# Prompt d'amorçage — `LiteAICMS` (Nouveau site vitrine "CMS-First", zéro BDD)

> **Quand utiliser ce prompt ?**  
> Au **tout début** d'un nouveau projet Next.js (App Router) + Tailwind CSS **sans base de données**, **avant** de coder la première page du site.  
> Contrairement à `FastAICMS` (greffé après coup), `LiteAICMS` pose une fondation **JSON + API GitHub** pour que 100 % du contenu généré ensuite soit nativement éditable sans refactorisation.

---

## Prompt à copier-coller à votre IA

```text
Tu vas initialiser le socle **LiteAICMS** (zéro base de données : JSON + API GitHub) dans ce projet Next.js vierge (App Router + TypeScript + Tailwind CSS) avant que nous commencions le développement des pages.

### Étape 1 : Installation du kit LiteAICMS
1. Copie `LiteAICMS/src/liteai-cms/` vers `src/liteai-cms/`.
2. Copie `LiteAICMS/src/content/` vers `src/content/` (contient `globals.json` et `pages/home.json`).
3. Copie les routes suivantes vers `src/app/` :
   - `LiteAICMS/src/app/edit/page.tsx` → `src/app/edit/page.tsx`
   - `LiteAICMS/src/app/api/liteai-cms/` → `src/app/api/liteai-cms/`
   - `LiteAICMS/src/app/api/mcp/` → `src/app/api/mcp/`
   - `LiteAICMS/src/app/.well-known/` → `src/app/.well-known/`
4. Installe les dépendances requises :
   `npm install lucide-react zod`
5. Crée `.env.local` à partir de `LiteAICMS/env.example` (ne committe jamais `.env.local`) et indique-moi les variables à renseigner :
   - `SITE_NAME`
   - `EDITOR_PASSWORD` (min. 16 caractères)
   - `EDITOR_SECRET` (min. 32 caractères hex)
   - `MCP_API_KEY` (min. 24 caractères hex)
   - `GITHUB_TOKEN` (Fine-grained token, Contents: Read and write)
   - `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BRANCH` (`main`)

### Étape 2 : Activer les règles CMS-First pour tout le développement futur
1. Copie le contenu de `LiteAICMS/CMS_RULES.md` dans `AGENTS.md` (et `.cursorrules` si le projet l'utilise) afin que **chaque future page, section ou composant** soit automatiquement :
   - sans texte métier ni image en dur dans les TSX,
   - stocké dans `src/content/*.json` et lu via `getGlobals()` / `getPageContent(slug)`,
   - encapsulé dans `<EditableSection file="..." label="...">`,
   - branché avec `<EditableText>` / `<EditableImage>` / `<EditableIcon>`,
   - avec hiérarchie `Hn`, slugs et classes Tailwind verrouillés.
2. Enveloppe `src/app/layout.tsx` dans `<EditorProvider initialEditMode={await isEditorAuthenticated()}>` et monte `<EditorBar initialSite={...} initialNav={...} chromeConfig={...} initialSeoPages={[...]} />` (avec `siteFile` / `navFile` si différent de `siteSettings.json` / `navigation.json`). **Jamais d'édition inline (`EditableText`, `EditableImage`, `EditableSection`) dans le Header ni le Footer** : rends-les en lecture pure (avec `useLiveContentValue`) et édite-les uniquement via `ChromeEditorModal`.
   - **SEO des pages (OBLIGATOIRE sur tous les sites)** : passe **toujours** `initialSeoPages` (tableau `{ label, file, url, seoTitle, seoDescription }`) avec **au minimum la page d'accueil (`/`)** à `<EditorBar>` pour activer le menu dédié **« SEO des pages »** (`SeoEditorModal.tsx`), et mets-le à jour à chaque nouvelle page créée.
   - **Blog & Articles (conditionnel)** : **ne pas configurer** s'il n'y a pas de blog ni d'articles sur le site (ne pas passer `initialArticles`, le bouton reste masqué). Dès qu'un blog (`/blog` + `/blog/[slug]`) est ajouté plus tard, passe `initialArticles`, `initialCategories` et `blogFile` (défaut `"articles.json"`) à `<EditorBar>` pour faire apparaître **« Gérer le blog »** (`BlogEditorModal.tsx` : titre, slug, catégories), utilise `<ArticleDraftImage>` sur les cartes `/blog`, et `<EditableText allowFormatting allowBlockHtml />` + `<EditableImage>` (`position` / `positionPath`, `zoom` / `zoomPath`) sur `/blog/[slug]`.

### Étape 3 : Validation technique avant la première page
1. Exécute les tests de sécurité :
   `node --test LiteAICMS/tests/security.test.mjs`
2. Vérifie les types TypeScript :
   `npx tsc --noEmit`
3. Vérifie le build Next.js :
   `npm run build`
4. Résume :
   - Les fichiers copiés/modifiés,
   - Les variables d'environnement à ajouter dans `.env.local` et sur Vercel,
   - Le nom du connecteur MCP à configurer : `[Nom du site] - MCP` (`/api/mcp`).
```
