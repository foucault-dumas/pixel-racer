# Notifications de tour

Option séparée du petit son dans l’onglet. Chaque joueur active les alertes pour chaque course et appareil, après avoir autorisé les notifications du navigateur. Un clic sur l’alerte rouvre la course avec son Bic. Aucun numéro de téléphone ni compte supplémentaire.

## Activer en production (une seule fois)

1. Dans Supabase → SQL Editor, exécuter le contenu de `supabase/migrations/202612040001_turn_push.sql`. Cette migration ajoute la table privée `pixel_racer_push` et sa fonction d’écriture. Elle ne modifie ni les courses ni leurs identités. Ne pas réexécuter la migration initiale du multijoueur.
2. Exécuter localement `node scripts/generate-push-keys.js`. Le fichier `.env.push.local` contient les trois valeurs à copier dans Vercel → projet Pixel Racer → Settings → Environment Variables, **Production uniquement** :
   - `PUSH_ENABLED` : `true`.
   - `PUSH_PUBLIC_KEY` : clé publique, peut être visible par le navigateur.
   - `PUSH_PRIVATE_KEY` : type Secret (anciennement Sensitive). Ne jamais la publier ni utiliser un nom commençant par `VITE_`.
3. Fusionner la PR : le déploiement Vercel utilisera les nouvelles variables. Si la fusion a déjà eu lieu, redéployer la production après avoir ajouté les variables. Conserver les mêmes clés lors des futurs déploiements : les abonnements leur sont liés.

Sans ces réglages, les parties restent jouables ; les notifications sont désactivées. Les aperçus Vercel ne doivent pas recevoir les variables Push de production : ils ne doivent pas notifier les vraies courses.

## Pour chaque joueur

- Ordinateur et Android compatibles : ouvrir sa course, section **Quand c’est mon tour**, cliquer **Me prévenir quand c’est mon tour**, puis autoriser les notifications.
- iPhone/iPad : garder son lien personnel, **Partager → Ajouter à l’écran d’accueil**, ouvrir cette icône. Si la course manque, utiliser **Retrouver ma course avec mon lien personnel** sur l’accueil. Activer ensuite les notifications dans la course. iOS/iPadOS 16.4 ou ultérieur est nécessaire.
- **Envoyer une notification test** vérifie la réception sur l’appareil (trois essais maximum par heure). L’autorisation du navigateur et les réglages de notifications du système restent nécessaires.
- **Couper les alertes de cette course** ne désactive pas les autres courses ni le petit son. Activation par appareil, cinq appareils maximum pour un même joueur dans une course.

## Vérification après déploiement

Activer les alertes sur deux appareils, envoyer une notification test, puis fermer l’onglet du prochain joueur. Jouer le coup précédent sur l’autre appareil : seul le prochain joueur doit recevoir l’alerte. La toucher doit retrouver sa place et l’état actuel. Vérifier aussi le placement suivi du premier coup (pas de double alerte), le refus de permission, la désactivation et une course existante. Faire au moins un essai réel sur iPhone installé et un sur ordinateur ou Android.

Les tests automatiques couvrent les autorisations, les erreurs d’envoi, les changements de tour, le retour au bon Bic et les droits PostgreSQL. Ils ne remplacent pas un essai de livraison par Apple/Google/Mozilla sur un vrai appareil.

## Débloquer l’activation

« Garder mon lien personnel » ouvre une fenêtre devant le jeu et les options, même pendant une course sur mobile. Copier le lien, puis le coller dans ses notes. Si la copie automatique échoue, le lien est sélectionné et une instruction permet de le copier manuellement. Fermer la fenêtre retrouve les options sans changer le tour.

Une demande fermée sans réponse est distincte d’un refus. Sur Edge, ouvrir les informations à gauche de l’adresse → Site settings → Notifications → Allow. Revenir au jeu et cliquer « J’ai autorisé : réessayer ». L’autorisation est relue au retour sur la page ; le jeu ne peut pas la changer à la place du joueur.

Si le site est déjà sur Allow mais affiche « Registration failed - permission denied », l’inscription au service Push est refusée à une étape ultérieure. Vérifier Windows → Paramètres → Système → Notifications, l’interrupteur général et celui de Microsoft Edge s’il apparaît. Utiliser une fenêtre normale, recharger le jeu, puis réessayer. Une restriction du navigateur ou d’un poste géré peut également être en cause ; ne pas changer les clés Supabase/Vercel pour cette erreur locale. La réception effective doit ensuite être vérifiée avec le bouton de test.

## Fonctionnement et limites

Après sauvegarde atomique du coup, Vercel prolonge la fonction avec `waitUntil` pour envoyer l’alerte sans attendre dans la réponse du jeu. Le moteur de course reste inchangé. Les doublons de commandes et les coups refusés ne déclenchent pas de nouvel envoi. Le placement et le premier déplacement constituent le même tour.

L’envoi est au mieux : une panne réseau, un arrêt de fonction, une économie de batterie ou les réglages système peuvent retarder ou empêcher une alerte. Il n’y a pas de file persistante de réessais ni de relance périodique. Une alerte non livrée expire après 24 heures ; les nouvelles alertes d’une même course remplacent les précédentes quand le service le permet. Ouvrir une ancienne alerte charge toujours l’état actuel. Les abonnements expirés (404/410) sont supprimés lors d’un envoi.

Les abonnements sont réservés au serveur, sous RLS sans droits anonymes/authentifiés. L’API vérifie le Bic et ne permet de modifier que ses propres alertes. Elle limite les requêtes, les tests et les destinations autorisées aux services Push connus. Les notifications sont chiffrées par Web Push. Elles contiennent le numéro de course, le numéro de joueur et les prénoms affichés ; **aucun lien personnel ni secret de joueur**. Le secret permettant la reprise reste dans le stockage de l’appareil et n’est ajouté au lien qu’au clic. Les prénoms peuvent apparaître sur l’écran verrouillé, selon les réglages système.

Le service worker traite uniquement les notifications : aucun cache des pages ou interception des requêtes de jeu. Il ne peut donc pas conserver une ancienne version du circuit ou servir des coups hors ligne. Si le stockage de l’appareil est effacé, le lien personnel reste nécessaire pour retrouver sa place.

## Désactivation / retour arrière

Passer `PUSH_ENABLED` à `false` dans Vercel puis redéployer coupe les envois sans affecter les courses. La table additive peut rester en place si la PR est annulée. Les notifications déjà remises au service du navigateur peuvent encore arriver jusqu’à leur expiration. Supprimer la table est inutile pour revenir à la version précédente.

Références : [Web Push sur iPhone/iPad](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/), [Vercel waitUntil](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package), [Web Push](https://github.com/web-push-libs/web-push).
