# Confidentialité de Cadre Libre

Le lecteur démarre vide. Le projet ne fournit aucun serveur de collecte, service d’analyse d’audience, publicité ou portefeuille. Une galerie locale sans programme tiers peut fonctionner hors ligne.

Si tu relies Drive, la TV contacte Google Apps Script par HTTPS au démarrage, à l’actualisation, pour lire une image ou précharger la suivante. Google traite ces requêtes. Ton script vérifie le secret, lit le dossier choisi et renvoie la liste, les métadonnées et les images ou aperçus demandés. Il peut demander une autorisation Google plus large que le dossier. Vérifie le code avant de l’autoriser. Les quotas et conditions de Google s’appliquent.

La TV garde les réglages, les orientations par œuvre, la liste et la liaison avec son secret dans le stockage local de la WebView, sans chiffrement applicatif. Le cache IndexedDB vise 96 Mio d’images. Toute personne ayant le lien complet peut lire les images. Ne publie jamais de capture du lien, de journaux privés ou de clé dans un ticket.

**Source → Déconnecter Drive** retire la liaison et la liste, réinitialise les favoris et masquages et demande l’effacement du cache. Pour céder ton appareil, efface également les données de l’application dans les paramètres Fire TV. Pour révoquer une liaison côté Google, supprime CLE_CADRE et désactive le déploiement comme décrit dans DRIVE.txt. Les copies déjà obtenues restent chez leurs destinataires.
