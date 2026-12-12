import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, View } from "react-native";
import Animated, { FadeInDown, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { hostOf, isCleartext, useAdmin, type AdminSpace } from "../../admin/AdminProvider";
import { BoardLogo } from "../../admin/BoardLogo";
import { SpaceLogo } from "../../admin/SpaceLogo";
import { useCatalog } from "../../catalog/CatalogProvider";
import { AppLogo } from "../../components/AppLogo";
import { rowEntering } from "../../components/AppRow";
import { StatusScrim } from "../../components/Decor";
import { useBoardNotifications } from "../../notifications/NotificationsProvider";
import { Body, emphasize, Mono, Serif } from "../../components/Typo";
import { ago, useT } from "../../i18n";
import { colors, ease, gutter } from "../../theme";

const fade = (d: number) => FadeInDown.duration(800).delay(d).easing(ease);

export default function Admin() {
  const insets = useSafeAreaInsets();
  const { catalog } = useCatalog();
  const admin = useAdmin();
  const t = useT();
  const withAdmin = catalog.apps.filter((a) => a.admin);
  const spaces = [...admin.spaces].sort((a, b) => (b.openedAt ?? b.addedAt) - (a.openedAt ?? a.addedAt));

  const open = async (s: AdminSpace) => {
    Haptics.selectionAsync().catch(() => {});
    if (await admin.unlock()) router.push({ pathname: "/espace/[id]", params: { id: s.id } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: 40, paddingHorizontal: gutter }}
        refreshControl={
          admin.board ? (
            <RefreshControl
              refreshing={admin.syncing}
              onRefresh={admin.sync}
              colors={[colors.bg]}
              progressBackgroundColor={colors.signal}
              progressViewOffset={insets.top}
            />
          ) : undefined
        }
      >
        <Animated.View entering={fade(0)}>
          <Mono style={{ marginBottom: 14 }}>{t.admin.kicker}</Mono>
          <Serif size={58} accessibilityRole="header">
            {emphasize(t.admin.title, colors.signal)}
          </Serif>
          <Body style={{ marginTop: 16 }}>{t.admin.text}</Body>
        </Animated.View>

        <Animated.View entering={fade(100)}>
          <Pressable
            style={({ pressed }) => [styles.cta, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            onPress={() => router.push("/espace/edition")}
          >
            <Body weight="semi" size={15} color={colors.bg}>
              {t.admin.add}
            </Body>
          </Pressable>
        </Animated.View>

        {spaces.length > 0 ? (
          // Des clés différentes : sinon la liste réutilise la vue de la carte vide et en garde le cadre (bordure, fond).
          <Animated.View key="list" entering={fade(160)} style={{ marginTop: 34 }}>
            <Mono style={{ marginBottom: 6 }}>{t.admin.instances(spaces.length)}</Mono>
            <View style={{ borderBottomWidth: 1, borderBottomColor: colors.line }}>
              {spaces.map((s, i) => (
                <Animated.View key={s.id} entering={rowEntering(200 + i * 60)} layout={LinearTransition.duration(300)}>
                  <SpaceRow space={s} onOpen={() => open(s)} />
                </Animated.View>
              ))}
            </View>
          </Animated.View>
        ) : (
          admin.ready && (
            <Animated.View key="empty" entering={fade(160)} style={styles.empty}>
              <Mono color={colors.paper}>{t.admin.emptyTitle}</Mono>
              <Body size={14} style={{ marginTop: 8 }}>
                {t.admin.emptyText}
              </Body>
              <View style={styles.quick}>
                {withAdmin.map((a) => (
                  <Pressable
                    key={a.id}
                    accessibilityRole="button"
                    accessibilityLabel={t.admin.addFor(a.name)}
                    onPress={() => router.push({ pathname: "/espace/edition", params: { app: a.id } })}
                    style={({ pressed }) => [styles.quickItem, pressed && { opacity: 0.6 }]}
                  >
                    <AppLogo app={a} size={44} />
                    <Mono size={9} color={colors.text2} numberOfLines={1}>
                      {a.name}
                    </Mono>
                  </Pressable>
                ))}
              </View>
            </Animated.View>
          )
        )}

        <Animated.View entering={fade(220)}>
          <BoardSection />
        </Animated.View>

        <Animated.View entering={fade(260)} style={styles.lock}>
          <View style={{ flex: 1 }}>
            <Mono color={colors.paper}>{t.admin.lock}</Mono>
            <Body size={14} style={{ marginTop: 6 }}>
              {admin.lockAvailable ? t.admin.lockText : t.admin.lockUnavailable}
            </Body>
          </View>
          <Switch
            value={admin.lockEnabled && admin.lockAvailable}
            disabled={!admin.lockAvailable}
            onValueChange={(v) => {
              admin.setLockEnabled(v);
            }}
            trackColor={{ false: colors.lineStrong, true: colors.signal }}
            thumbColor={admin.lockAvailable ? colors.paper : colors.mute}
            accessibilityLabel={t.admin.lockLabel}
          />
        </Animated.View>

        <Mono size={10} style={{ marginTop: 26, lineHeight: 16 }}>
          {t.admin.footnote}
        </Mono>
      </ScrollView>
      <StatusScrim />
    </View>
  );
}

/** Kosmy Board : se connecter une fois, puis les espaces sont les mêmes ici et sur le Board. */
function BoardSection() {
  const admin = useAdmin();
  const notif = useBoardNotifications();
  const t = useT();
  const b = admin.board;

  const confirmUnlink = () =>
    Alert.alert(
      t.board.unlinkTitle,
      t.board.unlinkText,
      [
        { text: t.common.cancel, style: "cancel" },
        {
          text: t.common.signOut,
          style: "destructive",
          onPress: () => {
            admin.unlinkBoard();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          },
        },
      ],
    );

  if (!b) {
    return (
      <View style={styles.board}>
        <View style={styles.boardHead}>
          <BoardLogo size={40} />
          <Mono color={colors.paper}>Kosmy Board</Mono>
        </View>
        <Body size={14} style={{ marginTop: 12 }}>
          {t.board.intro}
        </Body>
        {admin.syncError && (
          <Body size={13} color={colors.danger} style={{ marginTop: 8 }}>
            {admin.syncError}
          </Body>
        )}
        <Pressable
          onPress={() => router.push("/board")}
          style={({ pressed }) => [styles.outline, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel={t.board.signInLabel}
        >
          <Body weight="semi" size={14} color={colors.paper}>
            {t.board.signIn}
          </Body>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.board}>
      <View style={styles.boardHead}>
        <BoardLogo size={40} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={[styles.dot, { backgroundColor: admin.syncError ? colors.danger : colors.signal }]} />
          <Mono color={colors.paper}>{t.board.synced}</Mono>
        </View>
      </View>
      <Body size={14} color={colors.paper} style={{ marginTop: 12 }} numberOfLines={1}>
        {b.user.name} · {b.user.email}
      </Body>
      <Mono size={10} numberOfLines={1} style={{ marginTop: 4 }}>
        {hostOf(b.url)}
      </Mono>
      <Mono size={10} numberOfLines={1} style={{ marginTop: 4 }}>
        {admin.syncing ? t.board.syncing : t.board.updated(ago(b.syncedAt, t))}
      </Mono>
      {admin.syncError && (
        <Body size={13} color={colors.danger} style={{ marginTop: 8 }}>
          {admin.syncError}
        </Body>
      )}
      <Pressable
        onPress={() => router.push("/notifications")}
        style={({ pressed }) => [styles.notifRow, pressed && { opacity: 0.7 }]}
        accessibilityRole="button"
        accessibilityLabel={notif.unread ? t.board.notificationsLabel(notif.unread) : t.board.notifications}
      >
        <Body weight="semi" size={14} color={colors.paper} style={{ flex: 1 }}>
          {t.board.notifications}
        </Body>
        {notif.unread ? (
          <View style={styles.badge}>
            <Mono size={10} color={colors.bg} weight="medium">
              {notif.unread > 99 ? "99+" : notif.unread}
            </Mono>
          </View>
        ) : null}
        <Mono color={colors.signal} size={16}>
          →
        </Mono>
      </Pressable>
      {notif.permission !== "granted" && (
        <Pressable onPress={notif.enable} hitSlop={8} style={{ marginTop: 10 }} accessibilityRole="button">
          <Mono color={colors.danger}>
            {notif.permission === "denied" ? t.board.notifBlocked : t.board.notifAllow}
          </Mono>
        </Pressable>
      )}
      <View style={styles.boardActions}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            admin.sync();
          }}
          disabled={admin.syncing}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Mono color={colors.signal}>{t.board.sync}</Mono>
        </Pressable>
        <Pressable onPress={confirmUnlink} hitSlop={8} accessibilityRole="button">
          <Mono>{t.common.signOut}</Mono>
        </Pressable>
      </View>
    </View>
  );
}

function SpaceRow({ space, onOpen }: { space: AdminSpace; onOpen: () => void }) {
  const clear = isCleartext(space.base);
  const t = useT();
  return (
    <View style={styles.row}>
      <Pressable
        onPress={onOpen}
        style={({ pressed }) => [styles.rowMain, pressed && { opacity: 0.6 }]}
        accessibilityRole="button"
        accessibilityLabel={t.admin.openLabel(space.name, hostOf(space.base))}
      >
        <SpaceLogo space={space} size={48} />
        <View style={{ flex: 1 }}>
          <Serif size={26} numberOfLines={1}>
            {space.name}
          </Serif>
          <Mono size={10} numberOfLines={1} style={{ marginTop: 4 }}>
            {hostOf(space.base)}
            {clear ? <Mono size={10} color={colors.danger}>{`  ·  ${t.common.notEncrypted}`}</Mono> : null}
          </Mono>
        </View>
        <Mono color={colors.signal} size={16}>
          →
        </Mono>
      </Pressable>
      <Pressable
        onPress={() => router.push({ pathname: "/espace/edition", params: { id: space.id } })}
        hitSlop={8}
        style={styles.edit}
        accessibilityRole="button"
        accessibilityLabel={t.admin.editLabel(space.name)}
      >
        <Mono size={10}>{t.admin.edit}</Mono>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  cta: {
    marginTop: 24,
    height: 52,
    borderRadius: 999,
    backgroundColor: colors.signal,
    alignItems: "center",
    justifyContent: "center",
  },
  row: { flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderTopColor: colors.line },
  rowMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 16 },
  edit: { paddingLeft: 16, paddingVertical: 16 },
  empty: { marginTop: 34, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 20, backgroundColor: colors.panel },
  quick: { flexDirection: "row", flexWrap: "wrap", gap: 14, marginTop: 18 },
  quickItem: { width: 58, alignItems: "center", gap: 6 },
  board: { marginTop: 34, borderWidth: 1, borderColor: colors.line, borderRadius: 20, padding: 20, backgroundColor: colors.panel },
  boardHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  boardActions: { flexDirection: "row", gap: 24, marginTop: 16 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  notifRow: {
    marginTop: 16,
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  badge: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: colors.signal, alignItems: "center", justifyContent: "center" },
  outline: {
    marginTop: 16,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  lock: {
    marginTop: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingVertical: 18,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
});
