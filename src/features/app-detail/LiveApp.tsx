import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { WebView } from 'react-native-webview';

import { staysInApp } from './navigation';

/** Wait for the screen to finish sliding in before the app starts loading (the web waits the same 250ms). */
const START_DELAY_MS = 250;

/**
 * The app itself, laid over the cover once it has loaded. The only WebView in
 * the app, and the heaviest thing in it, because it runs someone's whole web
 * app. So:
 * - it starts loading only after the screen has opened,
 * - there is only ever one (the screen unmounts it when it is left),
 * - it shows nothing until it has loaded, then fades in over the cover,
 * - a failure calls `onFailed`, and the cover says so instead of a white page.
 *
 * Only for a Public app that is Live, or a preview that is up. A Private app
 * would show its lock page here, because this WebView is not signed in on the
 * app's own address.
 */
export function LiveApp({ url, onFailed }: { url: string; onFailed: () => void }) {
  const [mount, setMount] = useState(false);
  const opacity = useSharedValue(0);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  // Its own address: the live app's, or a preview's.
  const host = /^https?:\/\/([^/?#:]+)/i.exec(url)?.[1] ?? '';

  useEffect(() => {
    const timer = setTimeout(() => setMount(true), START_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!mount) return null;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, fade]} pointerEvents="box-none">
      <WebView
        source={{ uri: url }}
        style={styles.web}
        onLoadEnd={() => {
          // .set(), not .value =, so the React Compiler leaves it alone.
          opacity.set(withTiming(1, { duration: 300 }));
        }}
        onError={onFailed}
        onHttpError={(e) => {
          // The app's own "not found" page is still the app. A server error is not.
          if (e.nativeEvent.statusCode >= 500) onFailed();
        }}
        onShouldStartLoadWithRequest={(request) => {
          if (staysInApp(request, host)) return true;
          // A link to somewhere else opens in the browser, not in the panel.
          if (/^https?:/i.test(request.url)) {
            void WebBrowser.openBrowserAsync(request.url).catch(() => {});
          } else {
            void Linking.openURL(request.url).catch(() => {});
          }
          return false;
        }}
        originWhitelist={['*']}
        setSupportMultipleWindows={false}
        allowsBackForwardNavigationGestures={false}
        mediaPlaybackRequiresUserAction
        allowsInlineMediaPlayback
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // The web's frame is white under the app, whatever the panel's theme.
  web: { flex: 1, backgroundColor: '#ffffff' },
});
