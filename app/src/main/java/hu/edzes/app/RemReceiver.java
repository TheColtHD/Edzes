package hu.edzes.app;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.widget.Toast;

public class RemReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent in) {
        String a = in.getAction();
        if ("hu.edzes.FIRE".equals(a)) {
            int day = in.getIntExtra("day", 0);
            Rem.notify(c, day, in.getBooleanExtra("postponed", false));
            Rem.scheduleAll(c); // következő heti emlékeztető
        } else if ("hu.edzes.P30".equals(a)) {
            int day = in.getIntExtra("day", 0);
            Rem.postpone(c, day, System.currentTimeMillis() + 30 * 60_000L);
            c.getSystemService(NotificationManager.class).cancel(500 + day);
            Toast.makeText(c, "Edzés elhalasztva 30 perccel", Toast.LENGTH_SHORT).show();
        } else {
            Rem.scheduleAll(c); // újraindítás, frissítés, időátállítás
        }
    }
}
