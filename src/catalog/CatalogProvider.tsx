import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ImageSource } from "expo-image";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import bundledJson from "../../catalog/catalog.json";
import { CATALOG_URL } from "../config";
import type { Catalog, CatalogApp, Screenshot, Theme } from "./types";

const bundled = bundledJson as Catalog;
const CACHE_KEY = "kosmy.catalog.v1";

/** Logos embarqués dans l'APK : affichés tout de suite, et hors ligne. */
const BUNDLED_LOGOS: Record<string, number> = {
  "logos/mocky.png": require("../../catalog/logos/mocky.png"),
  "logos/dashy.png": require("../../catalog/logos/dashy.png"),
  "logos/soundy.png": require("../../catalog/logos/soundy.png"),
  "logos/lumy.png": require("../../catalog/logos/lumy.png"),
  "logos/kanby.png": require("../../catalog/logos/kanby.png"),
  "logos/calendy.png": require("../../catalog/logos/calendy.png"),
  "logos/crafty.png": require("../../catalog/logos/crafty.png"),
  "logos/cleardoc.png": require("../../catalog/logos/cleardoc.png"),
  "logos/correcty.png": require("../../catalog/logos/correcty.png"),
  "logos/sprixy.png": require("../../catalog/logos/sprixy.png"),
  "logos/torry.png": require("../../catalog/logos/torry.png"),
  "logos/kosmyboard.png": require("../../catalog/logos/kosmyboard.png"),
  "logos/threadlines.png": require("../../catalog/logos/threadlines.png"),
  "logos/tossy.png": require("../../catalog/logos/tossy.png"),
};

/**
 * Un logo qui change garde son nom de fichier, avec « ?v=2 » dans le catalogue :
 * l'adresse change, donc le cache d'images ne ressert pas l'ancien logo.
 */
