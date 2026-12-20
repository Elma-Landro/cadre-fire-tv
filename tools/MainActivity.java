// Java reference equivalent of the two small Android classes in dex.py.
// Authoritative build from the Python emitter enumerates the packaged files.
package io.github.elmalandro.cadre.libre.v16;
import android.app.Activity;
import android.content.res.AssetManager;
import android.os.*;
import android.view.*;
import android.webkit.*;
import java.util.Arrays;
import java.io.IOException;

public final class MainActivity extends Activity {
    private WebView screen;
    private long lastBack;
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
                    screen.evaluateJavascript("window.fireKey && window.fireKey("+k+")",null);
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
        super.onResume(); screen.onResume(); screen.setSystemUiVisibility(5894);
        screen.evaluateJavascript("window.cadreLife && window.cadreLife(true)",null);
    }
    @Override protected void onPause() {
        super.onPause(); screen.onPause();
        screen.evaluateJavascript("window.cadreLife && window.cadreLife(false)",null);
    }
}
final class LocalClient extends WebViewClient {
    static final String ROOT="https://appassets.androidplatform.net/";
    private final AssetManager assets;
    LocalClient(AssetManager a){assets=a;}
    @Override public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
        if(!url.startsWith(ROOT))return null;
        String p=url.substring(ROOT.length());
        try {
            if(p.matches("(index[.]html|style[.]css|(?:catalog|drive|app|labels|live|online)[.]js|art/[A-Za-z0-9._-]+)")) {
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
