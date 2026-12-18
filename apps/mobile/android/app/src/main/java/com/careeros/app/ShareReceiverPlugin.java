package com.careeros.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ShareReceiver")
public class ShareReceiverPlugin extends Plugin {

    private static String pendingText = null;
    private static String pendingSubject = null;
    private static ShareReceiverPlugin activeInstance = null;

    @Override
    public void load() {
        activeInstance = this;
    }

    public static void handleSharedText(String text, String subject) {
        if (text == null || text.trim().isEmpty()) {
            return;
        }
        pendingText = text;
        pendingSubject = subject != null ? subject : "";

        if (activeInstance != null) {
            JSObject payload = new JSObject();
            payload.put("text", pendingText);
            payload.put("subject", pendingSubject);
            activeInstance.notifyListeners("shareReceived", payload);
        }
    }

    @PluginMethod
    public void consumePendingShare(PluginCall call) {
        JSObject result = new JSObject();
        if (pendingText != null && !pendingText.trim().isEmpty()) {
            result.put("text", pendingText);
            result.put("subject", pendingSubject != null ? pendingSubject : "");
            pendingText = null;
            pendingSubject = null;
        } else {
            result.put("text", "");
            result.put("subject", "");
        }
        call.resolve(result);
    }
}
