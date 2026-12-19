# Chroniques — plateforme de JDR

Application Next.js + Supabase, conçue pour être déployée sur Vercel.

## Fonctionnalités du socle
- Connexion Google via Supabase Auth.
- Campagnes ouvertes, créées par un administrateur.
- Inscription à une campagne et limite d'un personnage par utilisateur/campagne (contrainte SQL).
- Classes configurables avec statistiques de départ JSON.
- Fiche personnage : prénom, nom, classe, histoire, statistiques extensibles.
- Inventaire avec nom, description et quantité.
- RLS Supabase : joueurs limités à leurs données, administration réservée au rôle `admin`.

## Installation locale
1. Installer Node.js 20 ou plus récent.
2. `npm install`
3. Copier `.env.example` vers `.env.local` et renseigner l'URL Supabase et la clé anon.
4. Exécuter `supabase/migrations/0001_initial_schema.sql` dans le SQL Editor de Supabase.
5. Dans Supabase > Authentication > Providers, activer Google et renseigner les identifiants OAuth Google.
6. Ajouter les URL de redirection Supabase : `http://localhost:3000/auth/callback` et l'URL de production `https://TON-DOMAINE.vercel.app/auth/callback`.
7. `npm run dev`

## Donner le rôle administrateur
1. Connecte-toi une première fois sur le site avec ton compte Google.
2. Dans Supabase SQL Editor, exécute la requête en bas du fichier `supabase/migrations/0001_initial_schema.sql`, en remplaçant `TON-EMAIL-GOOGLE` par l'adresse de ton compte.
3. Recharge le site. Le lien Administration apparaît dans la navigation.

Ne jamais donner le rôle admin depuis le navigateur. La promotion se fait uniquement depuis l'environnement Supabase de confiance.

## Déploiement GitHub + Vercel
- Pousser ce dossier dans un dépôt GitHub.
- Importer le dépôt dans Vercel.
- Ajouter `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` dans les variables d'environnement Vercel.
- Déployer puis ajouter l'URL Vercel aux URL de redirection autorisées dans Supabase Auth.

## Couvertures de campagne
La première version accepte une URL d'image publique. Le branchement de l'upload direct vers Supabase Storage pourra être ajouté ensuite.

## Notes de sécurité / périmètre
- Les politiques RLS constituent la frontière de sécurité ; ne jamais exposer une clé `service_role` dans le navigateur.
- Les classes sont gérées par l'administrateur. Les stats de départ sont copiées dans le personnage à sa création ; changer ensuite la classe ne réinitialise pas les statistiques.
- Les joueurs peuvent modifier leur propre fiche et inventaire. L'administrateur peut gérer toutes les fiches et inventaires.
