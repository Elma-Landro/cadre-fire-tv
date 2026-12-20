# Cadre Libre · Fire TV

Un écran, une œuvre à la fois. Cadre Libre transforme un écran HDMI relié à une Fire TV sous Fire OS en cadre numérique. La galerie est vide au premier lancement. Choisis tes images sur Google Drive ou consulte une adresse publique avec TokenScan ou Alchemy. Aucun portefeuille à connecter, aucune transaction à signer.

**English** · An empty, self-hosted digital art viewer for Fire TV running Fire OS. Use your own Google Drive folder, Counterparty via TokenScan, or Alchemy via Apps Script. No bundled collection or wallet credentials.

## Téléchargement · 1.5

[APK Fire OS signé](https://github.com/Elma-Landro/cadre-fire-tv/raw/refs/heads/main/downloads/Cadre-Libre_1.5.apk) · [Somme SHA-256](downloads/SHA256SUMS) · [Sources correspondantes](./)

**Installation depuis la 1.3** · La 1.5 utilise une nouvelle signature et un identifiant distinct. Les deux versions peuvent coexister. Renseigne à nouveau ta liaison dans la 1.5. Les favoris et réglages de la 1.3 restent dans celle-ci. Le certificat de signature de la 1.5 a pour empreinte SHA-256 `24784849d39cfc9ce416bba636214fb97ebe98cb0e9fe20dda237361cd25c318`.

## Choisis ta source

- **Bitcoin sans Drive** · Installe l’APK et ouvre ☰ → Source → Actualiser via TokenScan. Entre uniquement une adresse Bitcoin publique. Le lecteur parcourt les soldes Counterparty par pages de 100 et demande les images au CDN Counterparty au fil de la lecture. Des actifs peuvent ne pas avoir d’image. Les Ordinals ne sont pas inclus.
- **Ethereum, Polygon, Base, Optimism, Arbitrum** · Configure d’abord Drive, puis suis [la configuration Alchemy](ALCHEMY.md). Dans ☰ → Source → Actualiser via Alchemy, choisis un réseau à la fois. La clé API reste dans ton script.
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

Sous Linux, installe Python 3.10+, OpenSSL et les polices DejaVu Sans. À la racine du dépôt, dans un environnement virtuel Python actif, lance

```sh
python3 -m pip install 'Pillow>=10.1' 'cryptography>=42'
./build.sh
```

Le script fabrique et vérifie `build/Cadre-Libre.apk` (Fire OS, API minimale 26, cible 28). Il crée une clé privée dans `~/.local/share/cadre-fire-tv/signing.pem` à la première compilation. Conserve-la hors du dépôt avec une sauvegarde protégée pour tes mises à jour. La variable CADRE_SIGNING_KEY permet de choisir son chemin. Change l’identifiant d’application dans les outils pour distribuer une variante indépendante.

Le générateur DEX est dans `tools/dex.py`. Le fichier Java est sa référence de lecture. Les contrôles de construction couvrent le DEX, les touches, les ressources et les signatures APK v1 et v2. Pour tester l’interface, ouvre `assets/index.html` dans un profil de navigateur vierge, puis exécute `tests/smoke.js` dans sa console. Ce test simule la passerelle, remplace temporairement les dialogues et déconnecte le profil de test. L’onglet affiche SUCCESS en cas de réussite. Vérifie aussi le comportement sur ton appareil avant diffusion. Aucune certification Amazon. Vega OS requiert un portage.

## Catalogue personnel facultatif

Conserve les deux variables de `assets/catalog.js`. Pour compiler tes propres références, complète `window.CadreList.bitcoin` ou `window.CadreList.evm` avec des objets contenant `id`, `title`, `chain`, `collection`, `galleries` (tableau) et `url` ou `meta` sur un hôte autorisé. Pour une image incluse en contrat, indique `rpc: true`, `standard` (ERC-721 ou ERC-1155), `contract` (adresse en minuscules) et `arg` (identifiant en 64 chiffres hexadécimaux sans préfixe). Cette option appelle PublicNode en lecture seule. La sélection apparaît dans Source → Catalogue en ligne. Garde tes modifications privées.

Pour tester les échanges simulés, lance `node tests/network.js` et `node tests/relay.js` sous Node 20 ou plus récent. Injecte `tests/wallet.js` sur une page de test vierge comme pour le test de démarrage.

## Licence et confidentialité

Cadre Libre, édition modifiée du 20 décembre 2026, est distribué sous [GNU GPL version 3 uniquement](LICENSE) (SPDX `GPL-3.0-only`), sans garantie. Les portions antérieures sous MIT conservent leur [notice](NOTICE). Les œuvres que tu ajoutes gardent leurs propres droits. Consulte la [notice de confidentialité](PRIVACY.md).
