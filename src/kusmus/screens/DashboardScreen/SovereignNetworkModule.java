package com.pocketpalai;

import android.content.Intent;
import android.net.VpnService;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

public class SovereignNetworkModule extends ReactContextBaseJavaModule {
    public SovereignNetworkModule(ReactApplicationContext reactContext) {
        super(reactContext);
    }

    @Override
    public String getName() {
        return "SovereignNetworkModule";
    }

    @ReactMethod
    public void tearDownNetwork(Promise promise) {
        try {
            Intent intent = new Intent(getReactApplicationContext(), AirGapVpnService.class);
            intent.setAction(AirGapVpnService.ACTION_START_AIRGAP);
            getReactApplicationContext().startService(intent);
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("AIRGAP_ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void restoreNetwork(Promise promise) {
        try {
            Intent intent = new Intent(getReactApplicationContext(), AirGapVpnService.class);
            intent.setAction(AirGapVpnService.ACTION_STOP_AIRGAP);
            getReactApplicationContext().startService(intent);
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("AIRGAP_ERROR", e.getMessage());
        }
    }
}