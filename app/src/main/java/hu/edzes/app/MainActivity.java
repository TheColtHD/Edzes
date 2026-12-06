package hu.edzes.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

public class MainActivity extends Activity {
    private WebView web;
    private String pending = "";

    public class Bridge {
        @JavascriptInterface public String plan() { return Rem.prefs(MainActivity.this).getString("plan", ""); }
        @JavascriptInterface public void savePlan(String json) { Rem.savePlan(MainActivity.this, json); }
        @JavascriptInterface public void postpone(int day, double when) { Rem.postpone(MainActivity.this, day, (long) when); }
        @JavascriptInterface public String launch() { String p = pending; pending = ""; return p; }

        @JavascriptInterface
        public String perms() {
            JSONObject o = new JSONObject();
            try {
                o.put("notif", Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED);
                AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
                o.put("exact", Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms());
                PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
                o.put("battery", pm.isIgnoringBatteryOptimizations(getPackageName()));
            } catch (Exception ignored) {}
            return o.toString();
        }

        @JavascriptInterface
        public void fix(String what) {
            runOnUiThread(() -> {
                Uri pkg = Uri.parse("package:" + getPackageName());
                try {
                    if ("notif".equals(what) && Build.VERSION.SDK_INT >= 33)
                        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
                    else if ("exact".equals(what))
                        startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkg));
                    else if ("battery".equals(what))
                        startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, pkg));
                } catch (Exception e) {
                    startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg));
                }
            });
        }
    }

    private void readIntent(Intent i) {
        if (i == null) return;
        String act = i.getStringExtra("act");
        if (act != null && !"open".equals(act)) pending = act + ":" + i.getIntExtra("day", 0);
        if (act != null) getSystemService(android.app.NotificationManager.class).cancel(500 + i.getIntExtra("day", 0));
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().setStatusBarColor(Color.parseColor("#0b0d12"));
        getWindow().setNavigationBarColor(Color.parseColor("#10131a"));
        readIntent(getIntent());
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#0b0d12"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Bridge(), "Native");
        web.setWebViewClient(new WebViewClient());
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        Rem.scheduleAll(this);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        readIntent(intent);
        web.evaluateJavascript("window.onLaunch && onLaunch()", null);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.render && !window.W && render()", null);
    }

    @Override
    public void onRequestPermissionsResult(int r, String[] p, int[] g) {
        web.evaluateJavascript("window.render && render()", null);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.handleBack ? handleBack() : false", v -> {
            if (!"true".equals(v)) MainActivity.super.onBackPressed();
        });
    }
}
