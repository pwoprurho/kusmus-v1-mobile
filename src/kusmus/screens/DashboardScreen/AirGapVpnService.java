package com.pocketpalai;

import android.content.Intent;
import android.net.VpnService;
import android.os.ParcelFileDescriptor;

public class AirGapVpnService extends VpnService {
    public static final String ACTION_START_AIRGAP = "ACTION_START_AIRGAP";
    public static final String ACTION_STOP_AIRGAP = "ACTION_STOP_AIRGAP";
    private ParcelFileDescriptor vpnInterface;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_START_AIRGAP.equals(intent.getAction())) {
            startAirGap();
        } else if (intent != null && ACTION_STOP_AIRGAP.equals(intent.getAction())) {
            stopAirGap();
        }
        return START_STICKY;
    }

    private void startAirGap() {
        if (vpnInterface == null) {
            Builder builder = new Builder();
            builder.addAddress("10.0.0.2", 32);
            builder.addRoute("0.0.0.0", 0); // Blackhole all IPv4 connectivity
            builder.addRoute("::", 0);      // Blackhole all IPv6 connectivity
            builder.setSession("KUSMUS Airtight Sandbox");
            try {
                vpnInterface = builder.establish();
            } catch (Exception e) {
                e.printStackTrace();
            }
        }
    }

    private void stopAirGap() {
        if (vpnInterface != null) {
            try { vpnInterface.close(); } catch (Exception e) { e.printStackTrace(); }
            vpnInterface = null;
        }
        stopSelf();
    }
}