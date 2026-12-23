package app.familyfirst.mobile;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.widget.RemoteViews;

import org.json.JSONObject;

/** One tap opens the SOS screen. It never sends anything by itself: the screen still needs the 2-second hold. */
public class SosWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        JSONObject snapshot = WidgetLinks.snapshot(context);
        String path = snapshot == null ? "/" : snapshot.optString("sosPath", "/safety");
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_sos);
        views.setOnClickPendingIntent(R.id.widget_root, WidgetLinks.open(context, path, 2));
        manager.updateAppWidget(ids, views);
    }

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, SosWidget.class));
        if (ids.length > 0) new SosWidget().onUpdate(context, manager, ids);
    }
}
