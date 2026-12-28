# `CoreAICMS`

Kit CMS **100 % auto-hébergé, sécurisé et "CMS-First" (WordPress-like headless)** pour démarrer un nouveau projet **Next.js (App Router) / Tailwind CSS + Supabase (Postgres + Storage + RLS) + Vercel** avant même de coder la première page.

À la différence de `FastAICMS` et `PowerAICMS` (greffés après coup sur un site déjà codé), **`CoreAICMS`** s'installe **avant le développement** avec une règle stricte ([CMS_RULES.md](./CMS_RULES.md)) et des blocs nativement éditables (`<EditableSection>`, `<EditableText>`, `<EditableImage>`, `cms_pages`, `cms_globals`) pour que **100 % du contenu généré par l'IA soit immédiatement éditable sans refactorisation** :
1. **Édition visuelle inline (`/edit`)** directement sur les vraies pages du site — design Tailwind, balises Hn et URLs/slugs SEO restent verrouillés.
2. **Publication instantanée (< 1 seconde)** via `revalidateTag('cms-content')` et `revalidatePath('/', 'layout')` (zéro attente de rebuild Vercel).
3. **Historique d'audit (`cms_audit_log`)** enregistré à chaque modification (`edit-ui` ou `mcp`) pour un rollback rapide.
4. **Serveur MCP distant sécurisé (`/api/mcp`)**, nommé **`[Nom du site] - MCP`**, en mode **brouillon par défaut** (`MCP_ALLOW_DIRECT_PUBLISH=false`), connecté à Supabase Postgres & Storage pour piloter les contenus et médias depuis Claude, Cursor ou Antigravity.

---

## Fonctionnalités clés

- **Base de données Supabase Postgres + Storage + RLS** :
  - `cms_content` : contenus éditoriaux en JSONB indexés par `scope` (`home`, `pages/a-propos`, `services/plomberie`, etc.).
  - `cms_pages` : vraies pages gérées en base (`slug`, `title`, `meta_title`, `meta_description`, `status` = `draft` | `published`, `template`) rendues automatiquement par la route starter `src/app/[slug]/page.tsx` via `getPageBySlug(slug)`.
  - `cms_globals` : réglages transverses du site (logo, palette autorisée, coordonnées, réseaux sociaux, header, footer) lus via `getGlobals()`.
  - `cms_audit_log` : traçabilité complète (`previous_data`, `new_data`, `source`).
  - `cms_drafts` : brouillons en attente de validation (`pending` / `published` / `rejected`, accès `service_role` uniquement) pour relire les propositions IA ou préparer du contenu sans publier tout de suite.
  - `cms_login_attempts` : rate limiting persistant anti brute-force stockant uniquement le hash SHA-256 de l'IP (`service_role` uniquement, zéro compte Upstash requis).
  - Bucket `cms-media` : lecture publique pour afficher les images, écriture strictement réservée au `service_role` côté serveur.
  - `optional-ecommerce.sql` : modèle optionnel `categories` / `products` avec RLS prête à l'emploi.
- **Édition inline verrouillée SEO & anti-XSS** :
  - `<EditableSection>` : wrapper nativement éditable avec `scope` et `label` en français pour encapsuler chaque nouvelle section (Hero, Features, FAQ, Testimonials, CTA…).
  - `<EditableText>` en **texte brut uniquement** (zéro `dangerouslySetInnerHTML`), contour pointillé au survol, label clair, `maxLength`, `required`.
  - `<EditableImage>` avec upload direct vers Supabase Storage, prévisualisation instantanée, bibliothèque médias, repositionnement + zoom, et texte `Alt` SEO.
  - `<EditableIcon>`, modales **Header / Footer**, **SEO des pages** et **Blog**.
  - `<EditorBar>` avec barre flottante fixe en bas de l'écran (compteur de modifs, **Annuler**, **Brouillon**, **Aperçu**, **Publier**, **Déconnexion**).
- **Connecteur MCP universel (`[SITE_NAME] - MCP`)** :
  - Conforme Streamable HTTP / JSON-RPC (`OPTIONS`/`GET`/`POST`/`DELETE`, CORS, `notifications/*`).
  - Outils : `list_content_scopes`, `get_content`, `update_content` (avec option `as_draft`), `list_drafts`, `create_draft`, `publish_draft`, `upload_image_from_url`.
  - Aucune opération de suppression destructive.

---

## Sécurité intégrée

