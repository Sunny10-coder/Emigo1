package app.emigo

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.os.Build
import android.view.View
import android.widget.RemoteViews
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import kotlin.math.max
import kotlin.math.min

object Notifier {
    private const val CHANNEL = "emigo"

    fun ensure(context: Context) {
        if (Build.VERSION.SDK_INT < 26) return
        val manager = context.getSystemService(NotificationManager::class.java)
        val channel = NotificationChannel(CHANNEL, "Moments", NotificationManager.IMPORTANCE_DEFAULT)
        channel.description = "Photos, pings, and replies from your circle"
        manager.createNotificationChannel(channel)
    }

    fun show(context: Context, title: String, body: String, open: String, extraKey: String, extra: String) {
        ensure(context)
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(context, android.Manifest.permission.POST_NOTIFICATIONS)
            != android.content.pm.PackageManager.PERMISSION_GRANTED
        ) {
            return
        }
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("open", open)
            if (extraKey.isNotEmpty()) putExtra(extraKey, extra)
        }
        val pending = PendingIntent.getActivity(
            context,
            (open + extra).hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val notification = NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle(title)
            .setContentText(body)
            .setAutoCancel(true)
            .setContentIntent(pending)
            .build()
        NotificationManagerCompat.from(context).notify((title + extra).hashCode(), notification)
    }
}

object Widgets {
    fun refresh(context: Context) {
        val manager = AppWidgetManager.getInstance(context)
        val ids = manager.getAppWidgetIds(ComponentName(context, PhotoWidget::class.java))
        ids.forEach { update(context, manager, it) }
    }

    fun update(context: Context, manager: AppWidgetManager, widgetId: Int) {
        val store = (context.applicationContext as EmigoApp).store
        val model = store.state.value
        val slot = model.widgets.find { it.id == widgetId } ?: WidgetSlot(widgetId, null)
        val moment = model.widgetMoment(slot)
        val views = RemoteViews(context.packageName, R.layout.widget_photo)
        val friend = moment?.let { model.friend(it.authorId) }
        if (moment != null && FileOk(moment.path)) {
            val bitmap = frame(moment.path, model.widgetFit)
            if (bitmap != null) views.setImageViewBitmap(R.id.photo, bitmap)
            views.setViewVisibility(R.id.photo, View.VISIBLE)
        } else {
            views.setImageViewResource(R.id.photo, R.drawable.widget_bg)
        }
        if (model.widgetNames && friend != null && moment != null) {
            views.setViewVisibility(R.id.caption, View.VISIBLE)
            views.setTextViewText(R.id.caption, "${friend.name} · ${relTime(moment.at)}")
        } else if (moment == null) {
            views.setViewVisibility(R.id.caption, View.VISIBLE)
            views.setTextViewText(R.id.caption, "Waiting for a photo")
        } else {
            views.setViewVisibility(R.id.caption, View.GONE)
        }
        val open = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            if (moment != null) {
                putExtra("open", "moment")
                putExtra("momentId", moment.id)
            } else {
                putExtra("open", "widgets")
            }
        }
        val pending = PendingIntent.getActivity(
            context,
            widgetId,
            open,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        views.setOnClickPendingIntent(R.id.root, pending)
        manager.updateAppWidget(widgetId, views)
    }

    private fun FileOk(path: String) = java.io.File(path).exists()

    private fun frame(path: String, fit: Boolean): Bitmap? {
        val raw = BitmapFactory.decodeFile(path) ?: return null
        val size = 420
        val out = Bitmap.createBitmap(size, size, Bitmap.Config.RGB_565)
        val canvas = Canvas(out)
        canvas.drawColor(android.graphics.Color.BLACK)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
        val sw = raw.width.toFloat()
        val sh = raw.height.toFloat()
        val dst = RectF()
        val src = Rect()
        if (fit) {
            val scale = min(size / sw, size / sh)
            val w = sw * scale
            val h = sh * scale
            val left = (size - w) / 2f
            val top = (size - h) / 2f
            dst.set(left, top, left + w, top + h)
            src.set(0, 0, raw.width, raw.height)
        } else {
            val scale = max(size / sw, size / sh)
            val w = size / scale
            val h = size / scale
            val left = (sw - w) / 2f
            val top = (sh - h) / 2f
            src.set(left.toInt(), top.toInt(), (left + w).toInt(), (top + h).toInt())
            dst.set(0f, 0f, size.toFloat(), size.toFloat())
        }
        canvas.drawBitmap(raw, src, dst, paint)
        raw.recycle()
        return out
    }
}

class PhotoWidget : android.appwidget.AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { Widgets.update(context, manager, it) }
    }

    override fun onDeleted(context: Context, ids: IntArray) {
        val store = (context.applicationContext as EmigoApp).store
        ids.forEach { store.removeWidget(it) }
    }
}
