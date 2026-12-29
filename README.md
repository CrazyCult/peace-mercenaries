# PEACE — Field Office

Site autonome pour Vercel. HTML, CSS, JavaScript et une fonction Vercel intégrée pour envoyer les demandes vers Discord, sans dépendances npm, base de données ni abonnement supplémentaire. Les transactions se font uniquement dans Parlamentum.

## Déploiement

1. Créer un dépôt GitHub (par exemple `peace-mercenaries`).
2. Importer **le contenu** de ce dossier à la racine du dépôt, en conservant le dossier `assets`.
3. Dans Vercel, ajouter un projet et importer ce dépôt.
4. Choisir le preset **Other** (site statique). Ne pas définir de build command ni de dossier de sortie spécifique : la racine contient `index.html`.
5. Déployer.

Pour tester localement, ouvrir `index.html` ou lancer un serveur statique dans ce dossier (par exemple `python -m http.server 8000`). La fonction de copie peut nécessiter localhost ou HTTPS.

## Réglages

Le fichier `config.js` permet de modifier :

- le nom du contact dans Parlamentum ;
- une adresse Discord facultative ;
- les tarifs en or par 10 000 dégâts (valeur `null` : devis sur demande) ;
- le tarif journalier de standby ;
- le tableau des opérations terminées, par exemple un objet avec `title`, `date`, `service` et `damage`.

Les tarifs n'ont pas encore été définis : aucun taux provenant d'un concurrent n'est présenté comme un prix PEACE.

## Contrats et Discord

1. Dans Discord, créer un salon privé `#contracts`, puis **Paramètres du serveur → Intégrations → Webhooks → Nouveau webhook**. Choisir ce salon.
2. Copier l'URL du webhook.
3. Dans les paramètres du projet Vercel → **Environment Variables**, créer la variable secrète `DISCORD_WEBHOOK_URL` et y coller l'URL. Redéployer ensuite.

Ne jamais mettre l'URL du webhook dans le dépôt, le JavaScript public, ni la partager dans un salon public.

La fonction Vercel `api/contract.mjs` valide les données, désactive les notifications par mentions et transmet le contrat à Discord. Le formulaire confirme l'envoi seulement si Discord l'a accepté. Sans webhook configuré ou en cas d'erreur, le message reste disponible à copier pour le transmettre dans Parlamentum. Le formulaire ne réalise aucun paiement.

Protection basique : champ invisible anti-robots, validation serveur, contrôle de l'origine et limitation de fréquence par instance de fonction (non globale). Pour une limitation stricte en cas de spam, ajouter une règle de limitation Vercel Firewall sur `/api/contract`. Aucune promesse de disponibilité ou de victoire n'est affichée. Il n'y a pas d'espace administrateur : les modifications se font dans le dépôt, qui peut ensuite être redéployé automatiquement par Vercel.

Le nom, le logo et le contenu sont destinés à un groupe fictif de mercenaires du jeu Parlamentum, non à une prestation réelle.
