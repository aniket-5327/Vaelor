package com.vaelor.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.res.AssetFileDescriptor;
import android.content.res.AssetManager;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.os.Build;
import android.util.Log;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Zero-dependency Capacitor bridge for Vaelor's offline Tier 2 SQLite database
 * (android/app/src/main/assets/food_db_tier2.sqlite, FTS4 unicode61).
 */
@CapacitorPlugin(name = "FoodDb")
public class FoodDbPlugin extends Plugin {

    private static final String TAG = "FoodDbPlugin";
    private static final String ASSET_NAME = "food_db_tier2.sqlite";
    private static final String DB_NAME = "food_db_tier2.sqlite";
    private static final String PREFS_NAME = "vaelor_food_db";
    private static final String PREF_KEY_STAMP = "tier2_asset_stamp";
    private static final int COPY_BUFFER_BYTES = 65536;
    private static final int DEFAULT_SEARCH_LIMIT = 30;
    private static final int MAX_SEARCH_LIMIT = 50;
    private static final int MAX_FTS_TOKENS = 8;

    private static final String SELECT_COLS =
        "f.name, f.cal, f.pro, f.carb, f.fat, f.category, "
        + "f.serving_g, f.grams_per_piece, f.serving_display, f.barcode, f.source_id";

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private SQLiteDatabase db;

    @Override
    protected void handleOnDestroy() {
        executor.execute(() -> {
            if (db != null) {
                try {
                    db.close();
                } catch (Exception e) {
                    Log.w(TAG, "Error closing Tier 2 SQLite DB", e);
                }
                db = null;
            }
        });
        executor.shutdown();
        super.handleOnDestroy();
    }

    private String computeAssetStamp(Context context) {
        long versionCode = 0L;
        long lastUpdateTime = 0L;
        try {
            PackageInfo pi = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? pi.getLongVersionCode()
                : pi.versionCode;
            lastUpdateTime = pi.lastUpdateTime;
        } catch (Exception e) {
            Log.w(TAG, "Could not read PackageInfo for DB stamp", e);
        }

        long assetLen = -1L;
        AssetManager assets = context.getAssets();
        try (AssetFileDescriptor afd = assets.openFd(ASSET_NAME)) {
            assetLen = afd.getLength();
        } catch (IOException ignored) {
            // Asset may be compressed inside the APK; versionCode + lastUpdateTime still track updates.
        }

        return versionCode + ":" + lastUpdateTime + ":" + assetLen;
    }

    private void copyAssetAtomically(Context context, File destFile) throws IOException {
        File parentDir = destFile.getParentFile();
        if (parentDir != null && !parentDir.exists() && !parentDir.mkdirs()) {
            throw new IOException("Failed to create database directory: " + parentDir.getAbsolutePath());
        }

        File tmpFile = new File(parentDir, DB_NAME + ".tmp");
        if (tmpFile.exists() && !tmpFile.delete()) {
            Log.w(TAG, "Could not delete stale temp DB file: " + tmpFile.getAbsolutePath());
        }

        try (InputStream in = context.getAssets().open(ASSET_NAME);
             OutputStream out = new FileOutputStream(tmpFile)) {
            byte[] buf = new byte[COPY_BUFFER_BYTES];
            int read;
            while ((read = in.read(buf)) != -1) {
                out.write(buf, 0, read);
            }
            out.flush();
        } catch (IOException e) {
            if (tmpFile.exists()) {
                //noinspection ResultOfMethodCallIgnored
                tmpFile.delete();
            }
            throw e;
        }

        if (destFile.exists() && !destFile.delete()) {
            Log.w(TAG, "Existing DB delete returned false before rename; attempting rename anyway.");
        }
        if (!tmpFile.renameTo(destFile)) {
            //noinspection ResultOfMethodCallIgnored
            tmpFile.delete();
            throw new IOException("Failed to atomically move temp DB into " + destFile.getAbsolutePath());
        }
    }

    private SQLiteDatabase getOrOpenDatabase() throws IOException {
        Context context = getContext();
        File dbFile = context.getDatabasePath(DB_NAME);
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String expectedStamp = computeAssetStamp(context);
        String storedStamp = prefs.getString(PREF_KEY_STAMP, null);
        boolean needsCopy = !dbFile.exists() || dbFile.length() == 0L || !expectedStamp.equals(storedStamp);

        if (db != null && db.isOpen() && !needsCopy) {
            return db;
        }

        if (db != null) {
            try {
                db.close();
            } catch (Exception e) {
                Log.w(TAG, "Error closing previous Tier 2 DB before refresh", e);
            }
            db = null;
        }

        if (needsCopy) {
            copyAssetAtomically(context, dbFile);
            prefs.edit().putString(PREF_KEY_STAMP, expectedStamp).apply();
        }

        db = SQLiteDatabase.openDatabase(dbFile.getAbsolutePath(), null, SQLiteDatabase.OPEN_READONLY);
        return db;
    }

