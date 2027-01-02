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
- les tarifs en or par 10 000 dégâts (valeur `null` : devis sur demande) pour Battle support et Naval support.

Les tarifs n'ont pas encore été définis : aucun taux provenant d'un concurrent n'est présenté comme un prix PEACE.

## Contrats et Discord

1. Dans Discord, créer un salon privé `#contracts`, puis **Paramètres du serveur → Intégrations → Webhooks → Nouveau webhook**. Choisir ce salon.
2. Copier l'URL du webhook.
3. Dans les paramètres du projet Vercel → **Environment Variables**, créer la variable secrète `DISCORD_WEBHOOK_URL` et y coller l'URL. Redéployer ensuite.

Ne jamais mettre l'URL du webhook dans le dépôt, le JavaScript public, ni la partager dans un salon public.

La fonction Vercel `api/contract.mjs` valide les données (Battle support et Naval support : camp et dégâts ; Rebellion services : région non capitale confirmée, 1 à 5 soutiens, paiement en or, coût de jeu de 50 G par soutien hors déplacement et rémunération ; lien HTTP/HTTPS facultatif), transmet le contrat à Discord, lien compris, et ajoute une mention `@here`. Pour notifier tous les membres du salon, définir `DISCORD_NOTIFY_MENTION` à `@everyone` dans Vercel, puis redéployer. Seule cette mention contrôlée côté serveur est autorisée ; les textes des visiteurs restent dans la fiche du contrat. Le formulaire confirme l'envoi seulement si Discord l'a accepté. Sans webhook configuré ou en cas d'erreur, le message reste disponible à copier pour le transmettre dans Parlamentum. Le formulaire ne réalise aucun paiement.

Protection basique : champ invisible anti-robots, validation serveur, contrôle de l'origine et limitation de fréquence par instance de fonction (non globale). Pour une limitation stricte en cas de spam, ajouter une règle de limitation Vercel Firewall sur `/api/contract`. Aucune promesse de disponibilité ou de victoire n'est affichée. La publication des modifications reste réservée aux personnes ayant accès au dépôt GitHub.

Le nom, le logo et le contenu sont destinés à un groupe fictif de mercenaires du jeu Parlamentum, non à une prestation réelle.

## Roster et historique des batailles

Le fichier `data/records.json` contient les opérateurs et les batailles. Pour l'éditer sans code :

1. Ouvrir la page `/editor` du site. Elle charge les données publiées.
2. Ajouter ou supprimer des opérateurs et batailles, renseigner les statistiques connues et les contributions individuelles.
3. Cliquer sur **Copier le JSON**, puis sur **Modifier sur GitHub**. Remplacer le contenu du fichier par le JSON copié, puis cliquer sur **Commit changes**. Vercel redéploie automatiquement le site.

L'éditeur ne dispose pas d'un accès en écriture au dépôt et ne publie pas directement. Les changements sont temporaires tant qu'ils ne sont pas exportés. Il est également possible de télécharger/importer le JSON. Les IDs des membres restent stables ; supprimer un membre du roster ne supprime pas ses contributions historiques.

`Career DMG` désigne le total de carrière du jeu saisi manuellement. `PEACE DMG` est calculé à partir des contributions individuelles enregistrées dans les batailles, pas d'après le total de carrière. Les statistiques inconnues restent vides ; aucun résultat n'est inventé.

## PEACE Sync

L'onglet « Peace » de l'extension Parlamentum Brain ajoute ou retire les mercenaires et envoie, une fois par jour, leurs statistiques et leurs batailles à la fonction `api/peace.mjs` de ce site. Le site lit ces données (`syncUrl` dans `config.js`) et les fusionne avec `data/records.json` :

- un membre présent des deux côtés est reconnu par son nom en jeu ; les statistiques du jeu remplacent celles saisies à la main ;
- une bataille saisie à la main reste affichée, sauf si son lien est celui d'une bataille synchronisée ;
- si le serveur ne répond pas, le site affiche seulement `data/records.json`.

L'extension (Brain 0.19.0 ou plus récente) envoie aussi, dans la même mise à jour quotidienne, le **classement des guerriers** : le top 50 mondial sans les joueurs inactifs, et la place de chaque mercenaire du roster. Le serveur recalcule l'indice à partir du niveau et de la Force : dégâts moyens d'une frappe à énergie pleine, armes T1, sans bonus ni critique. L'envoi se fait seulement quand un joueur qui a le code PEACE a le jeu ouvert ; la date du dernier relevé est affichée en haut de la page `/ranking` (`ranking.html`, `ranking.js`).

Réglage dans le projet Vercel, une seule fois :

1. **Storage** : relier une base « Upstash for Redis » au projet (les variables `KV_REST_API_URL` et `KV_REST_API_TOKEN` sont créées automatiquement).
2. **Settings → Environment Variables** : créer `PEACE_KEY`, un code long et difficile à deviner.
3. Redéployer, puis saisir ce même code dans l'onglet Peace de l'extension.

Toute personne qui a ce code peut modifier le roster. Tests : `node --test test/peace.test.mjs`.

L'extension lit uniquement ce que le jeu affiche déjà. Aucun cookie ni jeton du jeu n'est envoyé au serveur ou au site.

## Calculateur et navires

La page `/calculator` propose deux types de combat : terrestre ou assaut naval (armes et drones), et débarquement naval (navires seulement, en attaque comme en défense). Règles du [Book](https://book.parlamentum.org/docs/en/war) : blocs entiers de 40 énergie, un navire frappe comme 4,4 armes de son tier. Tests : `node --test test/naval.test.mjs`.

## Langues du site

Le sélecteur du menu propose les 12 langues de l'interface de Parlamentum. L'anglais est la langue par défaut ; le choix est mémorisé localement dans le navigateur. Les textes publics, le formulaire, les messages de statut et les statistiques sont traduits par `translations.js` et `i18n.js`. Les noms et textes libres des joueurs restent tels qu'ils sont saisis. Les demandes Discord et les messages à copier restent en anglais pour faciliter la gestion des contrats. L'éditeur interne `/editor` reste en français.
