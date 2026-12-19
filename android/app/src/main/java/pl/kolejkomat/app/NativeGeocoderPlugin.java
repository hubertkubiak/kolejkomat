package pl.kolejkomat.app;

import android.location.Address;
import android.location.Geocoder;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Exposes android.location.Geocoder to the web layer (spec 3.5: facilities without
 * coordinates are geocoded by address; results are cached permanently by the app).
 *
 * Only facility addresses and town names are geocoded — never the user's position.
 */
@CapacitorPlugin(name = "NativeGeocoder")
public class NativeGeocoderPlugin extends Plugin {

    private final ExecutorService executor = Executors.newFixedThreadPool(2);

    @PluginMethod
    public void geocode(PluginCall call) {
        String query = call.getString("query");
        if (query == null || query.trim().isEmpty()) {
            call.reject("query is required");
            return;
        }
        if (!Geocoder.isPresent()) {
            resolve(call, null);
            return;
        }
        Geocoder geocoder = new Geocoder(getContext(), new Locale("pl", "PL"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            geocoder.getFromLocationName(
                query,
                1,
                new Geocoder.GeocodeListener() {
                    @Override
                    public void onGeocode(List<Address> addresses) {
                        resolve(call, addresses);
                    }

                    @Override
                    public void onError(String errorMessage) {
                        resolve(call, null);
                    }
                }
            );
        } else {
            executor.execute(() -> {
                try {
                    @SuppressWarnings("deprecation")
                    List<Address> addresses = geocoder.getFromLocationName(query, 1);
                    resolve(call, addresses);
                } catch (Exception e) {
                    resolve(call, null);
                }
            });
        }
    }

    private void resolve(PluginCall call, List<Address> addresses) {
        JSArray results = new JSArray();
        if (addresses != null) {
            for (Address a : addresses) {
                if (!a.hasLatitude() || !a.hasLongitude()) continue;
                JSObject o = new JSObject();
                o.put("lat", a.getLatitude());
                o.put("lng", a.getLongitude());
                results.put(o);
            }
        }
        JSObject ret = new JSObject();
        ret.put("results", results);
        call.resolve(ret);
    }
}
