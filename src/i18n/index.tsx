import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales, useLocales } from "expo-localization";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";

import type { Lang } from "../catalog/types";
import { colors } from "../theme";
import { en, fr, type Strings } from "./strings";

export type { Lang } from "../catalog/types";
export type { Strings } from "./strings";

/** « auto » : la langue du téléphone (ou celle choisie pour Kosmy dans les réglages d'Android 13 et plus). */
export type LangPref = "auto" | Lang;

const PREF_KEY = "kosmy.lang.v1";
const DICTS: Record<Lang, Strings> = { fr, en };

/** La première langue du téléphone que Kosmy connaît ; l'anglais si aucune n'est le français ni l'anglais. */
function fromLocales(locales: readonly { languageCode: string | null }[]): Lang {
  for (const l of locales) {
    if (l.languageCode === "fr" || l.languageCode === "en") return l.languageCode;
  }
  return "en";
}

/* Hors de React (tâche de fond des notifications, invite d'empreinte) : la langue en cours, tenue à jour par le fournisseur. */
let pref: LangPref = "auto";
let current: Lang = fromLocales(getLocales());

/** Le choix enregistré est lu une fois au chargement. À attendre avant d'écrire un texte hors de React. */
export const langReady: Promise<void> = AsyncStorage.getItem(PREF_KEY)
  .then((v) => {
    if (v === "fr" || v === "en") {
      pref = v;
      current = v;
    }
  })
  .catch(() => {});

export const getLang = () => current;
/** Textes dans la langue en cours, pour le code qui n'est pas un composant. Dans un composant : `useT()`. */
export const strings = () => DICTS[current];

interface I18nState {
  lang: Lang;
  t: Strings;
  pref: LangPref;
  setPref: (p: LangPref) => void;
}

const Ctx = createContext<I18nState | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  // Se met à jour si la langue change dans les réglages d'Android pendant que Kosmy est ouverte.
  const locales = useLocales();
  const [choice, setChoice] = useState<LangPref>(pref);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    langReady.then(() => {
      if (!alive) return;
      setChoice(pref);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const lang = choice === "auto" ? fromLocales(locales) : choice;
  useEffect(() => {
    current = lang;
  }, [lang]);

  const setPref = useCallback((p: LangPref) => {
    pref = p;
    current = p === "auto" ? fromLocales(getLocales()) : p;
    setChoice(p);
    (p === "auto" ? AsyncStorage.removeItem(PREF_KEY) : AsyncStorage.setItem(PREF_KEY, p)).catch(() => {});
  }, []);

  const value = useMemo<I18nState>(() => ({ lang, t: DICTS[lang], pref: choice, setPref }), [lang, choice, setPref]);

  // Le choix enregistré arrive en quelques millisecondes : rien n'est affiché avant, pour ne pas montrer l'autre langue.
  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n doit être utilisé dans <I18nProvider>");
  return v;
}

/** Les textes de l'interface dans la langue en cours. */
export const useT = () => useI18n().t;

/* ---------- Mise en forme ---------- */

/** « 1,2 Mo » en français, « 1.2 MB » en anglais. */
export const formatSize = (bytes: number, t: Strings) =>
  bytes >= 1e6
    ? `${(bytes / 1e6).toFixed(1).replace(".", t.size.decimal)} ${t.size.mb}`
    : `${Math.max(1, Math.round(bytes / 1e3))} ${t.size.kb}`;

/** « 12 décembre 2026 » ou « 12 December 2026 » ; vide si la date est illisible. */
export function formatDate(iso: string, t: Strings) {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric" });
}

/** « à l'instant », « il y a 5 min », « il y a 2 h », « il y a 3 j » ; « jamais » sans date. */
export function ago(ts: number | undefined, t: Strings) {
  if (!ts) return t.time.never;
  const min = Math.round((Date.now() - ts) / 60_000);
  if (min < 1) return t.time.now;
  if (min < 60) return t.time.min(min);
  const h = Math.round(min / 60);
  return h < 24 ? t.time.hours(h) : t.time.days(Math.round(h / 24));
}

/** Nombre en toutes lettres pour ouvrir une phrase (« Dix applications… »), en chiffres au-delà de douze. */
export const countWord = (n: number, t: Strings) => t.numbers[n - 2] ?? String(n);
