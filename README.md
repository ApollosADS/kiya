# KIYA — maquette interactive des interfaces

Maquette HTML statique des interfaces KIYA (livraison urbaine à Cotonou) : données fictives, montants en FCFA, aucun envoi réel (SMS, paiements et notifications sont simulés).

## Ouvrir la maquette

Point d'entrée : **`index.html`** (portail qui relie tous les écrans).

- **En ligne** : si GitHub Pages est activé sur cette branche, ouvrez l'adresse publiée puis `index.html`.
- **En local** : téléchargez le dépôt, puis lancez un petit serveur dans le dossier, par exemple `python -m http.server 8765`, et ouvrez <http://localhost:8765>.
  Ouvrir les fichiers directement (double-clic) fonctionne pour la plupart des écrans, mais la démonstration partagée (course KY-00258) est plus fiable via un serveur.

Les écrans mobiles s'affichent dans un téléphone Google Pixel 8 sur ordinateur, et en plein écran sur téléphone.

## Contenu

| Dossier | Interfaces |
| --- | --- |
| `client-*` | Application client particulier : présentation, connexion, création de livraison, paiement Mobile Money, suivi, historique, notation, profil |
| `partner-*` | Espace entreprise partenaire : commandes, détail, points de collecte, factures, statistiques, profil |
| `courier-*` | Application livreur KIYA Pro : missions, navigation, scan QR, code de secours, preuves, revenus, profil |
| `web-tracking` | Suivi destinataire sans compte (lien temporaire) |
| `admin-*` | Back-office KIYA Control : vue d'ensemble, supervision, commandes, livreurs, clients, paiements, rapports, rôles, paramètres |
| `web-*` | Site vitrine |
| `design-system` | Référence des composants (couleurs, typographie, boutons, statuts…) |
| `assets` | Feuilles de style, scripts et images communs |

## Démonstration

La course **KY-00258** est partagée entre les interfaces (client, livreur, destinataire, administration). L'état est conservé dans le navigateur ; le portail permet de le réinitialiser.
