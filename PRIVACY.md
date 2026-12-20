# Confidentialité de Cadre Libre

Le lecteur démarre vide. Le projet ne fournit aucun serveur de collecte, service d’analyse d’audience, publicité ou portefeuille. Une galerie locale sans programme tiers peut fonctionner hors ligne.

Si tu relies Drive, la TV contacte Google Apps Script par HTTPS au démarrage, à l’actualisation (toutes les 15 minutes par défaut lorsque la lecture le permet, désactivable sous Source), pour lire une image ou précharger la suivante. Google traite ces requêtes. Ton script vérifie le secret, lit le dossier choisi et renvoie la liste, les métadonnées et les images ou aperçus demandés. Il peut demander une autorisation Google plus large que le dossier. Vérifie le code avant de l’autoriser. Les quotas et conditions de Google s’appliquent.

La TV garde les réglages, les orientations par œuvre, la liste et la liaison avec son secret dans le stockage local de la WebView, sans chiffrement applicatif. Le cache IndexedDB vise 96 Mio d’images. Toute personne ayant le lien complet peut lire les images. Ne publie jamais de capture du lien, de journaux privés ou de clé dans un ticket.

**Source → Déconnecter Drive** retire la liaison et la liste, réinitialise les favoris et masquages et demande l’effacement du cache. Pour céder ton appareil, efface également les données de l’application dans les paramètres Fire TV. Pour révoquer une liaison côté Google, supprime CLE_CADRE et désactive le déploiement comme décrit dans DRIVE.txt. Les copies déjà obtenues restent chez leurs destinataires.

## Sources facultatives

TokenScan reçoit l’adresse publique Bitcoin saisie à chaque actualisation. Cadre conserve les noms des actifs compatibles. Le CDN Counterparty reçoit le nom de la carte chargée. Si tu configures Alchemy, Google Apps Script conserve l’adresse publique EVM et la clé API dans ses propriétés. Alchemy reçoit ces deux valeurs, le réseau demandé et les requêtes de pagination. La TV conserve les références et les liens d’images. Toute personne disposant de la liaison Drive peut également solliciter ces requêtes si elles sont configurées.

Les hébergeurs de médias voient ton adresse IP et les ressources demandées, y compris lors du préchargement. Une version personnalisée avec des contrats peut transmettre le contrat et le numéro du jeton à PublicNode. Lors de la réouverture d’une sélection, le lecteur peut recharger ses images. Les inventaires eux-mêmes sont actualisés manuellement.

Source → Oublier les inventaires retire les listes TokenScan et Alchemy et vide le cache applicatif. Les favoris, rotations et réglages peuvent conserver des identifiants. Déconnecter Drive efface aussi la liste Alchemy. Les données du projet Google doivent être gérées séparément.

## Télécommande locale facultative

Le serveur de la Fire TV reste éteint jusqu’à l’activation explicite dans **☰ → Téléphone**. Il écoute sur une adresse IPv4 privée du Wi-Fi ou du réseau filaire et sur un port temporaire. Le QR code est calculé localement. Un secret aléatoire passe dans le fragment du lien, puis dans un en-tête des requêtes. Le navigateur tente de retirer le fragment de la barre d’adresse et le garde dans le stockage de session de l’onglet. L’application qui scanne le code peut aussi garder une trace du lien.

**Le trafic local HTTP est lisible et modifiable sur le réseau.** Utilise seulement un réseau de confiance. Toute personne disposant du code et d’un accès au réseau peut lire le catalogue visible, ses métadonnées et ses miniatures, consulter ou modifier les favoris et les expositions, puis contrôler la lecture. Plusieurs téléphones peuvent partager cette session. Ne partage jamais une capture du QR code. Le téléphone reçoit des identifiants temporaires, sans champ contenant la liaison Drive, une clé API, l’identifiant d’un fichier Drive ou l’URL originale du média. Le texte des titres, cartels et noms d’expositions peut lui-même révéler des informations privées.

La TV conserve les expositions et leur ordre dans le stockage local de la WebView. Le chargement des miniatures utilise les images locales ou déjà en cache. Sélectionner une œuvre distante peut déclencher sur la TV les requêtes habituelles vers sa source. La télécommande ne permet ni de saisir une nouvelle URL ni d’effacer les fichiers Drive.

Pour révoquer tous les téléphones, utilise **☰ → Téléphone → Déconnecter le téléphone**, ou quitte l’application. Masquer le QR code seul laisse la session active. Le serveur s’arrête aussi après 30 minutes sans commande ni chargement de liste. Les interrogations automatiques sur la lecture et les demandes de miniatures ne prolongent pas la session. Ferme l’onglet du téléphone après usage. La révocation ne supprime pas les copies déjà reçues.
