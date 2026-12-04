# Noël des jeunes — billetterie en ligne

Application de billetterie pour la Paroisse Saint Joseph Ouvrier de Sibassor (Kaolack). Le site public, les commandes, les paiements Wave, les tickets PDF/QR, l’administration et le contrôle à l’entrée sont réunis dans une application Next.js.

## Prérequis

- Node.js 20.9 ou supérieur et npm.
- PostgreSQL 14 ou supérieur (local ou hébergé).
- Le lien marchand Wave de l’événement pour rediriger les acheteurs vers le paiement.
- Un domaine HTTPS en production. L’URL de retour Wave doit être publiquement accessible en HTTPS.

## Installation locale

1. Installer les dépendances :

   ```bash
   npm install
   ```

2. Créer une base PostgreSQL `noel_des_jeunes`, puis copier `.env.example` vers `.env` et renseigner `DATABASE_URL`, `AUTH_SECRET` et `TICKET_SIGNING_SECRET`. En local, `DATABASE_URL` est la valeur de repli. En production, le code utilise `STORAGE_DATABASE_URL` en priorité, puis `STORAGE_URL`, et enfin `DATABASE_URL`. `APP_URL` peut indiquer l’URL HTTPS publique utilisée pour charger l’affiche des billets; sur Vercel, `VERCEL_URL` est utilisée automatiquement si `APP_URL` est absente.

   Générer les secrets d’application et de signature des billets aléatoirement (au moins 32 caractères). Ne pas les partager ni les committer.

3. Créer les tables et les paramètres de l’événement :

   ```bash
   npm run db:migrate:dev
   npm run db:seed
   ```

   Pour une base Neon neuve, la commande `npm run db:migrate` applique les migrations présentes sans en créer de nouvelles. Ne relancez pas l’initialisation sur une base qui contient déjà les tables.

   Alternative manuelle : collez le contenu de `schema.sql` dans le SQL Editor de Neon et exécutez-le une seule fois. Comme ce fichier représente déjà le schéma final, marquez ensuite les deux migrations comme appliquées afin que Prisma ne tente pas de recréer les tables :

   ```bash
   npm run db:baseline:init
   npm run db:baseline:quantity
   ```

   Ces commandes utilisent les mêmes variables `STORAGE_DATABASE_URL` / `STORAGE_URL` / `DATABASE_URL` que l’application. N’utilisez pas le SQL manuel et les migrations pour initialiser deux fois la même base.

   Le seed configure les catégories Prévente (1 000 FCFA) et Entrée (1 500 FCFA), ainsi que la date initiale du 26 décembre 2026 à 20 h. Les prix et paramètres de l’événement se changent ensuite depuis l’administration.

4. Créer le premier compte administrateur avec un mot de passe d’au moins 12 caractères :

   ```bash
   npm run admin:create -- organisateur@exemple.sn "un-mot-de-passe-long" "Organisateur"
   ```

5. Lancer l’application :

   ```bash
   npm run dev
   ```

   Pages : `/` (site public), `/admin` (administration), `/controle` (validation à l’entrée), `/retrouver` (récupération des tickets).

## Configuration Wave

1. Le lien marchand utilisé est défini dans `lib/wave.ts` (`WAVE_MERCHANT_PAYMENT_URL`). Il redirige l’acheteur vers Wave après l’enregistrement de sa commande.
2. Le site affiche le total calculé et la référence de commande. Le lien Wave actuel inclut un montant fixe de 1 000 ; il ne s’adapte pas au total de la commande. Vérifier que ce montant correspond à celui demandé avant de valider le paiement.
3. Le lien marchand ne transmet pas la référence à Wave et ne confirme pas le paiement automatiquement. Le client doit indiquer sa référence comme motif, ou envoyer sa capture avec la référence aux organisateurs. Après vérification du paiement, un administrateur ou organisateur valide la commande dans `/admin`; les billets sont alors émis.
4. Le parcours de vérification des anciennes sessions Checkout via `GET /v1/checkout/sessions/:id` et l’endpoint `POST /api/wave/webhook` restent disponibles pour les commandes qui possèdent déjà une session API. `WAVE_API_KEY`, `WAVE_REQUEST_SIGNING_SECRET` et `WAVE_WEBHOOK_SECRET` ne sont pas nécessaires pour la redirection vers le lien marchand.

Les redirections Wave exigent HTTPS, y compris pour un test depuis un téléphone. Pour les essais locaux, utilisez une URL de prévisualisation HTTPS ou un tunnel HTTPS approuvé.

## Variables d’environnement

