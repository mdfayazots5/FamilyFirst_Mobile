package app.familyfirst.mobile;

import android.content.Context;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Stores the small text snapshot the home screen widgets draw. The web app decides what goes in it. */
@CapacitorPlugin(name = "FamilyWidgets")
public class FamilyWidgetsPlugin extends Plugin {
    static final String PREFS = "familyfirst_widgets";
    static final String KEY = "snapshot";

    @PluginMethod
    public void save(PluginCall call) {
        JSObject snapshot = call.getObject("snapshot");
        if (snapshot == null) {
            call.reject("snapshot is required");
            return;
        }
        Context context = getContext();
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, snapshot.toString()).apply();
        refresh(context);
        call.resolve();
    }

    @PluginMethod
    public void clear(PluginCall call) {
        Context context = getContext();
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply();
        refresh(context);
        call.resolve();
    }

    private static void refresh(Context context) {
        TodayWidget.refreshAll(context);
        SosWidget.refreshAll(context);
    }
}
