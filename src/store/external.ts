import { GITHUB_API } from "../config";
import { fetchLatestRelease, pickApk, type Release, type ReleaseAsset } from "./github";

/**
 * Appli Android ajoutée à la main depuis un dépôt GitHub, en dehors du catalogue.
 * Elle s'installe et se met à jour comme les applis du catalogue, avec les releases du dépôt.
 */
export interface ExternalApp {
  /** « gh:propriétaire/dépôt », en minuscules. */
  id: string;
  owner: string;
  repo: string;
  /** Nom affiché, modifiable à l'ajout. */
  name: string;
  /** Description du dépôt sur GitHub, si elle existe. */
  description?: string;
  /** Identifiant Android : inconnu tant que Kosmy n'a pas installé l'APK une première fois. */
  package?: string;
  /** Pour choisir le bon fichier quand la release contient plusieurs APK. */
  assetPattern?: string;
  addedAt: number;
}

export const externalId = (owner: string, repo: string) => `gh:${owner}/${repo}`.toLowerCase();
export const isExternalId = (id: string) => id.startsWith("gh:");
export const repoUrl = (e: Pick<ExternalApp, "owner" | "repo">) => `https://github.com/${e.owner}/${e.repo}`;

const NAME = /^[A-Za-z0-9_.-]+$/;

/**
 * Lit l'adresse d'un dépôt, telle qu'on la copie depuis GitHub :
 * « https://github.com/proprio/depot », « github.com/proprio/depot/releases », « proprio/depot »…
 */
export function parseRepo(input: string): { owner: string; repo: string } | { error: string } {
  const raw = input.trim();
  if (!raw) return { error: "Collez l'adresse du dépôt GitHub." };
  let path = raw;
  const url = raw.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/(.+)$/i);
  if (url) path = url[1];
  else if (/^(https?:\/\/|[\w-]+\.[\w.-]+\/)/i.test(raw)) return { error: "Kosmy ne lit que les dépôts hébergés sur github.com." };
  const [owner, repo] = path.split(/[/?#]/).filter(Boolean);
  const clean = repo?.replace(/\.git$/i, "");
  if (!owner || !clean || !NAME.test(owner) || !NAME.test(clean)) {
    return { error: "Adresse incomplète : il faut le propriétaire et le dépôt, comme github.com/proprio/depot." };
  }
  return { owner, repo: clean };
}

/** Le nom d'un dépôt, lisible : « dashy-mobile » → « Dashy Mobile ». */
export const prettyName = (repo: string) =>
  repo
    .replace(/[-_.]+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const ABI = /(^|[-_.])(arm64-v8a|armeabi-v7a|x86_64|x86)(?=[-.]|$)/i;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * APK d'une release entre lesquels Kosmy ne sait pas choisir seul :
 * plusieurs fichiers sans architecture dans leur nom (ex. « app-release.apk » et « app-debug.apk »).
 */
export function ambiguousApks(assets: ReleaseAsset[]): ReleaseAsset[] {
  const universal = assets.filter((a) => /\.apk$/i.test(a.name) && !ABI.test(a.name));
  return universal.length > 1 ? universal : [];
}

/**
 * Expression qui retrouve le même fichier dans les prochaines releases :
 * « monappli-1.2.0.apk » → « ^monappli-\d+\.\d+\.\d+\.apk$ ».
 */
export function patternFor(name: string): string {
  return `^${escape(name).replace(/\d+/g, "\\d+")}$`;
}

export interface RepoCheck {
  owner: string;
  repo: string;
  /** Nom exact du dépôt et description, tels que GitHub les donne. */
  name: string;
  description?: string;
  release: Release;
  /** APK choisi pour cet appareil, ou null si aucun ne convient. */
  asset: ReleaseAsset | null;
  /** APK au choix, quand Kosmy ne peut pas décider seul. */
  choices: ReleaseAsset[];
}

/** Vérifie qu'un dépôt existe et que sa dernière release contient un APK installable. */
export async function checkRepo(owner: string, repo: string, abis: string[]): Promise<RepoCheck> {
  let name = repo;
  let description: string | undefined;
  let realOwner = owner;
  try {
    const res = await fetch(`${GITHUB_API}/repos/${owner}/${repo}`, {
      headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    });
    if (res.status === 404) throw new Error("Dépôt introuvable. Vérifiez l'adresse : un dépôt privé n'est pas visible depuis Kosmy.");
    if (res.status === 403 || res.status === 429) throw new Error("Limite de l'API GitHub atteinte, réessayez dans un moment");
    if (res.ok) {
      const j = await res.json();
      name = String(j.name || repo);
      realOwner = String(j.owner?.login || owner);
      description = typeof j.description === "string" && j.description.trim() ? j.description.trim() : undefined;
    }
  } catch (e) {
    if (e instanceof TypeError) throw new Error("Pas de connexion à GitHub");
    throw e;
  }

  let release: Release;
  try {
    release = await fetchLatestRelease(realOwner, name);
  } catch (e) {
    const msg = (e as Error).message;
    throw new Error(msg === "Aucune release publiée" ? "Ce dépôt n'a publié aucune release : il n'y a rien à installer." : msg);
  }
  const apks = release.assets.filter((a) => /\.apk$/i.test(a.name));
  if (!apks.length) {
    throw new Error(`La dernière release (${release.tag}) ne contient aucun fichier APK. Kosmy n'installe que des APK Android.`);
  }
  const asset = pickApk(release.assets, abis);
  const choices = ambiguousApks(release.assets);
  return {
    owner: realOwner,
    repo: name,
    name,
    description,
    release,
    asset,
    // Un APK fait pour l'architecture de l'appareil passe avant les APK universels : pas de choix à faire.
    choices: asset && !choices.includes(asset) ? [] : choices,
  };
}