| Variable | Obligatoire | Description |
| --- | --- | --- |
| `STORAGE_DATABASE_URL` | Oui sur Vercel si fournie par Neon | URL de connexion Neon; prioritaire |
| `STORAGE_URL` | Alternative sur Vercel | URL de connexion Neon; utilisée si `STORAGE_DATABASE_URL` est absente |
| `DATABASE_URL` | Oui en local; repli | URL PostgreSQL Prisma utilisée si les deux variables `STORAGE_*` sont absentes |
| `APP_URL` | Non sur Vercel | URL HTTPS publique pour charger l’affiche des billets ; Vercel utilise `VERCEL_URL` automatiquement si elle est absente |
| `AUTH_SECRET` | Oui | Secret aléatoire (32 caractères minimum) pour les sessions et liens PNG signés |
| `TICKET_SIGNING_SECRET` | Oui pour émettre des billets | Secret aléatoire (32 caractères minimum) pour signer les QR des billets |
| `ADMIN_PASSWORD` | Pour l’accès admin sans e-mail | Mot de passe principal Vercel (12 caractères minimum) ; l’ADMIN doit déjà exister en base |
| `WAVE_API_KEY` | Pour les anciennes sessions API | Clé Wave Checkout serveur |
| `WAVE_REQUEST_SIGNING_SECRET` | Selon la clé Wave | Signature des requêtes sortantes, si activée |
| `WAVE_WEBHOOK_SECRET` | Selon le canal webhook Wave | Secret de vérification des notifications signées |

Voir `.env.example` pour le modèle sans secret.

Au début de la création d’une commande, le serveur vérifie `AUTH_SECRET`, `TICKET_SIGNING_SECRET` (au moins 32 caractères chacun) et une URL PostgreSQL parmi `STORAGE_DATABASE_URL`, `STORAGE_URL` et `DATABASE_URL`, dans cet ordre. Les journaux indiquent les noms des variables et le problème détecté, jamais leurs valeurs. Le message « La configuration sécurisée des billets est incomplète » est réservé aux variables réellement absentes; une valeur présente mais invalide produit un message générique. Les variables `WAVE_API_KEY`, `WAVE_REQUEST_SIGNING_SECRET` et `WAVE_WEBHOOK_SECRET` ne sont pas requises par le lien marchand fixe actuellement utilisé ; elles ne servent qu’aux anciennes sessions Wave Checkout et aux webhooks signés.

## Paiements, billets et contrôle

- Une commande conserve le prix unitaire appliqué et les informations de chaque bénéficiaire avant la redirection vers Wave.
- Les confirmations sont idempotentes ; la génération des billets et le paiement sont enregistrés dans une transaction PostgreSQL.
- Chaque ticket a un numéro séquentiel unique `NDJ-000001`. Après validation du paiement, le client peut télécharger le PNG ou PDF depuis la page de commande; les tickets peuvent aussi être retrouvés depuis `/retrouver`. Les billets déjà émis au format `NDJ-AAAA-000001` restent valides. Les PNG et PDF reprennent l’affiche et affichent le numéro, le nom complet, le téléphone et la date d’achat; ils sont générés à la demande, sans QR. Le contrôle se fait par saisie du numéro; les anciens QR restent scannables.
- Le lien PNG est signé, lié au billet et expire après 24 heures. Le client peut en générer un nouveau depuis la page de commande ou `/retrouver`; l’administration peut le copier depuis la billetterie.
- Le PDF A6 est généré à la demande et protégé par une preuve d’accès de commande. Pour retrouver les billets, l’acheteur fournit la référence de commande et le numéro de téléphone.
- Le scan et la recherche manuelle à l’entrée marquent atomiquement un ticket valide comme utilisé. Un second scan est rejeté.
- Le taux de requêtes sensible est limité en mémoire par instance. Pour un déploiement multi-instance, ajoutez également une limitation partagée (par exemple à la couche proxy/WAF ou via Redis).

## Administration et déploiement

- `ADMIN` peut modifier les informations de l’événement et tarifs, exporter le CSV et créer des comptes.
- `ORGANIZER` accède au tableau de bord et aux réglages.
- `CHECK_IN` ne peut que vérifier et marquer les tickets utilisés.
- `/admin` accepte les comptes existants; le mot de passe principal `ADMIN_PASSWORD` permet aussi d’ouvrir le premier compte `ADMIN` sans saisir d’e-mail. Vérifier le paiement avant de cliquer sur « Valider le paiement ».
- Les mots de passe sont hachés avec bcrypt ; les sessions sont des cookies HTTP-only, SameSite strict et Secure en production.
- Sur Vercel, dans **Settings > Environment Variables**, vérifier en **Production** que l’intégration Neon fournit `STORAGE_DATABASE_URL` ou `STORAGE_URL`. Si ces noms n’existent pas, définir `DATABASE_URL` avec la chaîne de connexion PostgreSQL Neon. Ajouter également `AUTH_SECRET` et `TICKET_SIGNING_SECRET` (générer chacun avec `openssl rand -hex 32`), puis les autres variables requises listées plus haut. Ne jamais copier les valeurs dans le code ou les journaux.
- Avant de redéployer, appliquer les migrations à la base de production avec `npm run db:migrate` (après avoir rendu disponibles les variables de Production localement, par exemple via les variables d’environnement du terminal ou `vercel env pull`). Le déploiement Vercel doit ensuite être relancé. La commande `db:migrate` est l’équivalent sécurisé de `prisma migrate deploy` avec résolution automatique des noms `STORAGE_*`.
- Utiliser un PostgreSQL persistant et sauvegardé. Le stockage PDF est à la demande : aucun fichier temporaire n’est nécessaire sur l’instance.

## Commandes utiles

```bash
npm run typecheck
npm run lint
npm run build
npm run db:seed
npm run db:migrate
npm run db:migrate:dev
```

Le compte de contrôle QR requiert un navigateur compatible caméra et une origine HTTPS. La saisie du numéro du ticket reste disponible si la caméra n’est pas accessible.
