import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Installer from "../../../modules/kosmy-installer";
import { SpaceLogo } from "../../admin/SpaceLogo";
import { useCatalog } from "../../catalog/CatalogProvider";
import { Field } from "../../components/Field";
import { Body, emphasize, Mono, Serif } from "../../components/Typo";
import { formatSize, useT } from "../../i18n";
import { checkRepo, externalId, parseRepo, patternFor, prettyName, repoCheckMessage, type RepoCheck } from "../../store/external";
import { useStore } from "../../store/StoreProvider";
import { colors, ease, gutter } from "../../theme";

const fade = (d: number) => FadeInDown.duration(600).delay(d).easing(ease);

/** Ajouter une appli Android publiée dans les releases d'un dépôt GitHub, hors du catalogue. */
export default function AjoutExterne() {
  const insets = useSafeAreaInsets();
  const { catalog } = useCatalog();
  const store = useStore();
  const t = useT();
  const abis = useMemo(() => Installer.getSupportedAbis(), []);

  const [address, setAddress] = useState("");
  const [found, setFound] = useState<RepoCheck | null>(null);
  const [name, setName] = useState("");
  const [choice, setChoice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<false | "check" | "save">(false);

  /** Dépôts déjà connus de Kosmy : ceux des applis du catalogue, et Kosmy elle-même. */
  const known = useMemo(() => {
    const owner = catalog.github.replace(/\/+$/, "").split("/").pop() || "PetitOursManu";
    const full = (repo: string) => (repo.includes("/") ? repo : `${owner}/${repo}`).toLowerCase();
    const map = new Map<string, { name: string; id?: string }>();
    for (const a of catalog.apps) if (a.android) map.set(full(a.android.repo), { name: a.android.name, id: a.id });
    map.set(full(catalog.kosmy.repo), { name: "Kosmy" });
    return map;
  }, [catalog]);

  const check = async () => {
    setError(null);
    setFound(null);
    const parsed = parseRepo(address);
    if ("error" in parsed) return setError(t.external.repo[parsed.error]);
    const dup = known.get(`${parsed.owner}/${parsed.repo}`.toLowerCase());
    if (dup) {
      return setError(dup.id ? t.external.inCatalog(dup.name) : t.external.isKosmyRepo);
    }
    if (store.externals.some((e) => e.id === externalId(parsed.owner, parsed.repo))) {
      return setError(t.external.duplicate);
    }
    setBusy("check");
    try {
      const r = await checkRepo(parsed.owner, parsed.repo, abis);
      setFound(r);
      setName(prettyName(r.name));
      setChoice(r.choices.length ? (r.asset?.name ?? r.choices[0].name) : null);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      setError(repoCheckMessage(e, t));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  const asset = found ? (choice ? found.choices.find((c) => c.name === choice) : found.asset) : null;

  const save = async () => {
    if (!found) return;
    const finalName = name.trim() || prettyName(found.name);
    if (!asset) return setError(t.install.errors.no_apk);
    setBusy("save");
    try {
      const id = await store.addExternal({
        owner: found.owner,
        repo: found.repo,
        name: finalName,
        description: found.description,
        assetPattern: choice ? patternFor(choice) : undefined,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace({ pathname: "/externe/[id]", params: { id } });
    } catch {
      setBusy(false);
      setError(t.external.saveFailed);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40, paddingHorizontal: gutter }}
      >
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" style={styles.back}>
          <Mono color={colors.paper}>{t.common.back}</Mono>
        </Pressable>

        <Animated.View entering={fade(0)}>
          <Mono style={{ marginBottom: 14 }}>{t.external.addKicker}</Mono>
          <Serif size={50} accessibilityRole="header">
            {emphasize(t.external.addTitle, colors.signal)}
          </Serif>
          <Body style={{ marginTop: 16 }}>{t.external.addText}</Body>
        </Animated.View>

        <Animated.View entering={fade(80)}>
          <Field
            label={t.external.repoLabel}
            value={address}
            onChangeText={(v) => {
              setAddress(v);
              setFound(null);
              setError(null);
            }}
            placeholder={t.external.repoPlaceholder}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            inputMode="url"
            returnKeyType="search"
            onSubmitEditing={check}
            autoFocus
          />
        </Animated.View>

        {error && (
          <Body size={14} color={colors.danger} style={{ marginTop: 14 }}>
            {error}
          </Body>
        )}

        {!found && (
          <Pressable
            onPress={check}
            disabled={!!busy}
            style={({ pressed }) => [styles.cta, (pressed || !!busy) && { opacity: 0.8 }]}
            accessibilityRole="button"
          >
            <Body weight="semi" size={15} color={colors.bg}>
              {busy === "check" ? t.external.searching : t.external.check}
            </Body>
          </Pressable>
        )}

        {found && (
          <Animated.View entering={FadeIn.duration(400)}>
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <SpaceLogo space={{ appId: null, name: name || found.name }} size={44} />
                <View style={{ flex: 1 }}>
                  <Body weight="medium" color={colors.paper} numberOfLines={1}>
                    {found.owner}/{found.repo}
                  </Body>
                  <Mono size={10} style={{ marginTop: 2 }}>
                    {t.external.latestRelease(found.release.tag)}
                  </Mono>
                </View>
              </View>
              {found.description ? (
                <Body size={14} style={{ marginTop: 12 }}>
                  {found.description}
                </Body>
              ) : null}
            </View>

            <Field label={t.external.nameLabel} value={name} onChangeText={setName} placeholder={prettyName(found.name)} autoCapitalize="words" />

            {found.choices.length > 0 ? (
              <View style={{ marginTop: 22 }}>
                <Mono>{t.external.fileLabel}</Mono>
                <Body size={13} color={colors.mute} style={{ marginTop: 6 }}>
                  {t.external.fileHint}
                </Body>
                <View style={{ marginTop: 8 }}>
                  {found.choices.map((c) => {
                    const on = c.name === choice;
                    return (
                      <Pressable
                        key={c.name}
                        onPress={() => setChoice(c.name)}
                        style={styles.choice}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
                      >
                        <View style={[styles.radio, on && styles.radioOn]} />
                        <Body size={14} color={on ? colors.paper : colors.text2} style={{ flex: 1 }} numberOfLines={2}>
                          {c.name}
                        </Body>
                        <Mono size={10}>{formatSize(c.size, t)}</Mono>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : (
              <View style={styles.preview}>
                <Mono size={10}>{t.external.deviceFile}</Mono>
                <Body size={14} color={asset ? colors.paper : colors.danger} style={{ marginTop: 4 }}>
                  {asset ? `${asset.name} · ${formatSize(asset.size, t)}` : t.install.errors.no_apk}
                </Body>
              </View>
            )}

            <View style={styles.warn}>
              <Body size={13} color={colors.text2}>
                {t.external.warning}
              </Body>
            </View>

            <Pressable
              onPress={save}
              disabled={!!busy || !asset}
              style={({ pressed }) => [styles.cta, (pressed || !!busy || !asset) && { opacity: 0.6 }]}
              accessibilityRole="button"
            >
              <Body weight="semi" size={15} color={colors.bg}>
                {busy === "save" ? t.external.adding : t.external.add}
              </Body>
            </Pressable>
          </Animated.View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start", paddingVertical: 8, marginBottom: 18 },
  cta: { marginTop: 28, height: 54, borderRadius: 999, backgroundColor: colors.signal, alignItems: "center", justifyContent: "center" },
  card: { marginTop: 26, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  preview: { marginTop: 22, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: colors.signal },
  choice: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: colors.lineStrong },
  radioOn: { borderColor: colors.signal, backgroundColor: colors.signal },
  warn: { marginTop: 22, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: colors.danger },
});
