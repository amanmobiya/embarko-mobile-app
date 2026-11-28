import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSession } from '@/core/auth/session';
import { signInConnected, startSignIn } from '@/core/auth/signIn';
import { Button } from '@/core/ui/Button';

export default function SignInScreen() {
  const authError = useSession((s) => s.authError);
  const [busy, setBusy] = useState(false);

  async function onSignIn() {
    setBusy(true);
    try {
      await startSignIn();
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-1 justify-center gap-3 px-6">
        <Text className="text-4xl font-bold text-foreground">Embarko</Text>
        <Text className="text-lg text-muted-foreground">
          Where everything your team builds with AI lives and evolves.
        </Text>

        <Button className="mt-8" onPress={onSignIn} busy={busy} disabled={!signInConnected}>
          Sign in
        </Button>

        {!signInConnected ? (
          <Text className="text-sm text-muted-foreground">Sign-in isn’t connected yet.</Text>
        ) : null}
        {authError ? (
          <Text accessibilityRole="alert" className="text-sm text-destructive">
            {authError}
          </Text>
        ) : null}

        {__DEV__ ? <DeveloperSignIn /> : null}
      </View>
    </SafeAreaView>
  );
}

/**
 * Development builds only (__DEV__ is false in preview and release builds, so
 * this is not in them). It lets a developer test the session before the
 * sign-in page exists, by pasting a session token from a signed-in browser.
 */
function DeveloperSignIn() {
  const signInWithToken = useSession((s) => s.signInWithToken);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);

  async function onUse() {
    setBusy(true);
    try {
      await signInWithToken(token.trim());
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="mt-10 gap-2 border border-border bg-card p-4">
      <Text className="text-sm font-semibold text-foreground">Developer build only</Text>
      <Text className="text-sm text-muted-foreground">
        Paste a session token to test without the sign-in page.
      </Text>
      <TextInput
        value={token}
        onChangeText={setToken}
        placeholder="Session token"
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        accessibilityLabel="Session token"
        className="min-h-[44px] border border-input bg-background px-3 text-base text-foreground"
      />
      <Button variant="outline" onPress={onUse} busy={busy} disabled={!token.trim()}>
        Use token
      </Button>
    </View>
  );
}
