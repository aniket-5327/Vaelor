package com.vaelor.app;

import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import com.getcapacitor.BridgeActivity;
import java.security.MessageDigest;

public class MainActivity extends BridgeActivity {

    private static final String TAG = "VaelorSecurity";

    // Authorized SHA-256 certificate fingerprints (uppercase, no colons, 64 hex
    // chars). The previous values here were 40 characters — SHA-1 length, not
    // SHA-256 — so the comparison below could never match ANY build, including
    // ones signed with the real upload key, and would kill the app on every
    // release launch. Regenerate with:
    //   keytool -list -v -keystore <path> -alias <alias> -storepass <pass>
    // and take the "SHA256:" line, stripped of colons, uppercased.
    // Authorized SHA-256 certificate fingerprints (uppercase, no colons, 64 hex chars).
    // 1. Official Upload Key SHA-256 (android/vaelor-upload.jks, alias vaelor-upload)
    private static final String UPLOAD_KEY_SHA256 = "99BCE23E1475FC93CC800AA33ECAF0CC3BE43F22E945EFC58EF7AFBEBEFA3EBF";
    // 2. Local Debug Keystore SHA-256 (~/.android/debug.keystore) — machine-specific fallback
    private static final String DEBUG_KEY_SHA256 = "36A11449A8FFAA3E76E16D8C253B9ADF8F5CACC1D9C110A842726320A399669A";
    // 3. Google Play App Signing Key SHA-256 — replace with the SHA-256 fingerprint from:
    //    Play Console > Setup > App Integrity > App Signing > App signing key certificate
    private static final String PLAY_APP_SIGNING_SHA256 = "81DA3A696CC484F926D24CD5CB1B12835001A1C8CE9712AFAB733A3C5EE0123B";

    private static final java.util.List<String> AUTHORIZED_SHA256_FINGERPRINTS = java.util.Arrays.asList(
        UPLOAD_KEY_SHA256,
        DEBUG_KEY_SHA256,
        PLAY_APP_SIGNING_SHA256
    );

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(FoodDbPlugin.class);
        super.onCreate(savedInstanceState);
        verifyAppSignature();
    }

    private void verifyAppSignature() {
        if (BuildConfig.DEBUG) {
            Log.d(TAG, "Debug build detected — skipping strict release signature enforcement.");
            return;
        }

        try {
            String currentSha256 = getAppSignatureSHA256();
            if (currentSha256 == null) {
                Log.e(TAG, "Security violation: Unable to retrieve package signature.");
                finish();
                return;
            }

            boolean isValid = false;
            for (String allowedFingerprint : AUTHORIZED_SHA256_FINGERPRINTS) {
                if (allowedFingerprint != null && !allowedFingerprint.startsWith("REPLACE_ME")) {
                    if (currentSha256.equalsIgnoreCase(allowedFingerprint)) {
                        isValid = true;
                        break;
                    }
                }
            }

            if (!isValid) {
                Log.e(TAG, "SECURITY ALERT: Modified APK detected! Re-signed binary mismatch.");
                Log.e(TAG, "Expected one of: " + AUTHORIZED_SHA256_FINGERPRINTS + " | Found: " + currentSha256);
                finish();
                System.exit(0);
            } else {
                Log.i(TAG, "App signature integrity verified successfully.");
            }
        } catch (Exception e) {
            Log.e(TAG, "Error performing app signature validation", e);
        }
    }

    private String getAppSignatureSHA256() {
        try {
            PackageManager pm = getPackageManager();
            String packageName = getPackageName();
            Signature[] signatures;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageInfo packageInfo = pm.getPackageInfo(packageName, PackageManager.GET_SIGNING_CERTIFICATES);
                if (packageInfo.signingInfo == null) return null;
                if (packageInfo.signingInfo.hasMultipleSigners()) {
                    signatures = packageInfo.signingInfo.getApkContentsSigners();
                } else {
                    signatures = packageInfo.signingInfo.getSigningCertificateHistory();
                }
            } else {
                @SuppressWarnings("deprecation")
                PackageInfo packageInfo = pm.getPackageInfo(packageName, PackageManager.GET_SIGNATURES);
                signatures = packageInfo.signatures;
            }

            if (signatures != null && signatures.length > 0) {
                MessageDigest md = MessageDigest.getInstance("SHA-256");
                byte[] digest = md.digest(signatures[0].toByteArray());
                StringBuilder sb = new StringBuilder();
                for (byte b : digest) {
                    sb.append(String.format("%02X", b));
                }
                return sb.toString();
            }
        } catch (Exception e) {
            Log.e(TAG, "Failed to compute SHA-256 signature", e);
        }
        return null;
    }
}
