# Mythoria — V1

Application privée de jeu de rôle sur table : connexion Google, campagnes, fiches de personnage et inventaires, avec un espace administrateur.

## 1. Pré-requis

- Node.js 20 ou plus récent
- Un projet Supabase
- Un compte Google Cloud pour OAuth

## 2. Installation locale

```bash
npm install
cp .env.example .env.local
# Sous Windows PowerShell : Copy-Item .env.example .env.local
```

Le fichier `.env.local` est créé sur ton ordinateur à partir du modèle `.env.example`. Il ne doit pas être envoyé sur GitHub : il est ignoré par `.gitignore`.

Renseigne ensuite les deux variables dans `.env.local` :

```env
VITE_SUPABASE_URL=https://TON-PROJET.supabase.co
VITE_SUPABASE_ANON_KEY=TA_CLE_ANON
```

Tu trouveras ces valeurs dans Supabase > Project Settings > API. La clé `anon` / publishable est prévue pour être utilisée côté navigateur ; **ne mets jamais la clé `service_role` dans le site**.

Démarre le site :

```bash
npm run dev
```

## 3. Préparer Supabase

1. Ouvre ton projet Supabase.
2. Va dans **SQL Editor**.
3. Colle et exécute le contenu de `supabase/schema.sql`.
4. Va dans **Authentication > Providers > Google** et active Google.
5. Configure les identifiants OAuth Google (Client ID et Client Secret) dans Supabase.
6. Dans **Authentication > URL Configuration**, ajoute l'URL locale `http://localhost:5173` dans les Redirect URLs. Tu ajouteras ensuite l'URL Vercel de production, par exemple `https://ton-site.vercel.app/**`.

### Configurer Google Cloud

Dans Google Cloud Console, crée un identifiant OAuth de type **Application Web**. Dans les URI de redirection autorisés, ajoute l'URL de callback affichée par Supabase dans la configuration du fournisseur Google. Copie le Client ID et le Client Secret dans Supabase (pas dans le fichier `.env.local`).

## 4. Mettre ton compte en administrateur

1. Lance le site et connecte-toi une première fois avec ton compte Google.
2. Dans Supabase > **SQL Editor**, exécute cette requête en remplaçant l'adresse par celle de ton compte Google :

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users
  where lower(email) = lower('TON-EMAIL-GOOGLE')
);
```

3. Déconnecte-toi puis reconnecte-toi (ou recharge la page). L'entrée **Administration** apparaîtra dans le menu.

Le rôle est stocké dans `profiles` et vérifié par les politiques RLS de Supabase. Un utilisateur standard ne dispose d'aucune politique lui permettant de modifier son propre rôle.

## 5. Déployer sur Vercel

1. Envoie le dossier sur un dépôt GitHub.
2. Dans Vercel, importe le dépôt.
3. Le framework Vite est détecté automatiquement. Build command : `npm run build`. Output directory : `dist`.
4. Dans Vercel > Settings > Environment Variables, ajoute `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
5. Redéploie après avoir ajouté les variables.
6. Ajoute ton URL Vercel dans les Redirect URLs Supabase.

Le fichier `vercel.json` gère les réécritures nécessaires au fonctionnement de l'application.

## Fonctionnalités présentes

- Connexion / déconnexion via Google.
- Liste des campagnes accessibles aux utilisateurs connectés.
- Création, modification et suppression des campagnes (admin).
- Image de couverture via URL.
- Une fiche personnage par utilisateur et par campagne (contrainte unique en base).
- Statistiques de base : PV, force, dextérité, intelligence et défense.
- Inventaire personnel : ajout, modification et suppression d'objets et quantités.
- Consultation et gestion des fiches et inventaires par l'administrateur.
- Sécurité des données avec Row Level Security (RLS).

## Notes V1

- Les images de couverture sont renseignées par URL. L'upload direct dans Supabase Storage pourra être ajouté dans une prochaine version.
- Le modèle de fiche est volontairement générique : les systèmes de jeu et statistiques spécifiques pourront être adaptés plus tard.
- L'accès au site est réservé aux utilisateurs connectés ; pense à ne partager le lien qu'avec ton groupe pour cette première version.
