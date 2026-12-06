package hu.edzes.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/** Edzésterv tárolása és heti emlékeztetők. */
public final class Rem {
    static final String[] DAYS = {"Hétfő", "Kedd", "Szerda", "Csütörtök", "Péntek", "Szombat", "Vasárnap"};
    static final String CH = "edzes_emlekezteto";
    static final int POSTPONE_OFFSET = 100;

    private Rem() {}

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("edzes", Context.MODE_PRIVATE); }

    static JSONArray plan(Context c) {
        try { return new JSONArray(prefs(c).getString("plan", "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    static void savePlan(Context c, String json) {
        prefs(c).edit().putString("plan", json).apply();
        scheduleAll(c);
    }

    static PendingIntent firePI(Context c, int code, int day, boolean postponed) {
        Intent i = new Intent(c, RemReceiver.class);
        i.setAction("hu.edzes.FIRE");
        i.putExtra("day", day);
        i.putExtra("postponed", postponed);
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void setAt(Context c, long when, PendingIntent pi) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        try {
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms())
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
            else
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
        }
    }

    /** A következő ilyen hét-napi időpont (day: 0=hétfő). */
    static long next(int day, String time) {
        int h = 16, m = 0;
        try { String[] p = time.split(":"); h = Integer.parseInt(p[0]); m = Integer.parseInt(p[1]); } catch (Exception ignored) {}
        Calendar c = Calendar.getInstance();
        long now = c.getTimeInMillis();
        c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
        c.set(Calendar.HOUR_OF_DAY, h); c.set(Calendar.MINUTE, m);
        for (int i = 0; i < 8; i++) {
            int idx = (c.get(Calendar.DAY_OF_WEEK) + 5) % 7;
            if (idx == day && c.getTimeInMillis() > now) return c.getTimeInMillis();
            c.add(Calendar.DAY_OF_MONTH, 1);
        }
        return -1;
    }

    static void scheduleAll(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        JSONArray p = plan(c);
        for (int d = 0; d < 7; d++) {
            JSONObject o = p.optJSONObject(d);
            PendingIntent pi = firePI(c, d, d, false);
            if (o != null && o.optBoolean("on", true) && o.optInt("count", 0) > 0) {
                long when = next(d, o.optString("time", "16:00"));
                if (when > 0) { setAt(c, when, pi); continue; }
            }
            am.cancel(pi);
        }
    }

    static void postpone(Context c, int day, long when) {
        setAt(c, when, firePI(c, POSTPONE_OFFSET + day, day, true));
        c.getSystemService(NotificationManager.class).cancel(500 + day);
    }

    static void notify(Context c, int day, boolean postponed) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(CH, "Edzés emlékeztető", NotificationManager.IMPORTANCE_HIGH);
        ch.enableVibration(true);
        nm.createNotificationChannel(ch);
        JSONObject o = plan(c).optJSONObject(day);
        int count = o != null ? o.optInt("count", 0) : 0;
        int mins = o != null ? o.optInt("mins", 0) : 0;

        PendingIntent open = PendingIntent.getActivity(c, 10 + day, launch(c, "open", day), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent start = PendingIntent.getActivity(c, 20 + day, launch(c, "start", day), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent other = PendingIntent.getActivity(c, 30 + day, launch(c, "postpone", day), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Intent p30 = new Intent(c, RemReceiver.class);
        p30.setAction("hu.edzes.P30");
        p30.putExtra("day", day);
        PendingIntent plus30 = PendingIntent.getBroadcast(c, 40 + day, p30, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification n = new Notification.Builder(c, CH)
                .setSmallIcon(android.R.drawable.ic_popup_reminder)
                .setContentTitle(postponed ? "💪 Hahó, most már tényleg edzés van!" : "💪 Hahó, edzés van!")
                .setContentText(DAYS[day] + " · " + count + " gyakorlat · kb. " + mins + " perc")
                .setCategory(Notification.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .setContentIntent(open)
                .addAction(new Notification.Action.Builder(null, "▶ Kezdés", start).build())
                .addAction(new Notification.Action.Builder(null, "+30 perc", plus30).build())
                .addAction(new Notification.Action.Builder(null, "Másik időpont", other).build())
                .build();
        nm.notify(500 + day, n);
    }

    static Intent launch(Context c, String act, int day) {
        Intent i = new Intent(c, MainActivity.class);
        i.setAction("hu.edzes.LAUNCH." + act + "." + day);
        i.putExtra("act", act);
        i.putExtra("day", day);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return i;
    }
}
