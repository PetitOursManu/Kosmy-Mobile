import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";

import { SpaceLogo } from "../admin/SpaceLogo";
import { useCatalog } from "../catalog/CatalogProvider";
import { formatSize, useT, type Strings } from "../i18n";
import { releaseMessage } from "../store/github";
import { failureMessage, type AppStatus } from "../store/StoreProvider";
import { colors } from "../theme";
import { ActionButton } from "./ActionButton";
import { AppLogo } from "./AppLogo";
import { rowEntering } from "./AppRow";
import { Body, Mono, Serif } from "./Typo";

const MARK = require("../../assets/brand/kosmy-mark.png");

/** Ce qu'on sait de la version : installée, disponible, en téléchargement… */
export function versionLine(s: AppStatus, t: Strings): string {
  const task = s.task;
  if (task?.phase === "downloading") return `${formatSize(task.written, t)} / ${formatSize(task.total, t)}`;
  if (task?.phase === "waiting_user") return t.install.confirmInAndroid;
  if (task?.phase === "error") return t.install.failed;
  const latest = s.release?.tag;
  const current = s.installed?.versionName;
  if (s.state === "update" && current && latest) return `v${current.replace(/^v/i, "")} → ${latest}`;
  if (s.installed) return `${current ? `v${current.replace(/^v/i, "")}` : t.install.unknownVersion} · ${t.install.installedSuffix}`;
  if (s.releaseError && !s.release) return releaseMessage(s.releaseError, t);
  if (latest) return `${latest}${s.asset ? ` · ${formatSize(s.asset.size, t)}` : ""}`;
  return t.install.searching;
}

/** Ligne d'une appli installable : logo, nom de la version Android, état et bouton d'action. */
export function InstallRow({ status, index = 0 }: { status: AppStatus; index?: number }) {
  const { appById } = useCatalog();
  const t = useT();
  const app = appById[status.item.id];
  const self = status.item.self;
  const external = status.item.external;

  return (
    <Animated.View entering={rowEntering(index * 70)} style={styles.row}>
      <Pressable
        style={styles.main}
        disabled={self || (!app && !external)}
        onPress={() => {
          if (app) router.push({ pathname: "/app/[id]", params: { id: app.id } });
          else if (external) router.push({ pathname: "/externe/[id]", params: { id: external.id } });
        }}
        accessibilityRole={self ? undefined : "button"}
      >
        {app ? (
          <AppLogo app={app} size={48} />
        ) : external ? (
          <SpaceLogo space={{ appId: null, name: external.name }} size={48} />
        ) : (
          <View style={styles.self}>
            <Image source={MARK} style={{ width: 40, height: 40 }} contentFit="contain" />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Serif size={28} numberOfLines={1}>
            {status.item.android.name}
          </Serif>
          <Mono size={10} style={{ marginTop: 4 }} color={status.state === "update" && !status.task ? colors.signal : colors.mute} numberOfLines={1}>
            {versionLine(status, t)}
          </Mono>
        </View>
      </Pressable>
      {self && status.state !== "update" && !status.task ? (
        <Mono size={10} color={colors.mute}>
          {status.release ? t.install.upToDate : ""}
        </Mono>
      ) : (
        <ActionButton status={status} />
      )}
      {status.task?.phase === "error" && (
        <Body size={13} color={colors.text2} style={styles.error}>
          {failureMessage(status.task.failure, t)}
        </Body>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 14,
    paddingVertical: 18,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  main: { flex: 1, flexDirection: "row", alignItems: "center", gap: 14 },
  self: {
    width: 48,
    height: 48,
    borderRadius: 13,
    backgroundColor: "#000",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(241,237,228,0.14)",
  },
  error: { width: "100%", paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: colors.signal },
});
