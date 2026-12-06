import { router, useLocalSearchParams } from "expo-router";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SpaceLogo } from "../../admin/SpaceLogo";
import { ActionButton } from "../../components/ActionButton";
import { versionLine } from "../../components/InstallRow";
import { ReleaseNotes } from "../../components/ReleaseNotes";
import { Body, Em, Mono, Serif } from "../../components/Typo";
import { repoUrl } from "../../store/external";
import { formatSize } from "../../store/github";
import { useStore } from "../../store/StoreProvider";
import { colors, ease, gutter } from "../../theme";

const fade = (d: number) => FadeInDown.duration(700).delay(d).easing(ease);

const date = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
};

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={styles.kv}>
      <Mono size={10}>{k}</Mono>
      <Body size={14} color={colors.paper} style={{ flexShrink: 1, textAlign: "right" }}>
        {v}
      </Body>
    </View>
  );
}

/** Fiche d'une appli ajoutée depuis GitHub : installation, versions, et retrait de la liste. */
export default function ExterneDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const store = useStore();
  const ext = store.externals.find((e) => e.id === id);
  const s = ext ? store.statuses[ext.id] : undefined;

  if (!ext || !s) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Serif size={40}>Appli introuvable</Serif>
        <Pressable onPress={() => router.back()} style={{ marginTop: 20 }}>
          <Mono color={colors.paper}>← Retour</Mono>
        </Pressable>
      </View>
    );
  }

  const url = repoUrl(ext);

  const confirmRemove = () =>
    Alert.alert(
      `Retirer ${ext.name} ?`,
      s.installed
        ? "Kosmy ne suivra plus ses mises à jour. L'appli reste installée sur le téléphone : vous pouvez aussi la désinstaller."
        : "Kosmy ne suivra plus ce dépôt.",
      [
        { text: "Annuler", style: "cancel" },
        ...(s.installed
          ? [
              {
                text: "Désinstaller aussi",
                style: "destructive" as const,
                onPress: async () => {
                  store.uninstall(ext.id);
                  await store.removeExternal(ext.id);
                  router.back();
                },
              },
            ]
          : []),
        {
          text: "Retirer",
          style: "destructive",
          onPress: async () => {
            await store.removeExternal(ext.id);
            router.back();
          },
        },
      ],
    );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40, paddingHorizontal: gutter }}
    >
      <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" style={styles.back}>
        <Mono color={colors.paper}>← Retour</Mono>
      </Pressable>

      <Animated.View entering={fade(0)}>
        <Mono style={{ marginBottom: 14 }}>Ajoutée depuis GitHub</Mono>
        <View style={styles.head}>
          <SpaceLogo space={{ appId: null, name: ext.name }} size={72} />
          <Serif size={48} style={{ flex: 1 }} numberOfLines={2} adjustsFontSizeToFit accessibilityRole="header">
            {ext.name}
          </Serif>
        </View>
        {ext.description ? (
          <Serif size={26} color={colors.text2} style={{ marginTop: 18, lineHeight: 29 }}>
            <Em>{ext.description}</Em>
          </Serif>
        ) : null}
      </Animated.View>

      <Animated.View entering={fade(120)} style={styles.panel}>
        <Mono color={colors.signal} style={{ marginBottom: 14 }}>
          Android
        </Mono>
        <Serif size={32}>
          {ext.name}
          {s.state === "update" ? <Em color={colors.signal}> · nouvelle version</Em> : null}
        </Serif>
        <Mono size={10} style={{ marginTop: 8 }} color={s.state === "update" && !s.task ? colors.signal : colors.mute}>
          {versionLine(s)}
        </Mono>
        <View style={{ marginTop: 20 }}>
          <ActionButton status={s} wide />
        </View>
        {s.task?.phase === "downloading" && (
          <Body size={13} color={colors.mute} style={{ marginTop: 10, textAlign: "center" }}>
            Touchez le bouton pour annuler le téléchargement.
          </Body>
        )}
        {s.task?.phase === "waiting_user" && (
          <Pressable onPress={() => store.cancel(ext.id)} style={{ marginTop: 12, alignSelf: "center" }}>
            <Body size={14} weight="medium" color={colors.mute}>
              Annuler l'installation
            </Body>
          </Pressable>
        )}
        {s.task?.phase === "error" && (
          <View style={styles.error}>
            <Body size={14} color={colors.paper}>
              {s.task.message}
            </Body>
            {s.task.status === "conflict" && (
              <Pressable onPress={() => store.uninstall(ext.id)} style={{ marginTop: 10 }}>
                <Body size={14} weight="semi" color={colors.signal}>
                  Désinstaller la version actuelle →
                </Body>
              </Pressable>
            )}
          </View>
        )}
        {!ext.package && !s.task && (
          <Body size={13} color={colors.mute} style={{ marginTop: 14 }}>
            Si l'appli est déjà sur le téléphone, installez-la une fois depuis Kosmy : il suivra ensuite ses mises à jour.
          </Body>
        )}

        <View style={{ marginTop: 22 }}>
          {ext.package ? <Row k="Package" v={ext.package} /> : null}
          {s.installed && <Row k="Installée" v={s.installed.versionName ? `v${s.installed.versionName.replace(/^v/i, "")}` : "Oui"} />}
          {s.release && <Row k="Dernière version" v={s.release.tag} />}
          {s.release?.publishedAt ? <Row k="Publiée le" v={date(s.release.publishedAt)} /> : null}
          {s.asset && <Row k="Fichier" v={`${s.asset.name} · ${formatSize(s.asset.size)}`} />}
          {s.release && !s.asset && <Row k="Fichier" v="Aucun APK compatible avec cet appareil" />}
        </View>

        {s.release?.notes ? (
          <View style={{ marginTop: 22 }}>
            <Mono style={{ marginBottom: 14 }}>Nouveautés</Mono>
            <ReleaseNotes notes={s.release.notes} />
          </View>
        ) : null}
        <Pressable onPress={() => Linking.openURL(`${url}/releases`)} style={{ marginTop: 18 }}>
          <Body size={14} weight="medium" color={colors.paper}>
            Toutes les releases ↗
          </Body>
        </Pressable>
      </Animated.View>

      <Animated.View entering={fade(200)}>
        <Pressable onPress={() => Linking.openURL(url)} style={styles.repo} accessibilityRole="link">
          <View style={{ flex: 1 }}>
            <Mono style={{ marginBottom: 6 }}>Code source</Mono>
            <Body size={16} color={colors.paper} weight="medium" numberOfLines={1}>
              {url.replace(/^https:\/\//, "")}
            </Body>
          </View>
          <Body size={26} color={colors.paper}>
            ↗
          </Body>
        </Pressable>
        <Pressable onPress={confirmRemove} style={styles.link} accessibilityRole="button">
          <Body weight="medium" size={15} color={colors.danger}>
            Retirer de mes applis
          </Body>
          <Mono size={10}>Kosmy ne suivra plus ce dépôt</Mono>
        </Pressable>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" },
  back: { alignSelf: "flex-start", paddingVertical: 8, marginBottom: 18 },
  head: { flexDirection: "row", alignItems: "center", gap: 18 },
  panel: { marginTop: 30, padding: 22, borderRadius: 24, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line },
  kv: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  error: { marginTop: 16, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: colors.signal },
  repo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginTop: 26,
    paddingVertical: 18,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  link: { paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 4 },
});
