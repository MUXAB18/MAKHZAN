import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Alert, AppText, haptic, usePressScale } from '../../components/ui';
import { useSessionStore } from '../../stores/session-store';
import { theme } from '../../theme';

WebBrowser.maybeCompleteAuthSession();

const WEB = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const IOS = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const ANDROID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
/** Google sign-in needs at least one OAuth client ID (see docs/DEVELOPMENT-GUIDE.md). */
export const googleConfigured = Boolean(WEB || IOS || ANDROID);

/** The four-colour Google "G". */
function GoogleG({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
      <Path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
      <Path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
      <Path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571.001-.001.002-.001.003-.002l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
    </Svg>
  );
}

function Face({ label, busy, onPress }: { label: string; busy?: boolean; onPress: () => void }) {
  const press = usePressScale(0.97);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: Boolean(busy), disabled: Boolean(busy) }}
      disabled={busy}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
    >
      <Animated.View style={[styles.button, { transform: [{ scale: press.scale }] }]}>
        {busy ? <ActivityIndicator color={theme.colors.primary} /> : <GoogleG />}
        <AppText variant="label" style={{ fontSize: 16, color: theme.colors.text }}>{label}</AppText>
      </Animated.View>
    </Pressable>
  );
}

/** Only mounted when an OAuth client ID exists: the Google hook throws without one. */
function LiveGoogleButton({ label }: { label: string }) {
  const signInWithGoogle = useSessionStore((s) => s.signInWithGoogle);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [request, response, prompt] = Google.useIdTokenAuthRequest({
    webClientId: WEB,
    iosClientId: IOS,
    androidClientId: ANDROID,
    selectAccount: true,
  });

  useEffect(() => {
    if (!response) return;
    if (response.type === 'success') {
      const idToken = response.params?.id_token ?? response.authentication?.idToken;
      if (!idToken) {
        setBusy(false);
        setError('Google did not return an identity token. Please try again.');
        return;
      }
      // On success the session store flips to "signed-in" and the (auth) layout redirects into the app.
      signInWithGoogle(idToken).catch((e: unknown) => {
        haptic.error();
        setError(e instanceof Error ? e.message : 'Google sign-in failed. Please try again.');
        setBusy(false);
      });
    } else {
      setBusy(false);
      if (response.type === 'error') setError('Google sign-in failed. Please try again.');
    }
  }, [response, signInWithGoogle]);

  return (
    <View style={{ gap: 12 }}>
      <Face
        label={label}
        busy={busy}
        onPress={() => {
          setError(null);
          setBusy(true);
          prompt().catch(() => setBusy(false));
        }}
      />
      {!request ? null : <Alert tone="error" message={error ?? undefined} />}
    </View>
  );
}

/** "Continue with Google" with an "or" divider above it. */
export function GoogleSignIn({ label = 'Continue with Google' }: { label?: string }) {
  const [note, setNote] = useState(false);
  return (
    <View style={{ gap: 14 }}>
      <View style={styles.divider}>
        <View style={styles.rule} />
        <AppText variant="caption" muted>or</AppText>
        <View style={styles.rule} />
      </View>
      {googleConfigured ? (
        <LiveGoogleButton label={label} />
      ) : (
        <>
          <Face label={label} onPress={() => setNote(true)} />
          {note ? <Alert tone="info" message="Google sign-in is not switched on yet. Add your Google client ID to enable it (see docs/DEVELOPMENT-GUIDE.md)." /> : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rule: { flex: 1, height: 1, backgroundColor: theme.colors.border },
});