    private static String buildFtsPrefixQuery(String rawQuery) {
        if (rawQuery == null) return "";
        String[] parts = rawQuery.trim().split("[^\\p{L}\\p{N}]+");
        List<String> tokens = new ArrayList<>();
        for (String part : parts) {
            if (part.length() < 2) continue;
            // Lowercasing prevents FTS4 operators (AND/OR/NOT/NEAR) from triggering syntax errors.
            tokens.add(part.toLowerCase(Locale.ROOT) + "*");
            if (tokens.size() >= MAX_FTS_TOKENS) break;
        }
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < tokens.size(); i++) {
            if (i > 0) sb.append(' ');
            sb.append(tokens.get(i));
        }
        return sb.toString();
    }

    private static List<String> buildBarcodeCandidates(String rawBarcode) {
        if (rawBarcode == null) return new ArrayList<>();
        String digits = rawBarcode.replaceAll("[^0-9]", "");
        if (digits.length() < 8 || digits.length() > 14) {
            return new ArrayList<>();
        }
        Set<String> candidates = new LinkedHashSet<>();
        candidates.add(digits);
        if (digits.length() == 12) {
            candidates.add("0" + digits);
            candidates.add("00" + digits);
        } else if (digits.length() == 13 && digits.startsWith("0")) {
            candidates.add(digits.substring(1));
        } else if (digits.length() == 14 && digits.startsWith("00")) {
            String upc12 = digits.substring(2);
            candidates.add(upc12);
            candidates.add("0" + upc12);
        }
        return new ArrayList<>(candidates);
    }

    private static JSObject rowToFoodObject(Cursor c) {
        JSObject obj = new JSObject();
        obj.put("name", c.getString(0));
        obj.put("cal", c.getDouble(1));
        obj.put("pro", c.getDouble(2));
        obj.put("carb", c.getDouble(3));
        obj.put("fat", c.getDouble(4));
        obj.put("category", c.getString(5));
        obj.put("serving_g", c.getDouble(6));
        if (!c.isNull(7)) {
            obj.put("grams_per_piece", c.getDouble(7));
        }
        if (!c.isNull(8)) {
            obj.put("serving_display", c.getString(8));
        }
        if (!c.isNull(9)) {
            obj.put("barcode", c.getString(9));
        }
        obj.put("source_id", c.getString(10));
        return obj;
    }

    @PluginMethod
    public void searchFoods(PluginCall call) {
        String rawQuery = call.getString("query", "");
        int requestedLimit = call.getInt("limit", DEFAULT_SEARCH_LIMIT);
        int limit = Math.max(1, Math.min(MAX_SEARCH_LIMIT, requestedLimit));
        String ftsQuery = buildFtsPrefixQuery(rawQuery);

        if (ftsQuery.isEmpty()) {
            JSObject empty = new JSObject();
            empty.put("results", new JSArray());
            call.resolve(empty);
            return;
        }

        executor.execute(() -> {
            try {
                SQLiteDatabase database = getOrOpenDatabase();
                String sql =
                    "SELECT " + SELECT_COLS
                    + " FROM foods_fts"
                    + " JOIN foods f ON f.id = foods_fts.docid"
                    + " WHERE foods_fts MATCH ?"
                    + " LIMIT ?";
                JSArray results = new JSArray();
                try (Cursor c = database.rawQuery(sql, new String[] { ftsQuery, String.valueOf(limit) })) {
                    while (c.moveToNext()) {
                        results.put(rowToFoodObject(c));
                    }
                }
                JSObject resp = new JSObject();
                resp.put("results", results);
                call.resolve(resp);
            } catch (Exception e) {
                Log.e(TAG, "Tier 2 FTS4 search failed", e);
                call.reject("Tier 2 food search failed", e);
            }
        });
    }

    @PluginMethod
    public void lookupBarcode(PluginCall call) {
        String rawBarcode = call.getString("barcode", "");
        List<String> candidates = buildBarcodeCandidates(rawBarcode);

        if (candidates.isEmpty()) {
            JSObject notFound = new JSObject();
            notFound.put("found", false);
            call.resolve(notFound);
            return;
        }

        executor.execute(() -> {
            try {
                SQLiteDatabase database = getOrOpenDatabase();
                StringBuilder placeholders = new StringBuilder();
                for (int i = 0; i < candidates.size(); i++) {
                    if (i > 0) placeholders.append(',');
                    placeholders.append('?');
                }
                String sql =
                    "SELECT " + SELECT_COLS
                    + " FROM foods f"
                    + " WHERE f.barcode IN (" + placeholders + ")"
                    + " LIMIT 1";
                String[] args = candidates.toArray(new String[0]);
                try (Cursor c = database.rawQuery(sql, args)) {
                    if (c.moveToFirst()) {
                        JSObject resp = new JSObject();
                        resp.put("found", true);
                        resp.put("food", rowToFoodObject(c));
                        call.resolve(resp);
                        return;
                    }
                }
                JSObject notFound = new JSObject();
                notFound.put("found", false);
                call.resolve(notFound);
            } catch (Exception e) {
                Log.e(TAG, "Tier 2 barcode lookup failed", e);
                call.reject("Tier 2 barcode lookup failed", e);
            }
        });
    }

    @PluginMethod
    public void getMeta(PluginCall call) {
        executor.execute(() -> {
            try {
                SQLiteDatabase database = getOrOpenDatabase();
                JSObject meta = new JSObject();
                try (Cursor c = database.rawQuery("SELECT key, value FROM db_meta", null)) {
                    while (c.moveToNext()) {
                        meta.put(c.getString(0), c.getString(1));
                    }
                }
                call.resolve(meta);
            } catch (Exception e) {
                Log.e(TAG, "Tier 2 getMeta failed", e);
                call.reject("Tier 2 metadata read failed", e);
            }
        });
    }
}
