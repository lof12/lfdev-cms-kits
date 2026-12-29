# Dépendances requises par `CoreAICMS`

`CoreAICMS` repose sur **Next.js (App Router)**, **Supabase (Postgres + Storage + RLS)** et un jeu minimal de dépendances éprouvées.

## Dépendances npm

| Paquet | Rôle |
| :--- | :--- |
| `@supabase/supabase-js` | Client Supabase Postgres & Storage (lecture publique + écriture `service_role` côté serveur) |
| `server-only` | Garde-fou Next.js garantissant que `supabase.ts`, `storage.ts` et `auth.ts` ne sont jamais importés dans le bundle client |
| `zod` | Validation stricte des payloads sur les routes API `/api/coreai-cms/*` |
| `lucide-react` | Icônes UI de la barre d'édition, modales et composant `EditableIcon` |
| `next` (App Router 14+) | Routes API, cookies serveur `next/headers`, `next/cache` (`unstable_cache`, `revalidateTag`, `revalidatePath`), `next/navigation` |
| `react` / `react-dom` (18 ou 19) | Composants clients et contexte `EditorProvider` |
| `tailwindcss` (v3 ou v4) | Styles de la page `/edit`, barre d'édition et modales |
| `@aws-sdk/client-s3` *(optionnel)* | Uniquement si vous choisissez **Cloudflare R2 (`S3_*`)** au lieu de Supabase Storage |

### Commande d'installation

```bash
npm install @supabase/supabase-js server-only zod lucide-react
```

## APIs Node.js natives utilisées
- `node:crypto` (HMAC-SHA256, `timingSafeEqual`, `randomBytes`)
- `node:dns/promises` (résolution DNS anti-SSRF sur `upload_image_from_url`)
- `node:path` / `node:fs` (sanitisation de noms de fichiers et script d'audit `scan-containers.mjs`)

Aucune dépendance GitHub ni service CMS payant n'est requis.
