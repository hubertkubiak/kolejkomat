package pl.kolejkomat.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.review.ReviewInfo;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;
import java.util.ArrayList;

/**
 * Small platform helpers without a Capacitor plugin of their own:
 * battery optimisation status (reliability of the daily background check),
 * the app's system settings page, the Google Play in-app review flow and
 * voice input through the system speech dialog (no microphone permission needed:
 * the speech app records, Kolejkomat only gets the text).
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

    /** Whether a speech recognizer (usually Google) is installed. */
    @PluginMethod
    public void speechAvailable(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("available", speechIntent("").resolveActivity(getContext().getPackageManager()) != null);
        call.resolve(ret);
    }

    /** Opens the system "Mów teraz" dialog in Polish and resolves with what was understood. */
    @PluginMethod
    public void recognizeSpeech(PluginCall call) {
        Intent intent = speechIntent(call.getString("prompt", "Powiedz, czego szukasz"));
        if (intent.resolveActivity(getContext().getPackageManager()) == null) {
            call.reject("Speech recognition not available", "UNAVAILABLE");
            return;
        }
        startActivityForResult(call, intent, "speechResult");
    }

    @ActivityCallback
    private void speechResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject ret = new JSObject();
        JSArray alternatives = new JSArray();
        Intent data = result.getData();
        ArrayList<String> matches = data != null ? data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
        if (result.getResultCode() == Activity.RESULT_OK && matches != null) {
            for (String m : matches) alternatives.put(m);
        }
        ret.put("text", alternatives.length() > 0 ? alternatives.optString(0) : null);
        ret.put("alternatives", alternatives);
        call.resolve(ret);
    }

    private Intent speechIntent(String prompt) {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "pl-PL");
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT, prompt);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
        return intent;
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
