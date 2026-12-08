/**
 * Browser preview of the Arete shell.
 *
 * `npx expo start --web` and `npx expo export` use this file. It shows the
 * same live page as the phone app (see arete-shell.tsx). The phone WebView
 * package does not run in a browser, so this is an ordinary frame instead.
 */
import { createElement, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ARETE_URL, INK, PAPER } from '@/screens/arete-url';

export function AreteShell() {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  return (
    <View style={styles.root}>
      {failed ? (
        <View style={styles.message}>
          <Text style={styles.brand}>Arete</Text>
          <Text style={styles.body}>
            Arete could not load. The first open needs a connection. Check the signal, then try again.
          </Text>
          <Pressable
            style={styles.button}
            onPress={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}>
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        createElement('iframe', {
          key: String(attempt),
          title: 'MOT Arete',
          src: ARETE_URL,
          onError: () => setFailed(true),
          style: {
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            border: 'none',
            backgroundColor: PAPER,
          },
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    height: '100%',
    backgroundColor: PAPER,
  },
  message: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    backgroundColor: PAPER,
  },
  brand: {
    fontSize: 48,
    color: INK,
    fontWeight: '700',
  },
  body: {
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