const bundledLogo = (path: string) => BUNDLED_LOGOS[path.replace(/[?#].*$/, "")];

type Source = "bundled" | "cache" | "remote";

interface CatalogState {
  catalog: Catalog;
  source: Source;
  refreshing: boolean;
  refresh: () => Promise<void>;
  themeById: Record<string, Theme>;
  appById: Record<string, CatalogApp>;
  logo: (app: CatalogApp) => { source: ImageSource | number; placeholder?: number };
  /** Adresse en ligne d'un fichier du catalogue (chemin relatif à catalog.json, ou déjà en https). */
  assetUrl: (path: string) => string;
}

const Ctx = createContext<CatalogState | null>(null);

const isStr = (v: unknown): v is string => typeof v === "string" && v.length > 0;

/** Vérifie le catalogue lu en ligne. Les entrées incomplètes sont ignorées plutôt que de tout casser. */
export function sanitize(raw: unknown): Catalog | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Partial<Catalog>;
  if (c.schema !== 1 || !Array.isArray(c.themes) || !Array.isArray(c.apps)) return null;
  // Un texte sans version anglaise s'affiche en français, plutôt que de laisser un vide.
  const both = (v: { fr: string; en?: unknown }) => ({ fr: v.fr, en: isStr(v.en) ? v.en : v.fr });
  const themes = c.themes
    .filter((t) => isStr(t?.id) && isStr(t?.name?.fr) && typeof t?.orbit?.radius === "number" && typeof t?.orbit?.duration === "number")
    .map((t) => ({ ...t, name: both(t.name) }));
  const ids = new Set(themes.map((t) => t.id));
  const apps = c.apps.filter(
    (a) =>
      isStr(a?.id) && isStr(a?.name) && ids.has(a?.theme) && isStr(a?.color) && isStr(a?.logo) && isStr(a?.repo) &&
      isStr(a?.text?.fr?.line) &&
      (a.android === undefined || (isStr(a.android.package) && isStr(a.android.repo) && isStr(a.android.name))),
  );
  if (!apps.length) return null;
  // Catalogue plus ancien que Kosmy (aucune appli n'a le champ) : on reprend les valeurs embarquées.
  const older = (k: keyof CatalogApp) => !apps.some((a) => a[k] !== undefined);
  const pick = <K extends keyof CatalogApp>(a: CatalogApp, k: K, legacy: boolean): unknown =>
    legacy ? bundled.apps.find((b) => b.id === a.id)?.[k] : a[k];
  const legacy = { admin: older("admin"), languages: older("languages"), screenshots: older("screenshots") };
  const validAdmin = (v: unknown) => {
    const p = (v as { path?: unknown } | undefined)?.path;
    return typeof p === "string" && p.startsWith("/") ? { path: p } : undefined;
  };
  const validLanguages = (v: unknown) => {
    const l = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && /^[a-z]{2}$/i.test(x)) : [];
    return l.length > 1 ? l : undefined;
  };
  const validShots = (v: unknown) => {
    const s = Array.isArray(v)
      ? (v as Screenshot[]).filter((x) => isStr(x?.src) && x.w > 0 && x.h > 0 && (!x.caption || isStr(x.caption.fr)))
      : [];
    return s.length ? s.map((x) => (x.caption ? { ...x, caption: both(x.caption) } : x)) : undefined;
  };
  const validText = (v: CatalogApp["text"]) => {
    const one = (x: { line: string; more?: unknown }) => ({ line: x.line, more: isStr(x.more) ? x.more : "" });
    const french = one(v.fr);
    return { fr: french, en: isStr(v.en?.line) ? one(v.en) : french };
  };
  return {
    schema: 1,
    updated: isStr(c.updated) ? c.updated : "",
    github: isStr(c.github) ? c.github : bundled.github,
    kosmy:
      c.kosmy && isStr(c.kosmy.repo) && isStr(c.kosmy.package)
        ? { repo: c.kosmy.repo, package: c.kosmy.package, app: isStr(c.kosmy.app) ? c.kosmy.app : undefined }
        : bundled.kosmy,
    themes,
    apps: apps.map((a) => ({
      ...a,
      ink: a.ink || "#0d0c0a",
      text: validText(a.text),
      platforms: Array.isArray(a.platforms) ? a.platforms : [],
      admin: validAdmin(pick(a, "admin", legacy.admin)),
      languages: validLanguages(pick(a, "languages", legacy.languages)),
      screenshots: validShots(pick(a, "screenshots", legacy.screenshots)),
    })),
  };
}

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<Catalog>(bundled);
  const [source, setSource] = useState<Source>("bundled");
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch(CATALOG_URL, { headers: { "Cache-Control": "no-cache" } });
      if (!res.ok) return;
      const fresh = sanitize(await res.json());
      if (!fresh) return;
      setCatalog(fresh);
      setSource("remote");
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(fresh)).catch(() => {});
    } catch {
      // Hors ligne : on garde la dernière version connue.
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(CACHE_KEY)
      .then((s) => {
        const cached = s ? sanitize(JSON.parse(s)) : null;
        if (alive && cached) {
          setCatalog(cached);
          setSource("cache");
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) refresh();
      });
    return () => {
      alive = false;
    };
  }, [refresh]);

  const value = useMemo<CatalogState>(() => {
    const base = CATALOG_URL.slice(0, CATALOG_URL.lastIndexOf("/") + 1);
    const assetUrl = (path: string) => (/^https?:/.test(path) ? path : base + path.replace(/^\/+/, ""));
    return {
      assetUrl,
      catalog,
      source,
      refreshing,
      refresh,
      themeById: Object.fromEntries(catalog.themes.map((t) => [t.id, t])),
      appById: Object.fromEntries(catalog.apps.map((a) => [a.id, a])),
      logo: (app) => {
        const local = bundledLogo(app.logo);
        if (source === "bundled" && local) return { source: local };
        const remote = assetUrl(app.logo);
        return { source: { uri: remote, cacheKey: remote }, placeholder: local };
      },
    };
  }, [catalog, source, refreshing, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCatalog() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCatalog doit être utilisé dans <CatalogProvider>");
  return v;
}
