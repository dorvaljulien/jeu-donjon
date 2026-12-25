#!/bin/sh
# Construit l'APK signé sans Gradle ni SDK complet.
# Ubuntu : apt install aapt apksigner libandroid-23-java dalvik-exchange zipalign
# Usage : CLE=/chemin/cle.p12 MDP=… VERSION=1 android/construire.sh sortie.apk
set -e
SORTIE=$(realpath -m "${1:-malfosse.apk}"); cd "$(dirname "$0")"; JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}; V=${VERSION:-1}
rm -rf build; mkdir -p build/classes build/assets build/gen; cp -r ../web build/assets/web
javac -nowarn -source 8 -target 8 -bootclasspath "$JAR" -d build/classes $(find src -name '*.java') 2>&1 | grep -v -i 'warning\|JAVA_TOOL' || true
dalvik-exchange --dex --min-sdk-version=24 --output=build/classes.dex build/classes
aapt package -f -M AndroidManifest.xml -S res -A build/assets -I "$JAR" --version-code "$V" --version-name "1.$V" -0 arsc -0 webp -0 woff2 -F build/brut.apk
(cd build && aapt add brut.apk classes.dex > /dev/null)
zipalign -f -p 4 build/brut.apk build/aligne.apk
apksigner sign --ks "$CLE" --ks-type PKCS12 --ks-pass "env:MDP" --min-sdk-version 24 --v2-signing-enabled true --v3-signing-enabled true --out "$SORTIE" build/aligne.apk
apksigner verify --verbose --min-sdk-version 24 "$SORTIE" | head -5; ls -la "$SORTIE"
