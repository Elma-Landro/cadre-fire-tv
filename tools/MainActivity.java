// SPDX-License-Identifier: GPL-3.0-only
package io.github.elmalandro.cadre.libre.v16;
import android.app.Activity;
import android.content.res.AssetManager;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.*;
import java.util.Enumeration;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.nio.charset.StandardCharsets;
import java.io.IOException;

public final class MainActivity extends Activity {
    private WebView screen;
    private long lastBack;
    // The local page has no native JS interface. Only an actual remote key
    // can ask Android to open the listener. All evaluations target the main frame.
    private volatile Session active;
    private boolean foreground;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Runnable expiry = new Runnable() {public void run(){disconnect();}};
    private final AtomicInteger serial = new AtomicInteger();

    private boolean ready() {
        return foreground && (LocalClient.ROOT+"index.html").equals(screen.getUrl());
    }
    private void extend() {
        ui.removeCallbacks(expiry);
        ui.postDelayed(expiry, 30 * 60 * 1000L);
    }
    private void pairing(String value) {
        screen.evaluateJavascript("window.cadrePair && window.cadrePair("+value+")",null);
    }
    private void disconnect() {
        Session previous = active;
        active = null;
        ui.removeCallbacks(expiry);
        if (previous != null) {
            previous.server.stop();
            pairing("''");
        }
    }
    private final ValueCallback<String> hardware = new ValueCallback<String>() {
        public void onReceiveValue(String answer) { result(answer); }
    };
    private void result(String answer) {
        if (!ready()) return;
        if ("\"stop\"".equals(answer)) disconnect();
        if (!"\"start\"".equals(answer)) return;
        disconnect();
        Session next = new Session();
        active = next;
        extend();
        new Thread(next, "Cadre-Start").start();
    }
    private static InetAddress network() throws IOException {
        InetAddress ethernet = null;
        Enumeration<NetworkInterface> all = NetworkInterface.getNetworkInterfaces();
        while (all != null && all.hasMoreElements()) {
            NetworkInterface n = all.nextElement();
            String name = n.getName();
            if (!(name.startsWith("wlan") || name.startsWith("eth") || name.startsWith("en"))) continue;
            Enumeration<InetAddress> addresses = n.getInetAddresses();
            while (addresses.hasMoreElements()) {
                InetAddress ip = addresses.nextElement();
                if (ip instanceof Inet4Address && ip.isSiteLocalAddress()) {
                    if (name.startsWith("wlan")) return ip;
                    ethernet = ip;
                }
            }
        }
        if (ethernet != null) return ethernet;
        throw new IOException("Wi-Fi indisponible");
    }

