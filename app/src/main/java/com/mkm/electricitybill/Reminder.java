package com.mkm.electricitybill;

import android.app.*;
import android.content.*;
import java.util.Calendar;

/** تنبيه شهري بموعد قراءة العدادات */
public class Reminder extends BroadcastReceiver {
  private static final String FIRE = "com.mkm.electricitybill.REMIND";

  static void schedule(Context c) {
    SharedPreferences p = c.getSharedPreferences("app", Context.MODE_PRIVATE);
    PendingIntent pi = PendingIntent.getBroadcast(c, 1, new Intent(c, Reminder.class).setAction(FIRE), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    AlarmManager am = c.getSystemService(AlarmManager.class);
    am.cancel(pi);
    if (!p.getBoolean("remind", false)) return;
    Calendar t = Calendar.getInstance();
    t.set(Calendar.DAY_OF_MONTH, p.getInt("day", 1)); t.set(Calendar.HOUR_OF_DAY, p.getInt("hour", 18));
    t.set(Calendar.MINUTE, 0); t.set(Calendar.SECOND, 0); t.set(Calendar.MILLISECOND, 0);
    if (t.getTimeInMillis() <= System.currentTimeMillis()) t.add(Calendar.MONTH, 1);
    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t.getTimeInMillis(), pi);
  }

  @Override public void onReceive(Context c, Intent i) {
    if (FIRE.equals(i.getAction())) {
      NotificationManager nm = c.getSystemService(NotificationManager.class);
      nm.createNotificationChannel(new NotificationChannel("read", "موعد قراءة العدادات", NotificationManager.IMPORTANCE_HIGH));
      PendingIntent open = PendingIntent.getActivity(c, 2, new Intent(c, MainActivity.class).putExtra("new", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
      nm.notify(1, new Notification.Builder(c, "read").setSmallIcon(R.drawable.ic_note).setColor(0xFFFFD60A)
          .setContentTitle("موعد قراءة العدادات").setContentText("اضغط لتسجيل القراءات الجديدة").setContentIntent(open).setAutoCancel(true).build());
    }
    schedule(c);
  }
}