- Authentification `/edit` par cookie `HttpOnly`, `Secure` (prod), `SameSite=Lax`, signé **HMAC-SHA256** (`EDITOR_SECRET` ≥ 32 car.), expiration **4 heures**.
- Comparaison en temps constant (`SHA-256` + `crypto.timingSafeEqual`) sur `EDITOR_PASSWORD` (min. 16 car. en prod, refus si absent/vide) et `MCP_API_KEY` (min. 24 car. en prod).
- Protection anti-bot **Proof-of-Work SHA-256 locale** (style ALTCHA, zéro compte tiers, zéro cookie tiers) active sur `/edit`, combinée au **honeypot invisible**, au **rate limiting persistant** par IP dans Supabase (`cms_login_attempts`, 5 tentatives / 15 min, Upstash Redis optionnel) et au délai artificiel **700 ms** sur échec.
- Protection **CSRF** (`Origin` / `Host`) sur `POST` / `DELETE` de `/api/coreai-cms/*`.
- Isolation stricte `import "server-only"` sur `supabase.ts`, `storage.ts` et `auth.ts` (`SUPABASE_SERVICE_ROLE_KEY` jamais exposée côté client).
- Validation stricte **Zod**, anti-pollution de prototype (`__proto__`, `constructor`, `prototype`), payload max **1 Mo**.
- Upload d'images durci : **max 5 Mo**, whitelist stricte **`JPG / PNG / WebP / AVIF`** (**SVG bloqué** côté API, *magic bytes* et bucket Supabase Storage), renommage sûr, protection **SSRF** avec résolution DNS sur `upload_image_from_url` (bloque `http://`, `localhost`, IP privées et `169.254.x.x`).
- En-têtes HTTP de sécurité (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`).

---

## Contenu du kit

```text
CoreAICMS/
├── .github/workflows/
│   └── update-coreaicms.yml
├── CMS_RULES.md
├── DEPENDENCIES.md
├── env.example
├── GUIDE_CLIENT_TEMPLATE.md
├── INSTALL_PROMPT.md
├── README.md
├── scripts/
│   └── scan-containers.mjs
├── supabase/
│   ├── schema.sql
│   └── optional-ecommerce.sql
├── tests/
│   └── security.test.mjs
└── src/
    ├── coreai-cms/
    │   ├── auth.ts
    │   ├── pages.ts
    │   ├── security.ts
    │   ├── storage.ts
    │   ├── supabase.ts
    │   ├── validation.ts
    │   └── components/
    │       ├── ArticleDraftImage.tsx
    │       ├── BlogEditorModal.tsx
    │       ├── ChromeEditorModal.tsx
    │       ├── EditableIcon.tsx
    │       ├── EditableImage.tsx
    │       ├── EditableSection.tsx
    │       ├── EditableText.tsx
    │       ├── EditorBar.tsx
    │       ├── EditorProvider.tsx
    │       ├── SeoEditorModal.tsx
    │       └── index.ts
    └── app/
        ├── [slug]/page.tsx
        ├── edit/page.tsx
        ├── .well-known/
        │   ├── oauth-authorization-server/route.ts
        │   └── oauth-protected-resource/route.ts
        └── api/
            ├── coreai-cms/
            │   ├── auth/route.ts
            │   ├── drafts/route.ts
            │   ├── media/route.ts
            │   ├── save/route.ts
            │   └── upload/route.ts
            └── mcp/
                ├── route.ts
                ├── authorize/route.ts
                ├── register/route.ts
                └── token/route.ts
```

---

## Démarrage rapide

1. Copiez `CoreAICMS/` à la racine de votre projet Next.js.
2. Installez les dépendances : `npm install @supabase/supabase-js server-only zod lucide-react`.
3. Exécutez [supabase/schema.sql](./supabase/schema.sql) dans le **SQL Editor** de votre projet Supabase.
4. Suivez [INSTALL_PROMPT.md](./INSTALL_PROMPT.md) pour installer le socle et copier [CMS_RULES.md](./CMS_RULES.md) dans `AGENTS.md` / `.cursorrules` **avant** de créer la première page.
5. Configurez les variables d'environnement d'après [env.example](./env.example) dans `.env.local` et sur **Vercel** :
   - `NEXT_PUBLIC_SUPABASE_URL` : **Project Overview → Copy → Project URL**.
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` : **Project Settings → API Keys → Publishable key** (`sb_publishable_...`).
   - `SUPABASE_SERVICE_ROLE_KEY` : **Project Settings → API Keys → Secret keys** (copier `default` ou en créer une ; serveur uniquement).
6. Remettez [GUIDE_CLIENT_TEMPLATE.md](./GUIDE_CLIENT_TEMPLATE.md) personnalisé au client.

### Générer des secrets aléatoires (Windows / macOS / Linux)

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Lancer les tests unitaires de sécurité

```bash
node --test CoreAICMS/tests/security.test.mjs
```
