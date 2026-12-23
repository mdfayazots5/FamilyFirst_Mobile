package app.familyfirst.mobile;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** "Today": pending tasks and the next events, as the app last saved them. */
public class TodayWidget extends AppWidgetProvider {
    private static final int[] EVENT_ROWS = {R.id.widget_event_1, R.id.widget_event_2, R.id.widget_event_3};

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_today);
        JSONObject snapshot = WidgetLinks.snapshot(context);
        JSONArray events = snapshot == null ? null : snapshot.optJSONArray("events");

        show(views, R.id.widget_tasks, snapshot == null
                ? context.getString(R.string.widget_signed_out)
                : snapshot.optString("taskLine"));
        for (int i = 0; i < EVENT_ROWS.length; i++) {
            String line = events == null ? "" : events.optString(i);
            if (i == 0 && snapshot != null && line.isEmpty()) line = context.getString(R.string.widget_no_events);
            show(views, EVENT_ROWS[i], line);
        }
        show(views, R.id.widget_updated, snapshot == null ? "" : snapshot.optString("updated"));
        views.setOnClickPendingIntent(R.id.widget_root, WidgetLinks.open(context, "/", 1));
        manager.updateAppWidget(ids, views);
    }

    private static void show(RemoteViews views, int id, String text) {
        views.setTextViewText(id, text);
        views.setViewVisibility(id, text.isEmpty() ? View.GONE : View.VISIBLE);
    }

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, TodayWidget.class));
        if (ids.length > 0) new TodayWidget().onUpdate(context, manager, ids);
    }
}
