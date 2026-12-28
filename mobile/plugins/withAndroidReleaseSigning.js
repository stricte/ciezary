const { withAppBuildGradle } = require('expo/config-plugins');

const SIGNING_HELPERS_BLOCK = `def ciezaryStoreFile = System.getenv("CIEZARY_UPLOAD_STORE_FILE") ?: (project.findProperty("CIEZARY_UPLOAD_STORE_FILE") ?: "")
def ciezaryStorePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD") ?: (project.findProperty("CIEZARY_UPLOAD_STORE_PASSWORD") ?: "")
def ciezaryKeyAlias = System.getenv("ANDROID_KEYSTORE_ALIAS") ?: (project.findProperty("CIEZARY_UPLOAD_KEY_ALIAS") ?: "")
def ciezaryKeyPassword = System.getenv("ANDROID_KEY_PASSWORD") ?: (project.findProperty("CIEZARY_UPLOAD_KEY_PASSWORD") ?: "")
def hasCiezaryReleaseSigning = ciezaryStoreFile.toString().trim().length() > 0

gradle.taskGraph.whenReady { graph ->
    if (graph.allTasks.any { it.name == "bundleRelease" } && !hasCiezaryReleaseSigning) {
        throw new GradleException("bundleRelease requires upload keystore credentials (CIEZARY_UPLOAD_STORE_FILE / ANDROID_KEYSTORE_*).")
    }
}`;

const RELEASE_SIGNING_BLOCK = `        release {
            if (hasCiezaryReleaseSigning) {
                storeFile file(ciezaryStoreFile)
                storePassword ciezaryStorePassword
                keyAlias ciezaryKeyAlias
                keyPassword ciezaryKeyPassword
            }
        }`;

/**
 * Configures Android release signing in app/build.gradle using environment variables
 * (CIEZARY_UPLOAD_STORE_FILE, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEYSTORE_ALIAS,
 * ANDROID_KEY_PASSWORD) so secrets are never passed on the Gradle CLI.
 * Falls back to debug signing only for preview/test APK builds; fails fast for AAB bundles.
 */
module.exports = function withAndroidReleaseSigning(config) {
  return withAppBuildGradle(config, (modConfig) => {
    let contents = modConfig.modResults.contents;

    if (!contents.includes('hasCiezaryReleaseSigning')) {
      contents = contents.replace(
        /(android\s*\{)/,
        `${SIGNING_HELPERS_BLOCK}\n\n$1`
      );
      contents = contents.replace(
        /(signingConfigs\s*\{\s*debug\s*\{[\s\S]*?\}\s*)(\})/,
        `$1\n${RELEASE_SIGNING_BLOCK}\n    $2`
      );
    }

    contents = contents.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
      `$1signingConfig hasCiezaryReleaseSigning ? signingConfigs.release : signingConfigs.debug`
    );

    modConfig.modResults.contents = contents;
    return modConfig;
  });
};
