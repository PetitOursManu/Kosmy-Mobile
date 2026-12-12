import { Modal, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useCatalog } from "../catalog/CatalogProvider";
import { useT } from "../i18n";
import { useStore } from "../store/StoreProvider";
import { colors, ease, gutter } from "../theme";
import { Body, emphasize, Mono, Serif } from "./Typo";

/** Explique l'autorisation « Installer des applis inconnues » avant d'envoyer dans les réglages. */
export function PermissionSheet() {
  const { permissionFor, openPermissionSettings, closePermission, statuses } = useStore();
  const { appById } = useCatalog();
  const insets = useSafeAreaInsets();
  const t = useT();
  const name = permissionFor ? (statuses[permissionFor]?.item.android.name ?? appById[permissionFor]?.name) : "";

  return (
    <Modal visible={!!permissionFor} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={closePermission}>
      <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closePermission} accessibilityLabel={t.common.close} />
      </Animated.View>
      <View style={styles.wrap} pointerEvents="box-none">
        <Animated.View
          entering={FadeInDown.duration(500).easing(ease)}
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}
        >
          <View style={styles.grip} />
          <Mono color={colors.signal}>{t.permission.kicker}</Mono>
          <Serif size={40} style={{ marginTop: 12 }}>
            {emphasize(t.permission.title)}
          </Serif>
          <Body style={{ marginTop: 14 }}>{t.permission.text(name ?? "")}</Body>
          <View style={styles.steps}>
            {t.permission.steps.map((s, i) => (
              <View key={i} style={styles.step}>
                <Mono color={colors.paper} style={styles.num}>
                  {String(i + 1).padStart(2, "0")}
                </Mono>
                <Body color={colors.paper} style={{ flex: 1 }}>
                  {s}
                </Body>
              </View>
            ))}
          </View>
          <Pressable onPress={openPermissionSettings} style={styles.cta} accessibilityRole="button">
            <Body weight="semi" color={colors.bg} size={15}>
              {t.permission.openSettings}
            </Body>
          </Pressable>
          <Pressable onPress={closePermission} style={styles.later} accessibilityRole="button">
            <Body weight="medium" color={colors.mute} size={15}>
              {t.permission.later}
            </Body>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(5,5,4,0.72)" },
  wrap: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.panel,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: gutter + 4,
    paddingTop: 12,
  },
  grip: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.lineStrong, marginBottom: 20 },
  steps: { marginTop: 20, borderBottomWidth: 1, borderBottomColor: colors.line },
  step: { flexDirection: "row", gap: 14, alignItems: "baseline", paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  num: { width: 22 },
  cta: { marginTop: 24, height: 54, borderRadius: 999, backgroundColor: colors.signal, alignItems: "center", justifyContent: "center" },
  later: { height: 48, alignItems: "center", justifyContent: "center", marginTop: 4 },
});
