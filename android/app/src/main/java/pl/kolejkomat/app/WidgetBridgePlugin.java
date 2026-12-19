package pl.kolejkomat.app;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import pl.kolejkomat.app.widget.WaitWidgetUpdater;

/**
 * Writes the snapshot shown by the home-screen widget into shared preferences.
 * The Glance widget only reads it (spec 9, stage 2) and opens the app on tap.
 */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {

    public static final String PREFS = "kolejkomat_widget";

    @PluginMethod
    public void update(PluginCall call) {
        SharedPreferences.Editor e = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
        if (Boolean.TRUE.equals(call.getBoolean("clear", false))) {
            e.clear();
        } else {
            e.putString("label", call.getString("label", ""));
            e.putString("where", call.getString("where", ""));
            e.putString("place", call.getString("place", ""));
            e.putString("route", call.getString("route", "/tabs/watches"));
            Integer days = call.getInt("days");
            if (days == null) e.remove("days");
            else e.putInt("days", days);
            Integer delta = call.getInt("delta");
            if (delta == null) e.remove("delta");
            else e.putInt("delta", delta);
            e.putLong("updatedAt", call.getLong("updatedAt", System.currentTimeMillis()));
        }
        e.apply();
        WaitWidgetUpdater.updateAll(getContext());
        call.resolve(new JSObject());
    }
}
