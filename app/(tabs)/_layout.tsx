import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Palette } from '@/src/theme/theme';

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 10);

  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: Palette.bg,
        },
        headerShadowVisible: false,
        headerTintColor: Palette.text,
        headerTitleStyle: {
          fontWeight: '700',
          fontSize: 18,
        },
        tabBarActiveTintColor: Palette.accent,
        tabBarInactiveTintColor: Palette.textMuted,
        tabBarStyle: {
          backgroundColor: Palette.surface,
          borderTopColor: Palette.border,
          borderTopWidth: 1,
          height: 58 + bottomPadding,
          paddingBottom: bottomPadding,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Simulador',
          headerTitle: 'RotaLucro',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'gauge.with.dots.needle.67percent',
                android: 'speed',
                web: 'speed',
              }}
              tintColor={color}
              size={22}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="capture"
        options={{
          title: 'Captura',
          headerTitle: 'Captura Automática (Uber)',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'bolt.fill',
                android: 'bolt',
                web: 'bolt',
              }}
              tintColor={color}
              size={22}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'Histórico',
          headerTitle: 'Histórico de Simulações',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'clock.arrow.circlepath',
                android: 'history',
                web: 'history',
              }}
              tintColor={color}
              size={22}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="vehicle"
        options={{
          title: 'Meu Carro',
          headerTitle: 'Meu Carro & Metas',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'car.fill',
                android: 'directions_car',
                web: 'directions_car',
              }}
              tintColor={color}
              size={22}
            />
          ),
        }}
      />
    </Tabs>
  );
}
