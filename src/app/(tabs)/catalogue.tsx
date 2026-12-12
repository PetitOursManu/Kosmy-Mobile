import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useCatalog } from "../../catalog/CatalogProvider";
import { AppRow } from "../../components/AppRow";
import { Body, emphasize, Mono, Serif } from "../../components/Typo";
import { countWord, useI18n } from "../../i18n";
import { StatusScrim } from "../../components/Decor";
import { useStore } from "../../store/StoreProvider";
import { colors, ease, gutter } from "../../theme";

const fade = (d: number) => FadeInDown.duration(800).delay(d).easing(ease);

function Chip({ label, count, active, onPress }: { label: string; count: number; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[styles.chip, active && styles.chipOn]}
    >
      <Mono size={11} color={active ? colors.bg : colors.text2} weight={active ? "medium" : undefined}>
        {label} <Mono size={11} color={active ? colors.bg : colors.mute}>{count}</Mono>
      </Mono>
    </Pressable>
  );
}

export default function CatalogueScreen() {
  const insets = useSafeAreaInsets();
  const { catalog, refresh, refreshing } = useCatalog();
  const store = useStore();
  const { lang, t } = useI18n();
  const [filter, setFilter] = useState<string | null>(null);
  const apps = filter ? catalog.apps.filter((a) => a.theme === filter) : catalog.apps;

  const pick = (id: string | null) => {
    if (id === filter) return;
    Haptics.selectionAsync().catch(() => {});
    setFilter(id);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: 40 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            refresh();
            store.refresh(true);
          }}
          colors={[colors.bg]}
          progressBackgroundColor={colors.signal}
        />
      }
    >
      <View style={{ paddingHorizontal: gutter }}>
        <Animated.View entering={fade(0)}>
          <Mono style={{ marginBottom: 14 }}>{t.catalogue.kicker}</Mono>
          <Serif size={58} accessibilityRole="header">
            {emphasize(t.catalogue.title, colors.mute)}
          </Serif>
        </Animated.View>
        <Animated.View entering={fade(100)}>
          <Body style={{ marginTop: 16 }}>{t.catalogue.text(countWord(catalog.apps.length, t))}</Body>
        </Animated.View>
      </View>

      <Animated.View entering={fade(200)}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label={t.catalogue.all} count={catalog.apps.length} active={!filter} onPress={() => pick(null)} />
          {catalog.themes.map((th) => (
            <Chip
              key={th.id}
              label={th.name[lang]}
              count={catalog.apps.filter((a) => a.theme === th.id).length}
              active={filter === th.id}
              onPress={() => pick(th.id)}
            />
          ))}
        </ScrollView>
      </Animated.View>

      <View style={{ borderBottomWidth: 1, borderBottomColor: colors.line }}>
        {apps.map((a, i) => (
          <AppRow key={a.id} app={a} index={i} />
        ))}
      </View>
    </ScrollView>
    <StatusScrim />
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { gap: 8, paddingHorizontal: gutter, paddingTop: 26, paddingBottom: 22 },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  chipOn: { backgroundColor: colors.signal, borderColor: colors.signal },
});
