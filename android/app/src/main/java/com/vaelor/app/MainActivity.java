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

    // Authorized SHA-256 certificate fingerprints (uppercase, no colons)
    // 1. Official Upload Key SHA-256
    private static final String UPLOAD_KEY_SHA256 = "1188C1165652266DED6759D17F9B7EC9EB52A218";
    // 2. Local Debug Keystore SHA-256
    private static final String DEBUG_KEY_SHA256 = "5E8F16062EA3CD2C4A0D547876BAA6F38CABF625";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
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

            boolean isValid = currentSha256.equalsIgnoreCase(UPLOAD_KEY_SHA256)
                           || currentSha256.equalsIgnoreCase(DEBUG_KEY_SHA256);

            if (!isValid) {
                Log.e(TAG, "SECURITY ALERT: Modified APK detected! Re-signed binary mismatch.");
                Log.e(TAG, "Expected: " + UPLOAD_KEY_SHA256 + " | Found: " + currentSha256);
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
