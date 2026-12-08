import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import '@/global.css';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        id="arete"
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#f4f1ea' },
        }}
      />
    </>
  );
}