    private final class Session implements LanServer.Handler, Runnable {
        final LanServer server = new LanServer(this);
        @Override public void run() {
            try {
                InetAddress ip = network();
                if (active != this) return;
                String url = server.start(ip);
                ui.post(new Runnable() {public void run() {
                    if (active == Session.this && ready()) pairing(org.json.JSONObject.quote(url));
                    else { server.stop(); if (active == Session.this) disconnect(); }
                }});
            } catch (Exception e) {
                ui.post(new Runnable() {public void run() {
                    if (active == Session.this) { disconnect(); pairing("null"); }
                }});
            }
        }
        @Override public byte[] asset(String filename) throws IOException {
            if (active != this || !filename.matches("index[.]html|phone[.](css|js)"))
                throw new IOException();
            try (InputStream input = getAssets().open("phone/"+filename);
                 ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[8192];
                int n;
                while ((n = input.read(buffer)) != -1) out.write(buffer,0,n);
                return out.toByteArray();
            }
        }
        @Override public String api(String body) throws Exception {
            if (active != this) return null;
            // Do not interpolate network input into executable JS.
            String encoded = Base64.encodeToString(body.getBytes(StandardCharsets.UTF_8),Base64.NO_WRAP);
            int ticket = serial.incrementAndGet();
            CountDownLatch done = new CountDownLatch(1);
            String[] answer = new String[1];
            long until = SystemClock.elapsedRealtime() + 10000;
            class Request implements Runnable, ValueCallback<String> {
                boolean submitted;
                public void run() {
                    if (active != Session.this || !ready() || SystemClock.elapsedRealtime() >= until) {
                        done.countDown(); return;
                    }
                    String code = submitted ? "window.cadreRead("+ticket+")" :
                        "window.cadrePhone('"+encoded+"',"+ticket+")";
                    submitted = true;
                    screen.evaluateJavascript(code,this);
                }
                public void onReceiveValue(String text) {
                    if (active == Session.this && text != null) {
                        if ("null".equals(text)) { ui.postDelayed(this,100); return; }
                        if (text.startsWith("{")) {
                            answer[0] = text;
                            // Background polling and previews must not keep a session alive.
                            if (!body.contains("\"state\"") && !body.contains("\"thumb\"")) extend();
                        }
                    }
                    done.countDown();
                }
            }
            ui.post(new Request());
            return done.await(11,TimeUnit.SECONDS) && active == this ? answer[0] : null;
        }
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN |
                             WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        screen = new WebView(this);
        screen.setBackgroundColor(0xff000000);
        screen.setSystemUiVisibility(5894);
        WebSettings s = screen.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        screen.setWebChromeClient(new WebChromeClient());
        screen.setWebViewClient(new LocalClient(getAssets()));
        setContentView(screen);
        screen.requestFocus();
        screen.loadUrl(LocalClient.ROOT+"index.html");
    }
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        switch (k) {
            case 19: case 20: case 21: case 22: case 23: case 66: case 82:
            case 85: case 87: case 88: case 89: case 90: case 126: case 127:
                if(e.getAction()==0 && e.getRepeatCount()==0)
                    if(ready()) screen.evaluateJavascript("window.cadreHardware && window.cadreHardware("+k+")",hardware);
                return true;
            default: return super.dispatchKeyEvent(e);
        }
    }
    @Override public void onBackPressed() {
        long t = SystemClock.elapsedRealtime();
        if(t-lastBack < 1700 && "CadreExit".equals(screen.getTitle())) {finish();return;}
        lastBack=t;
        screen.evaluateJavascript("window.fireKey && window.fireKey(4)",null);
    }
    @Override protected void onResume() {
        super.onResume(); foreground=true; screen.onResume(); screen.setSystemUiVisibility(5894);
        screen.evaluateJavascript("window.cadreLife && window.cadreLife(true)",null);
    }
    @Override protected void onPause() {
        foreground=false; disconnect();
        screen.evaluateJavascript("window.cadreLife && window.cadreLife(false)",null);
        screen.onPause(); super.onPause();
    }
    @Override protected void onDestroy() {disconnect(); screen.destroy(); super.onDestroy();}
}
final class LocalClient extends WebViewClient {
    static final String ROOT="https://appassets.androidplatform.net/";
    private final AssetManager assets;
    LocalClient(AssetManager a){assets=a;}
    @Override public boolean shouldOverrideUrlLoading(WebView v,String url) {return !url.startsWith(ROOT);}
    @Override public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
        if(!url.startsWith(ROOT))return null;
        String p=url.substring(ROOT.length());
        if (p.startsWith("inventory/")) return InventoryHttp.open(p);
        try {
            if(p.matches("(index[.]html|style[.]css|(?:catalog|drive|app|labels|live|online|online-list|qrcode)[.]js|art/[A-Za-z0-9._-]+)")) {
                String mime = p.endsWith(".js") ? "application/javascript" :
                    p.endsWith(".css") ? "text/css" : p.endsWith(".html") ? "text/html" :
                    p.endsWith(".svg") ? "image/svg+xml" :
                    p.endsWith(".webm") ? "video/webm" : p.endsWith(".mp4") ? "video/mp4" :
                    p.endsWith(".jpg") ? "image/jpeg" : p.endsWith(".webp") ? "image/webp" :
                    p.endsWith(".png") ? "image/png" : "image/gif";
                boolean text = mime.startsWith("text/") || mime.equals("application/javascript")
                               || mime.equals("image/svg+xml");
                return new WebResourceResponse(mime,text?"UTF-8":null,assets.open(p));
            }
        } catch(IOException ignored) {}
        return new WebResourceResponse("text/plain","UTF-8",null);
    }
}
