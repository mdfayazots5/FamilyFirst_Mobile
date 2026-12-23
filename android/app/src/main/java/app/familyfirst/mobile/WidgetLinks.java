package app.familyfirst.mobile;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;

import org.json.JSONException;
import org.json.JSONObject;

/** Shared by the widgets: the saved snapshot, and a tap that opens one screen of the app. */
final class WidgetLinks {
    private WidgetLinks() {}

    static JSONObject snapshot(Context context) {
        String saved = context.getSharedPreferences(FamilyWidgetsPlugin.PREFS, Context.MODE_PRIVATE)
                .getString(FamilyWidgetsPlugin.KEY, null);
        if (saved == null) return null;
        try {
            return new JSONObject(saved);
        } catch (JSONException broken) {
            return null;
        }
    }

    static PendingIntent open(Context context, String path, int requestCode) {
        // An explicit intent: no other app can receive it. Capacitor reports the data as the opened URL.
        Intent intent = new Intent(context, MainActivity.class)
                .setAction(Intent.ACTION_VIEW)
                .setData(Uri.parse("familyfirst://open" + path));
        return PendingIntent.getActivity(context, requestCode, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
