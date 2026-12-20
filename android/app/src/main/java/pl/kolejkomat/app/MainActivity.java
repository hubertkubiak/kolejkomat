package pl.kolejkomat.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // local plugins of this app (must be registered before super.onCreate)
        registerPlugin(NativeGeocoderPlugin.class);
        registerPlugin(WidgetBridgePlugin.class);
        registerPlugin(DeviceSupportPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
