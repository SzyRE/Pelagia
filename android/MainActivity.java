package art.pelagia.night;

import android.Manifest;
import android.app.AlertDialog;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.DialogInterface;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.webkit.*;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int VIDEO = 72;
    private static final String PREFS = "pelagia", BLOCKED = "camera_blocked";
    private WebView view;
    private PermissionRequest pending;
    private boolean foreground;

    private static boolean local(Uri url) {
        return "https".equals(url.getScheme()) && HOST.equals(url.getAuthority());
    }
    private static String mime(String name) {
        if(name.endsWith(".wasm")) return "application/wasm";
        if(name.endsWith(".mp3")) return "audio/mpeg";
        if(name.endsWith(".html")) return "text/html";
        if(name.endsWith(".css")) return "text/css";
        if(name.endsWith(".js")) return "application/javascript";
        if(name.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }
    private WebResourceResponse asset(Uri url) {
        String path = url.getPath();
        if (local(url) && path != null && path.matches("/[a-zA-Z0-9._/-]+") && !path.contains("..")) {
            try {
                String type = mime(path);
                return new WebResourceResponse(type,
                    type.startsWith("text") || type.endsWith("javascript") ? "UTF-8" : null,
                    getAssets().open(path.substring(1)));
            } catch (IOException missing) { /* fail closed */ }
        }
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",
            Collections.<String,String>emptyMap(),new ByteArrayInputStream(new byte[0]));
    }

    private void finishRequest(boolean allowed) {
        PermissionRequest request = pending;
        pending = null;
        if(request == null) return;
        try {
            if(allowed && foreground && HOME.equals(view.getUrl()))
                request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            else request.deny();
        } catch(RuntimeException stale) { /* request already settled by the WebView */ }
    }
    private boolean blocked() {
        return getSharedPreferences(PREFS,MODE_PRIVATE).getBoolean(BLOCKED,false);
    }
    private void setBlocked(boolean value) {
        SharedPreferences.Editor editor = getSharedPreferences(PREFS,MODE_PRIVATE).edit();
        if(value) editor.putBoolean(BLOCKED,true); else editor.remove(BLOCKED);
        editor.apply();
    }
    private void askSettings() {
        if(isFinishing() || isDestroyed()) return;
        new AlertDialog.Builder(this)
            .setTitle("Camera permission")
            .setMessage("Android is not allowing Pelagia to use the camera. Turn on Camera for Pelagia in settings, then tap Enable camera again. Demo works without a camera.")
            .setPositiveButton("Open settings", new DialogInterface.OnClickListener() {
                @Override public void onClick(DialogInterface dialog, int which) {
                    try {
                        startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            Uri.fromParts("package",getPackageName(),null)));
                    } catch(RuntimeException unavailable) { /* leave the message visible */ }
                }
            })
            .setNegativeButton("Not now", null)
            .show();
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        view = new WebView(this);
        setContentView(view);
        view.setBackgroundColor(Color.rgb(3,5,16));
        WebSettings settings = view.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptEnabled(true);
        settings.setGeolocationEnabled(false);
        settings.setSupportMultipleWindows(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setTextZoom(100);
        settings.setMediaPlaybackRequiresUserGesture(false);
        view.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return asset(r.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !HOME.equals(r.getUrl().toString());
            }
        });
        view.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest r) {
                String[] res = r.getResources();
                if(!foreground || pending!=null || !local(r.getOrigin()) || !HOME.equals(view.getUrl())
                        || res.length!=1 || !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res[0])) {
                    try { r.deny(); } catch(RuntimeException ignored) {}
                    return;
                }
                pending = r;
                if(checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED) {
                    setBlocked(false);
                    finishRequest(true);
                } else if(blocked()) {
                    finishRequest(false);
                    askSettings();
                } else requestPermissions(new String[]{Manifest.permission.CAMERA},VIDEO);
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest r) {
                if (pending==r) pending=null;
            }
        });
        view.loadUrl(HOME);
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] results) {
        super.onRequestPermissionsResult(code,names,results);
        if(code!=VIDEO) return;
        if(results.length==1 && results[0]==PackageManager.PERMISSION_GRANTED) {
            setBlocked(false);
            finishRequest(true);
            return;
        }
        boolean blocked = !shouldShowRequestPermissionRationale(Manifest.permission.CAMERA);
        if(blocked) setBlocked(true);
        finishRequest(false);
        if(blocked) askSettings();
    }
    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if(focused)view.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
            View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
    @Override protected void onResume() {
        super.onResume();
        if(blocked() && checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED) setBlocked(false);
    }
    @Override protected void onStart() {
        super.onStart();foreground=true;view.onResume();
        view.evaluateJavascript("window.dispatchEvent(new Event('pelagia-resume'))",null);
    }
    @Override protected void onStop() {
        foreground=false;
        finishRequest(false);
        view.evaluateJavascript("window.dispatchEvent(new Event('pelagia-pause'))",null);
        view.onPause();super.onStop();
    }
    @Override protected void onDestroy() {
        view.destroy();super.onDestroy();
    }
}

