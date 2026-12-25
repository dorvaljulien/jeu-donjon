package fr.malfosse.jeu;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** Une seule fenêtre : le jeu, servi depuis les fichiers de l'application, sans aucun accès au réseau. */
public class Principale extends Activity {
    private static final String HOTE = "malfosse.jeu", ACCUEIL = "https://" + HOTE + "/index.html";
    private WebView vue;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        Window f = getWindow();
        f.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        try { // l'image passe sous l'encoche (API 28), attribut absent du SDK de compilation
            WindowManager.LayoutParams p = f.getAttributes();
            WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1);
            f.setAttributes(p);
        } catch (Exception e) { /* appareil plus ancien : pas d'encoche à gérer */ }

        vue = new WebView(this);
        vue.setBackgroundColor(0xff0c0807);
        vue.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = vue.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " Malfosse/1");
        vue.setWebViewClient(new Serveur());
        setContentView(vue);
        pleinEcran();
        vue.loadUrl(ACCUEIL);
    }

    private void pleinEcran() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override
    public void onWindowFocusChanged(boolean actif) {
        super.onWindowFocusChanged(actif);
        if (actif) pleinEcran();
    }

    @Override
    protected void onPause() {
        vue.evaluateJavascript("window.jeu && (jeu.sauver(), jeu.A.pause(true))", null);
        vue.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        vue.onResume();
        vue.evaluateJavascript("window.jeu && jeu.A.pause(false)", null);
    }

    @Override
    protected void onDestroy() {
        vue.destroy();
        super.onDestroy();
    }

    /** Le bouton retour ferme d'abord les panneaux du jeu, puis met l'application de côté. */
    @Override
    public void onBackPressed() {
        vue.evaluateJavascript("!!(window.jeu && jeu.retour())", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String r) {
                if (!"true".equals(r)) moveTaskToBack(true);
            }
        });
    }

    private class Serveur extends WebViewClient {
        private final Map<String, String> types = new HashMap<String, String>();

        Serveur() {
            types.put("html", "text/html");
            types.put("css", "text/css");
            types.put("js", "text/javascript");
            types.put("json", "application/json");
            types.put("webp", "image/webp");
            types.put("woff2", "font/woff2");
            types.put("txt", "text/plain");
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            String chemin = q.getUrl().getPath();
            if (!HOTE.equals(q.getUrl().getHost()) || chemin == null || chemin.contains("..")) return refus();
            String type = types.get(chemin.substring(chemin.lastIndexOf('.') + 1));
            try {
                boolean texte = type != null && (type.startsWith("text/") || type.endsWith("json"));
                Map<String, String> tetes = new HashMap<String, String>();
                tetes.put("Cache-Control", "no-cache");
                return new WebResourceResponse(type, texte ? "utf-8" : null, 200, "OK", tetes, getAssets().open("web" + chemin));
            } catch (IOException e) {
                return refus();
            }
        }

        private WebResourceResponse refus() {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Introuvable", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
        }

        // Apparue en API 24, un cran après le SDK de compilation : pas d'annotation possible.
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
            return !HOTE.equals(q.getUrl().getHost());
        }
    }
}
