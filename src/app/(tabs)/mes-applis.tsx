import { router } from "expo-router";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useCatalog } from "../../catalog/CatalogProvider";
import { InstallRow } from "../../components/InstallRow";
import { Body, emphasize, Mono, Serif } from "../../components/Typo";
import { useT } from "../../i18n";
import { StatusScrim } from "../../components/Decor";
import { useStore } from "../../store/StoreProvider";
import { colors, ease, gutter } from "../../theme";

const fade = (d: number) => FadeInDown.duration(800).delay(d).easing(ease);

export default function MesApplis() {
  const insets = useSafeAreaInsets();
  const { catalog, refresh: refreshCatalog } = useCatalog();
  const store = useStore();
  const t = useT();

  const all = [
    ...catalog.apps.filter((a) => a.android).map((a) => store.statuses[a.id]),
    ...store.externals.map((e) => store.statuses[e.id]),
  ].filter(Boolean);
  const updates = all.filter((s) => s.state === "update");
  const installed = all.filter((s) => s.installed && s.state !== "update");
  const available = all.filter((s) => !s.installed);
  const self = store.statuses.kosmy;

  const section = (title: string, list: typeof all, delay: number) =>
    list.length > 0 && (
      <Animated.View entering={fade(delay)} style={{ marginTop: 34 }}>
        <Mono style={{ marginBottom: 6 }}>
          {title} ({list.length})
        </Mono>
        <View style={{ borderBottomWidth: 1, borderBottomColor: colors.line }}>
          {list.map((s, i) => (
            <InstallRow key={s.item.id} status={s} index={i} />
          ))}
        </View>
      </Animated.View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: 40, paddingHorizontal: gutter }}
      refreshControl={
        <RefreshControl
          refreshing={store.loadingReleases}
          onRefresh={() => {
            refreshCatalog();
            store.refresh(true);
          }}
          colors={[colors.bg]}
          progressBackgroundColor={colors.signal}
        />
      }
    >
      <Animated.View entering={fade(0)}>
        <Mono style={{ marginBottom: 14 }}>{t.myApps.kicker}</Mono>
        <Serif size={58} accessibilityRole="header">
          {emphasize(t.myApps.title, colors.signal)}
        </Serif>
        <Body style={{ marginTop: 16 }}>{t.myApps.text}</Body>
      </Animated.View>

      {updates.length > 1 && (
        <Animated.View entering={fade(100)}>
          <Pressable
            style={styles.all}
            accessibilityRole="button"
            onPress={() => updates.forEach((s) => !s.task && store.install(s.item.id))}
          >
            <Body weight="semi" size={15} color={colors.bg}>
              {t.myApps.updateAll(updates.length)}
            </Body>
          </Pressable>
        </Animated.View>
      )}

      {section(t.myApps.updates, updates, 150)}
      {section(t.myApps.installed, installed, 220)}
      {section(t.myApps.available, available, 290)}

      <Animated.View entering={fade(330)} style={{ marginTop: 34 }}>
        <Pressable
          onPress={() => router.push("/externe/ajout")}
          style={({ pressed }) => [styles.add, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
        >
          <View style={styles.plus}>
            <Body size={24} color={colors.signal} style={{ lineHeight: 28 }}>
              +
            </Body>
          </View>
          <View style={{ flex: 1 }}>
            <Body weight="semi" size={16} color={colors.paper}>
              {t.myApps.addExternal}
            </Body>
            <Body size={13} color={colors.mute}>
              {t.myApps.addExternalText}
            </Body>
          </View>
          <Mono color={colors.signal}>→</Mono>
        </Pressable>
      </Animated.View>

      {self && (
        <Animated.View entering={fade(360)} style={{ marginTop: 34 }}>
          <Mono style={{ marginBottom: 6 }}>Kosmy</Mono>
          <View style={{ borderBottomWidth: 1, borderBottomColor: colors.line }}>
            <InstallRow status={self} />
          </View>
          {!self.release && (
            <Body size={13} color={colors.mute} style={{ marginTop: 10 }}>
              {self.releaseError?.code === "none" ? t.myApps.noKosmyRelease : t.myApps.kosmyUnknown}
            </Body>
          )}
        </Animated.View>
      )}

      <Mono size={10} style={{ marginTop: 34, lineHeight: 16 }}>
        {t.myApps.pull}
      </Mono>
    </ScrollView>
    <StatusScrim />
    </View>
  );
}

const styles = StyleSheet.create({
  add: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.panel,
  },
  plus: {
    width: 48,
    height: 48,
    borderRadius: 13,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.signal,
    alignItems: "center",
    justifyContent: "center",
  },
  all: {
    marginTop: 24,
    height: 52,
    borderRadius: 999,
    backgroundColor: colors.signal,
    alignItems: "center",
    justifyContent: "center",
  },
});
