# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Preserve the line number information for Play Console stack traces.
-keepattributes SourceFile,LineNumberTable

# Hide the original source file name in stack traces while keeping line numbers.
-renamesourcefileattribute SourceFile

# Capacitor plugins are instantiated via reflection by Bridge using public constructors
-keep public class * extends com.getcapacitor.Plugin {
    public <init>();
}
-keep class com.vaelor.app.FoodDbPlugin { *; }

# capacitor-firebase-authentication supports multiple auth providers (Google,
# Facebook, Apple, etc.) behind one plugin. Vaelor only uses Google Sign-In and
# never adds the Facebook SDK dependency, so its FacebookAuthProviderHandler
# references classes (com.facebook.CallbackManager, LoginManager, ...) that do
# not exist in this build at all. Without this, R8 fails the release build
# outright with "Missing classes detected" rather than just warning — this is
# expected/safe to ignore since that code path is never reached (no Facebook
# provider is ever registered).
-dontwarn com.facebook.**

# purchases-store-amazon is excluded from the build because Vaelor publishes
# exclusively to Google Play. Ignore any optional internal references in RevenueCat.
-dontwarn com.revenuecat.purchases.amazon.**
