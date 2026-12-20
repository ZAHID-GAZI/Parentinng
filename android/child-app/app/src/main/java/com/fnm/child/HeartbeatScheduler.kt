package com.fnm.child

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.SystemClock

object HeartbeatScheduler {
    fun start(context: Context) {
        val intent = Intent(context, HeartbeatReceiver::class.java)
        val pending = PendingIntent.getBroadcast(
            context,
            914,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        alarmManager.setInexactRepeating(
            AlarmManager.ELAPSED_REALTIME_WAKEUP,
            SystemClock.elapsedRealtime(),
            60_000,
            pending
        )
    }
}
