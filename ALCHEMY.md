# Lire les NFT d’une adresse avec Alchemy

Cette option ajoute un inventaire Ethereum, Polygon, Base, Optimism et Arbitrum à la passerelle personnelle de Cadre. Elle fonctionne en lecture seule. La galerie embarquée et le lecteur Drive restent utilisables sans clé Alchemy.

## Configuration privée

1. Si tu n’as pas encore de passerelle, suis les étapes de **DRIVE.txt** avec le fichier **Cadre.gs de cette version**. Si tu en utilises déjà une, remplace le contenu de Code.gs par ce fichier et conserve ta propriété `CLE_CADRE`.
2. Crée une application dédiée dans le [tableau de bord Alchemy](https://dashboard.alchemy.com/) en suivant le [guide officiel](https://www.alchemy.com/docs/create-an-api-key). Vérifie les réseaux autorisés, l’accès à NFT API et les quotas de ton offre. Copie la clé de cette application.
3. Dans Google Apps Script, ouvre **Paramètres du projet → Propriétés du script**. Ajoute les deux lignes suivantes et enregistre.

   | Propriété | Valeur |
   | --- | --- |
   | `ALCHEMY_KEY` | La clé API de l’application Alchemy |
   | `ADRESSE_EVM` | L’adresse publique du compte, au format 0x suivi de 40 chiffres hexadécimaux. Utilise la même adresse sur les cinq réseaux. |

4. Si le code a changé, ouvre **Déployer → Gérer les déploiements**, modifie le déploiement existant, choisis **Nouvelle version** et déploie. Le lien existant peut alors rester sur la TV. Pour une première installation, termine la liaison décrite dans **DRIVE.txt**.
5. Lance l’actualisation Alchemy dans Cadre. Sur la TV, le seul secret de liaison est `CLE_CADRE`. Ne saisis jamais la clé Alchemy, une clé privée de portefeuille ou une phrase de récupération sur la TV.

## Portée et limites

Google Apps Script transmet à Alchemy l’adresse publique à consulter, le réseau demandé et la clé API du projet. Les personnes pouvant modifier le projet Apps Script ont accès à ses propriétés. Garde le projet et le lien de liaison privés. Ce lien permet aussi de solliciter tes quotas API.

La passerelle demande les [NFT du compte](https://www.alchemy.com/docs/reference/nft-api-endpoints/nft-api-endpoints/nft-ownership-endpoints/get-nf-ts-for-owner-v-3) par pages de 100 et filtre les actifs signalés comme spam. Elle envoie au lecteur les titres, les collections, les références des jetons et les liens d’image disponibles. La TV peut ensuite contacter les hébergeurs autorisés. Certains visuels manquent, dépendent d’un hébergeur externe ou correspondent à une affiche fixe. Le relais n’exécute aucun programme issu des métadonnées.

| État du relais | À vérifier |
| --- | --- |
| `ALCHEMY_CONFIG` | Propriétés manquantes, adresse mal formée, clé refusée ou réseau non autorisé |
| `ALCHEMY_RATE` | Limite de requêtes atteinte. Attends avant de relancer. |
| `ALCHEMY_ERROR` | Réponse indisponible ou invalide. Vérifie le déploiement et réessaie ultérieurement. |

Pour arrêter les prochaines consultations, supprime `ALCHEMY_KEY` des propriétés. Si la clé a été exposée, révoque-la également chez Alchemy. Les images déjà téléchargées peuvent rester sur la TV.
