package pl.kolejkomat.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.review.ReviewInfo;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

/**
 * Small platform helpers without a Capacitor plugin of their own:
 * battery optimisation status (reliability of the daily background check),
 * the app's system settings page, and the Google Play in-app review flow.
 */
@CapacitorPlugin(name = "DeviceSupport")
public class DeviceSupportPlugin extends Plugin {

    /** Whether the system exempts the app from battery optimisation (no permission needed to read it). */
    @PluginMethod
    public void batteryStatus(PluginCall call) {
        Context ctx = getContext();
        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        JSObject ret = new JSObject();
        ret.put("ignoringOptimizations", pm != null && pm.isIgnoringBatteryOptimizations(ctx.getPackageName()));
        call.resolve(ret);
    }

    /** Opens "App info" of Kolejkomat: battery usage and notification settings live there. */
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Cannot open app settings", e);
        }
    }

    /**
     * Google Play in-app review. Play decides whether the card is shown (quota) and never
     * tells whether the user rated, so this always resolves once the flow ends.
     */
    @PluginMethod
    public void requestReview(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        ReviewManager manager = ReviewManagerFactory.create(activity);
        manager
            .requestReviewFlow()
            .addOnCompleteListener(request -> {
                if (!request.isSuccessful()) {
                    // not installed from Play, no Play Store, offline… — nothing to show
                    call.resolve();
                    return;
                }
                ReviewInfo info = request.getResult();
                manager.launchReviewFlow(activity, info).addOnCompleteListener(flow -> call.resolve());
            });
    }
}
