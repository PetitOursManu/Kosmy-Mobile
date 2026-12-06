/** Format du fichier catalog/catalog.json (partagé avec le site à terme). */

export type Lang = "fr" | "en";
export type Localized<T> = Record<Lang, T>;

export interface Theme {
  id: string;
  name: Localized<string>;
  /** Anneau sur l'accueil : rayon dans un repère de 540 × 540, durée d'un tour en secondes, angle de départ. */
  orbit: { radius: number; duration: number; start: number };
}

export interface AndroidRelease {
  /** Nom affiché de la version Android (ex. « Dashy Mobile »). */
  name: string;
  /** Identifiant du package Android (applicationId). */
  package: string;
  /** Dépôt GitHub qui publie l'APK dans ses releases. */
  repo: string;
  /** Facultatif : expression régulière pour choisir l'APK parmi les fichiers de la release. */
  assetPattern?: string;
}

/** Espace d'administration web de l'appli, sur l'instance de chacun. */
export interface AdminPanel {
  /** Chemin de la page d'admin, ajouté à l'adresse de l'instance (ex. « /admin »). */
  path: string;
}

/** Capture d'écran de l'appli. Les dimensions permettent de réserver la place avant le chargement. */
export interface Screenshot {
  /** Chemin relatif au fichier catalog.json, ou adresse https. */
  src: string;
  w: number;
  h: number;
  caption?: Localized<string>;
}

export interface CatalogApp {
  id: string;
  n: string;
  name: string;
  theme: string;
  color: string;
  /** Couleur du texte posé sur `color`. */
  ink: string;
  /** Tuile claire derrière les logos transparents. */
  tile?: string;
  /** Chemin relatif au fichier catalog.json. */
  logo: string;
  repo: string;
  platforms: string[];
  text: Localized<{ line: string; more: string }>;
  android?: AndroidRelease;
  admin?: AdminPanel;
  /** Langues de l'interface, en codes à deux lettres (« fr », « en »…). Seulement si l'appli en propose plusieurs. */
  languages?: string[];
  screenshots?: Screenshot[];
}

export interface Catalog {
  schema: number;
  updated: string;
  github: string;
  /** Kosmy elle-même. `app` : la fiche du catalogue dont Kosmy est la version Android (Kosmy Board). */
  kosmy: { repo: string; package: string; app?: string };
  themes: Theme[];
  apps: CatalogApp[];
}
