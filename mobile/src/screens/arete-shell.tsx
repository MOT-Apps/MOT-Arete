/**
 * MOT Arete phone shell — the only custom screen in this app.
 *
 * The iPhone and Android app is a full-screen view of the existing website.
 * Home, Me, Breathe, Meditate, Nutrition, Sleep, Stretch, Workout, the
 * Equipment Library and the Exercise Library all stay in the website. This
 * file does not copy any of that. When the website on main is updated and
 * GitHub Pages rebuilds, the phone app shows the new version the next time
 * it has a connection.
 *
 * arete-shell.web.tsx is the same screen for the browser preview (`npx expo
 * start --web`). The WebView package only runs on iPhone and Android, so the
 * browser uses a plain frame of the same address.
 */
import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { ARETE_URL, INK, PAPER, isAreteUrl } from '@/screens/arete-url';

/**
 * Runs inside the page before Arete's own scripts.
 *
 * Two small adjustments, both so the website can sit in a phone frame:
 * 1. Tell the page it is installed (standalone). Arete then hides
 *    "Add to Home Screen", which would be wrong inside the real app.
 * 2. Pass the notch and home-indicator padding through. Arete already
 *    reads --safeT and --safeB; a WebView does not always fill those in.
 */
function pageScript(top: number, bottom: number): string {
  const safeTop = Math.round(top);
  const safeBottom = Math.round(bottom);
  return `
    (function () {
      try {
        var nativeMatch = window.matchMedia.bind(window);
        window.matchMedia = function (query) {
          var q = String(query);
          if (q.indexOf("display-mode") !== -1 && q.indexOf("standalone") !== -1) {
            return {
              matches: true,
              media: q,
              onchange: null,
              addListener: function () {},
              removeListener: function () {},
              addEventListener: function () {},
              removeEventListener: function () {},
              dispatchEvent: function () { return false; }
            };
          }
          return nativeMatch(query);
        };
      } catch (e) {}
      try {
        Object.defineProperty(Navigator.prototype, "standalone", {
          configurable: true,
          get: function () { return true; }
        });
      } catch (e) {}
      function pad() {
        var root = document.documentElement;
        if (!root) return;
        root.style.setProperty("--safeT", "${safeTop}px");
        root.style.setProperty("--safeB", "${safeBottom}px");
      }
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pad);
      else pad();
    })();
    true;
  `;
}

export function AreteShell() {
  const webRef = useRef<WebView<object>>(null);
  const insets = useSafeAreaInsets();
  const script = pageScript(insets.top, insets.bottom);

  return (
    <View style={styles.root}>
      <WebView<object>
        ref={webRef}
        source={{ uri: ARETE_URL }}
        style={styles.web}
        originWhitelist={['https://*']}
        onShouldStartLoadWithRequest={(request) => isAreteUrl(request.url)}
        injectedJavaScriptBeforeContentLoaded={script}
        onLoadEnd={() => {
          webRef.current?.injectJavaScript(script);
        }}
        onContentProcessDidTerminate={() => webRef.current?.reload()}
        startInLoadingState
        renderLoading={() => (
          <View style={styles.loading}>
            <Text style={styles.brand}>Arete</Text>
            <Text style={styles.by}>by MOT</Text>
          </View>
        )}
        renderError={() => <LoadError onRetry={() => webRef.current?.reload()} />}
        javaScriptEnabled
        domStorageEnabled
        cacheEnabled
        setSupportMultipleWindows={false}
        allowsBackForwardNavigationGestures={false}
        contentInsetAdjustmentBehavior="never"
        textZoom={100}
        setBuiltInZoomControls={false}
        androidLayerType="hardware"
        applicationNameForUserAgent="MOTArete"
      />
    </View>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={styles.loading}>
      <Text style={styles.brand}>Arete</Text>
      <Text style={styles.message}>
        Arete could not load. The first open needs a connection. Check the signal, then try again.
      </Text>
      <Pressable style={styles.button} onPress={onRetry}>
        <Text style={styles.buttonText}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: PAPER,
  },
  web: {
    flex: 1,
    backgroundColor: PAPER,
  },
  loading: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: PAPER,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  brand: {
    fontSize: 48,
    color: INK,
    fontWeight: '700',
  },
  by: {
    marginTop: 8,
    fontSize: 16,
    letterSpacing: 3,
    color: '#a8793a',
  },
  message: {
    marginTop: 16,
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
    color: '#1b2233',
  },
  button: {
    marginTop: 20,
    backgroundColor: INK,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 22,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});
