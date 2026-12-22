# Construire et vérifier Cadre Libre 1.8

## Compiler sous Linux

Utilise Bash 4.4 ou plus récent, les outils GNU, un JDK 17 complet avec `javac`, Python 3.10+, OpenSSL et les polices DejaVu Sans. Installe aussi le SDK Android et définis `ANDROID_HOME` sur sa racine. Avec les outils en ligne de commande Android, tu peux par exemple installer la plateforme 35 et les Build Tools 35.0.0.

```bash
sdkmanager "platforms;android-35" "build-tools;35.0.0"
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install 'Pillow>=10.1' 'cryptography>=42'
bash build.sh
```

Le script sélectionne les versions stables les plus récentes installées dans le SDK et les affiche. `javac` compile les sources de `tools/*.java` pour Java 8 avec les classes Android. D8 produit `build/classes.dex` avec une API minimale de 25. Le script Python `tools/build_apk.py` assemble le manifeste, les ressources et les fichiers de `assets/`, puis signe `build/Cadre-Libre.apk`. Enfin, `apksigner` vérifie les signatures et affiche le certificat.

Au premier lancement de la compilation, une clé est créée dans `~/.local/share/cadre-fire-tv/signing.pem`. Pour utiliser une clé existante, renseigne `CADRE_SIGNING_KEY` avant la compilation. Conserve une sauvegarde privée hors du projet. Une mise à jour Android exige la même identité de signature. Une compilation personnelle signée avec une autre clé ne peut pas remplacer directement l’APK publié.

## Tester le serveur de télécommande

Exécute ces commandes à la racine du dépôt. Le test utilise des requêtes en mémoire et ne nécessite ni téléviseur, ni compte, ni réseau local.

```bash
mkdir -p build/lan-test
javac --release 8 -encoding UTF-8 -d build/lan-test tools/LanServer.java tests/LanServerTest.java
java -cp build/lan-test io.github.elmalandro.cadre.libre.v16.LanServerTest
```

## Tester les requêtes d’inventaire

Ce test vérifie les adresses, la pagination et les chemins HTTPS autorisés sans appeler de service extérieur.

```bash
platform="$ANDROID_HOME/platforms/android-35/android.jar"
mkdir -p build/inventory-test
javac --release 8 -encoding UTF-8 -cp "$platform" -d build/inventory-test tools/InventoryHttp.java tests/InventoryHttpTest.java
java -cp "build/inventory-test:$platform" io.github.elmalandro.cadre.libre.v16.InventoryHttpTest
```

## Vérifier la livraison signée 1.7

La commande suivante suppose que la version 35.0.0 des Build Tools est installée. Adapte le chemin à ta version.

```bash
"$ANDROID_HOME/build-tools/35.0.0/apksigner" verify --verbose --print-certs downloads/Cadre-Libre_1.7.apk
(cd downloads && sha256sum -c SHA256SUMS)
```

GitHub Actions utilise le SDK préinstallé sur le runner Ubuntu, une clé temporaire pour le test et les signatures de l’APK publié pour le contrôle de livraison. Les empreintes des deux certificats sont donc différentes. Les tests de la passerelle, de l’interface et du serveur local restent à compléter par un essai sur appareil physique.
