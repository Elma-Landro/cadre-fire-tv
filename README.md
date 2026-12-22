# Cadre Libre · Fire TV

Un écran, une œuvre à la fois. Cadre Libre transforme un écran HDMI relié à une Fire TV sous Fire OS en cadre numérique. La galerie est vide au premier lancement. Choisis tes images sur Google Drive ou consulte une adresse publique avec TokenScan, Routescan ou Alchemy. Aucun portefeuille à connecter, aucune transaction à signer.

**English** · An empty, self-hosted digital art viewer for Fire TV running Fire OS. Use your own Google Drive folder, Counterparty via TokenScan, Ethereum via Routescan, or Alchemy via Apps Script. No bundled collection or wallet credentials.

## Téléchargement · 1.7

[APK Fire OS signé](https://github.com/Elma-Landro/cadre-fire-tv/raw/refs/heads/main/downloads/Cadre-Libre_1.7.apk) · [Somme SHA-256](downloads/SHA256SUMS) · [Sources correspondantes](https://github.com/Elma-Landro/cadre-fire-tv/tree/de230d21b8d096aa4034ff129331e52dfebf53e1)

**Depuis la 1.6** · Installe la 1.7 par-dessus la 1.6 officielle. Elles partagent le même identifiant et le même certificat. Inutile de désinstaller ou de modifier le script Drive.

**Depuis la 1.3 ou la 1.5** · L’identifiant et la signature ont changé à partir de la 1.6. Conserve la version précédente tant que tu testes la nouvelle. Renseigne à nouveau ta liaison Drive. Chaque installation conserve ses propres réglages et ses favoris. Empreinte SHA-256 du certificat 1.6 et 1.7 `19238bbe55e29148aff8a10a7e692a955f0da50d62e34d2f1eade07f7988c79a`.

**Compatibilité** · APK Android pour Fire OS, minimum API 25 à titre expérimental. Le fonctionnement sur Fire OS 6 dépend aussi du moteur WebView et reste à vérifier sur appareil. Les appareils sous Vega OS ne peuvent pas installer cet APK.

## Version 1.8 dans les sources

Le téléchargement ci-dessus reste la version 1.7. Pour essayer ces changements, [compile les sources actuelles](BUILD.md).

L’onglet **Adresses** de la télécommande permet de coller une adresse publique Bitcoin ou Ethereum. L’édition publique démarre vide. Les deux inventaires fonctionnent sans Drive.

1. Sur la TV, ouvre **☰ → Téléphone → Activer sur ce Wi-Fi**. Scanne le QR code sur ton réseau privé.
2. Sur le téléphone, ouvre **Adresses**. Colle une adresse Bitcoin de la chaîne principale ou une adresse Ethereum de 42 caractères commençant par `0x`. Les noms ENS ne sont pas résolus par ce formulaire. Garde tes clés privées et ta phrase de récupération hors du lecteur.
3. Touche **Actualiser** sous l’adresse choisie. La TV lit les pages de [TokenScan](https://tokenscan.io/api) pour les actifs Counterparty ou de [Routescan](https://docs.routescan.io/api/addresses) pour les ERC-721 et ERC-1155 du réseau principal Ethereum. Tu peux continuer à piloter la TV. Si le service est indisponible ou si la lecture échoue en cours de route, l’inventaire précédent est conservé.
4. Touche **Afficher** pour lancer le dernier inventaire de ce réseau ou **Tout afficher** pour réunir les sources disponibles. Une actualisation réussie remplace la liste du réseau concerné. Les références ne garantissent pas la disponibilité des médias. Le lecteur privilégie les œuvres connues et tente de récupérer les autres images à la demande depuis les hôtes autorisés.

La flèche ↓ affiche ou masque les détails. Sur un écran 16:9, une œuvre 4:3 reste centrée à la même taille quand le cartel s’ouvre dans la marge droite. Lorsque les marges latérales sont trop étroites, les informations se regroupent sous l’œuvre. Le lecteur demande aussi à la WebView de masquer les commandes de diffusion vidéo.

## Piloter le cadre depuis son téléphone

1. Connecte le téléphone au même réseau local privé que la Fire TV.
2. Sur la télécommande, ouvre **☰ → Téléphone → Activer sur ce Wi-Fi**. Scanne le QR code avec l’appareil photo. La télécommande s’ouvre dans le navigateur, sans autre application. **OK** ou **Retour** masque le code sans couper la session.
3. Dans **Collection**, recherche un titre, filtre par réseau ou collection, puis touche une œuvre pour la maintenir à l’écran. Le cœur modifie les favoris sur la TV. Les œuvres masquées sur le cadre sont exclues de la liste à son chargement. Utilise le bouton d’actualisation après une modification sur la TV.
4. Dans **Expositions**, donne un nom et une durée à une sélection. Choisis jusqu’à 100 œuvres, ajuste leur ordre, enregistre et lance la lecture. Jusqu’à 50 expositions sont conservées sur la TV. Tu peux aussi les relancer dans **☰ → Exposition** après avoir déconnecté le téléphone.
5. Dans **Écran**, règle indépendamment la rotation de l’œuvre et celle de l’affichage. Tu peux aussi avancer, revenir, suspendre, afficher le cartel et régler le son des médias compatibles.
6. Sur la TV, **☰ → Téléphone → Déconnecter le téléphone** coupe tous les accès. Le passage de l’application en arrière-plan ou 30 minutes sans commande ni actualisation du catalogue met aussi fin à la session. La lecture autonome reste possible.

**Réserve ce mode à un réseau privé de confiance.** La liaison utilise HTTP local sans chiffrement. Garde le QR code confidentiel. Le réseau doit autoriser les échanges directs entre appareils sur une plage IPv4 privée. Un réseau invité isolé ou un VPN peut empêcher la connexion. Voir [Confidentialité](PRIVACY.md).

Les vignettes du téléphone sont créées au fil du défilement à partir des fichiers embarqués et du cache de la TV. Une œuvre en ligne peut n’avoir qu’un titre et un fond coloré tant que le cadre ne l’a pas chargée. La sélectionner lance le chargement sur la TV. Les commandes et les expositions ne requièrent aucun nouveau compte.

## Fonctions de la 1.6

- En cas d’échec, le cadre conserve la dernière image disponible ou affiche une image de secours si la compilation en inclut. Il réessaie après 5, 10, 20, 40 puis 60 secondes et lors du retour du réseau. Une pause choisie reste active.
- Retour ferme un niveau à la fois. Pour quitter, appuie deux fois à moins de 1,7 seconde d’intervalle depuis la vue principale. Les flèches ne masquent plus de pièce. La lecture aléatoire redistribue les œuvres à chaque boucle.
- Source → Actualisation Drive propose une actualisation toutes les 15 minutes ou un mode manuel. La lecture initiale reste automatique. Les inventaires de portefeuille restent manuels.
- Source → Diagnostic affiche les lectures, les échecs et, si la WebView l’expose, une estimation de la mémoire JavaScript. Ces données restent en mémoire sur la TV.
- Pour améliorer les aperçus et signaler les HEIC ignorés, remplace le script par Cadre.gs, ajoute Drive API dans Services, redéploie et vide le cache. Les originaux matriciels acceptés peuvent atteindre 13 millions de pixels et 4 000 000 octets.

## Choisis ta source

- **Bitcoin sans Drive** · Installe l’APK et ouvre ☰ → Source → Actualiser via TokenScan. Entre uniquement une adresse Bitcoin publique. Le lecteur parcourt les soldes Counterparty par pages de 100 et demande les images au CDN Counterparty au fil de la lecture. Des actifs peuvent ne pas avoir d’image. Les Ordinals ne sont pas inclus.
- **Alchemy en option pour Ethereum, Polygon, Base, Optimism et Arbitrum** · Pour utiliser l’adresse configurée dans le script, configure d’abord Drive, puis suis [la configuration Alchemy](ALCHEMY.md). Dans ☰ → Source → Actualiser via Alchemy, choisis un réseau à la fois. La clé API reste dans ton script.
- **Drive** · Suis les étapes ci-dessous. Drive fonctionne indépendamment des deux services précédents.

Les inventaires sont actualisés sur demande. Les images se chargent une par une avec préchargement possible de la suivante. Le cache partagé vise 96 Mio. Un lien filtré, une image trop volumineuse ou un refus de l’hébergeur peut empêcher l’affichage. Aucune dépendance à OpenSea.

## Premiers pas avec Drive

1. Crée un dossier privé sur Drive et place-y une première image. Suis [le guide Drive](DRIVE.txt) pour déployer [ta passerelle](Cadre.gs) sur ton compte Google. L’adresse complète donne un accès en lecture aux images du dossier et de ses sous-dossiers. Garde-la secrète.
2. Installe l’APK ci-dessus ou celui que tu construis sur ta Fire TV. Si tu utilises déjà ADB avec ta Fire TV, lance `adb install -r build/Cadre-Libre.apk` depuis ton ordinateur.
3. Ouvre **Cadre Libre**, appuie sur **OK** et saisis la liaison privée. Dans le menu, **Source → Actualiser** recharge la liste après un changement sur Drive.

| Télécommande | Hors menu |
| --- | --- |
| ← et → | Œuvre précédente ou suivante |
| ↑ | Tourner l’affichage par quarts de tour. Tourne physiquement le cadre dans le sens choisi. |
| ↓ | Afficher ou refermer le cartel détaillé |
| OK ou lecture/pause | Suspendre ou reprendre le défilement |
| ☰ | Filtrer, choisir la durée, le fond, les marges, le cartel ou gérer Drive |
| Retour | Revenir en arrière. Deux pressions rapides quittent l’application. |

**Une seule œuvre** — Sélectionne-la dans ☰ → Parcourir, puis appuie sur OK hors menu pour suspendre le défilement. Les animations continuent. L’application mémorise la pause et la dernière œuvre. Appuie de nouveau sur OK pour reprendre.

**Deux rotations indépendantes** — ↑ tourne toute l’interface par quarts de tour pour suivre la position physique de l’écran. ☰ → Tourner cette œuvre ajuste seulement l’image avec ← et →. Le cartel reste lisible et le réglage de chaque œuvre est mémorisé. « Original » retire la correction. En pause, tourner l’écran conserve la pièce affichée, même avec le filtre « Suivre l’écran ».

Les favoris et les œuvres masquées restent locaux. Pour les formats portrait, paysage et carré, indique les dimensions dans le CSV. Le mode « Suivre l’écran » sélectionne les formats compatibles avec l’orientation choisie, carrés compris.

## Médias et provenance

La passerelle accepte JPEG, PNG, GIF, WebP et SVG. Les limites et le comportement des aperçus sont décrits dans [DRIVE.txt](DRIVE.txt). Le filtre « On-chain » utilise le champ déclaré dans l’inventaire. Exporte toi-même le rendu ou le SVG dans ton dossier. Cadre ne certifie ni la provenance ni la propriété.

Pour une édition personnelle hors ligne, place tes propres fichiers dans `assets/art/` et renseigne le tableau de `assets/catalog.js` avant compilation. Chaque entrée doit avoir un identifiant unique, un titre, un chemin relatif et ses dimensions. Exemple de structure à adapter à un fichier que tu possèdes, absent de ce dépôt :

```js
window.BUILTIN = [{
  id: 'local-1', title: 'Titre', src: 'art/visuel.svg',
  w: 1080, h: 1920, galleries: [], collection: '', artist: '', chain: ''
}];
```

Les vidéos locales MP4 et WebM tournent en boucle selon les codecs de l’appareil. Active leur piste sonore avec ☰ → Son des vidéos. Pour un programme autonome de confiance, ajoute un champ `program` contenant un nom simple en minuscules. Le lecteur ouvre `art/<nom>.html` dans une iframe isolée et attend `parent.postMessage({cadre:'ready'}, '*')` sous 18 secondes, puis revient au visuel si nécessaire. Aucun HTML issu de Drive n’est exécuté. Avant toute redistribution, vérifie les droits sur tes fichiers et retire toute donnée personnelle du catalogue et de l’APK.

## Construire un APK

Sous Linux, installe le JDK 17, le SDK Android, Python 3.10+, OpenSSL et les polices DejaVu Sans. Suis [le guide de compilation](BUILD.md) pour définir ANDROID_HOME. À la racine du dépôt, dans un environnement virtuel Python actif, lance

```sh
python3 -m pip install 'Pillow>=10.1' 'cryptography>=42'
./build.sh
```

Le script fabrique et vérifie `build/Cadre-Libre.apk` (Fire OS, API minimale 25, cible 28). Il crée une clé privée dans `~/.local/share/cadre-fire-tv/signing.pem` à la première compilation. Conserve-la hors du dépôt avec une sauvegarde protégée pour tes mises à jour. La variable CADRE_SIGNING_KEY permet de choisir son chemin. Change l’identifiant d’application dans les outils pour distribuer une variante indépendante.

Le SDK Android compile `tools/MainActivity.java` et `tools/LanServer.java` avec javac et D8. Le script Python assemble et signe le paquet, puis apksigner vérifie le résultat. Pour tester l’interface, ouvre `assets/index.html` dans un profil de navigateur vierge, puis exécute `tests/smoke.js` dans sa console. Ce test simule la passerelle, remplace temporairement les dialogues et déconnecte le profil de test. L’onglet affiche SUCCESS en cas de réussite. Vérifie aussi le comportement sur ton appareil avant diffusion. Aucune certification Amazon. Vega OS requiert un portage.

## Catalogue personnel facultatif

Conserve les deux variables de `assets/catalog.js`. Pour compiler tes propres références, complète `window.CadreList.bitcoin` ou `window.CadreList.evm` avec des objets contenant `id`, `title`, `chain`, `collection`, `galleries` (tableau) et `url` ou `meta` sur un hôte autorisé. Pour une image incluse en contrat, indique `rpc: true`, `standard` (ERC-721 ou ERC-1155), `contract` (adresse en minuscules) et `arg` (identifiant en 64 chiffres hexadécimaux sans préfixe). Cette option appelle PublicNode en lecture seule. La sélection apparaît dans Source → Catalogue en ligne. Garde tes modifications privées.

Pour tester les échanges simulés, lance `node tests/network.js` et `node tests/relay.js` sous Node 20 ou plus récent. Injecte `tests/wallet.js` sur une page de test vierge comme pour le test de démarrage.

## Tests reproductibles

Dans un environnement virtuel avec Node 20 ou plus récent, lance les commandes suivantes à la racine. Le navigateur utilise un profil neuf et les réponses réseau sont simulées.

```sh
python -m pip install playwright
python -m playwright install chromium
node tests/network.js
node tests/relay.js
python tests/check.py
python tests/mobile.py
```

Les tests simulent les échanges entre le téléphone et le cadre. Le [test du serveur local](BUILD.md) vérifie séparément le protocole HTTP. Vérifie sur une Fire TV la lecture du QR code, la connexion au Wi-Fi, la mise en arrière-plan et le retour depuis une autre application.

## Licence et confidentialité

Cadre Libre, édition modifiée du 20 décembre 2026, est distribué sous [GNU GPL version 3 uniquement](LICENSE) (SPDX `GPL-3.0-only`), sans garantie. Les portions antérieures sous MIT conservent leur [notice](NOTICE). Les œuvres que tu ajoutes gardent leurs propres droits. Consulte la [notice de confidentialité](PRIVACY.md).
