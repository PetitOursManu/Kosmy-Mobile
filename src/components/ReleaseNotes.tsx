import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { useI18n, type Lang } from "../i18n";
import { colors } from "../theme";
import { Body, Mono } from "./Typo";

type Block = { kind: "title" | "item" | "text"; text: string };

/** Mise en forme légère d'un texte Markdown de release : titres, puces et paragraphes, sans la syntaxe. */
export function parseNotes(md: string): Block[] {
  const inline = (s: string) =>
    s
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/<[^>]+>/g, "")
      .replace(/(\*\*|__|`)/g, "")
      .replace(/(^|\s)[*_]([^*_\s][^*_]*)[*_](?=\s|$|[.,;:!?])/g, "$1$2")
      .replace(/\s+/g, " ")
      .trim();

  const blocks: Block[] = [];
  // Certaines releases contiennent des « \n » littéraux au lieu de vrais retours à la ligne.
  const lines = md.replace(/\r/g, "").replace(/\\n/g, "\n").replace(/\\t/g, " ").split("\n");
  let para: string[] = [];
  const flush = () => {
    const t = inline(para.join(" "));
    if (t) blocks.push({ kind: "text", text: t });
    para = [];
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || /^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      flush();
      continue;
    }
    if (/^\**full changelog/i.test(line)) continue;
    const title = line.match(/^#{1,6}\s+(.*)$/) ?? line.match(/^\*\*([^*]+)\*\*:?$/);
    const item = line.match(/^(?:[-*+•·]|\d+[.)])\s+(.*)$/);
    if (title) {
      flush();
      const t = inline(title[1]);
      if (t) blocks.push({ kind: "title", text: t.replace(/:$/, "") });
    } else if (item) {
      flush();
      const t = inline(item[1]);
      if (t) blocks.push({ kind: "item", text: t });
    } else para.push(line);
  }
  flush();
  return blocks;
}

const FRENCH = /\b(le|la|les|des|une|est|et|pour|dans|sur|avec|vous|qui|aux|du|ou)\b/gi;
const ENGLISH = /\b(the|and|is|are|for|with|you|your|of|to|in|this|that|or)\b/gi;

/** Langue d'un texte, d'après ses petits mots courants ; null s'il est trop court ou partagé. */
function guessLang(s: string): Lang | null {
  const f = (s.match(FRENCH) ?? []).length + (s.match(/[éèêàùç]/gi) ?? []).length;
  const e = (s.match(ENGLISH) ?? []).length;
  if (f + e < 6) return null;
  return f > e * 1.5 ? "fr" : e > f * 1.5 ? "en" : null;
}

/**
 * Notes écrites en deux langues, séparées par un trait (« --- ») : on ne garde que celle de l'interface.
 * Au moindre doute (pas de trait, une partie dont la langue n'est pas reconnue), tout est affiché.
 */
export function notesFor(md: string, lang: Lang): string {
  const parts = md.replace(/\r/g, "").split(/\n[ \t]*(?:-{3,}|\*{3,}|_{3,})[ \t]*\n/);
  if (parts.length < 2) return md;
  const langs = parts.map(guessLang);
  if (langs.includes(null) || !langs.includes("fr") || !langs.includes("en")) return md;
  return parts.filter((_, i) => langs[i] === lang).join("\n\n");
}

const FIRST = 6;

/** Notes de version : une puce par ligne, aérées, repliées au-delà de six éléments. */
export function ReleaseNotes({ notes }: { notes: string }) {
  const { lang, t } = useI18n();
  const blocks = parseNotes(notesFor(notes, lang));
  const [open, setOpen] = useState(false);
  if (!blocks.length) return null;
  const shown = open ? blocks : blocks.slice(0, FIRST);
  const hidden = blocks.length - shown.length;

  return (
    <View>
      {shown.map((b, i) =>
        b.kind === "title" ? (
          <Mono key={i} color={colors.paper} style={[styles.title, i === 0 && { marginTop: 0 }]}>
            {b.text}
          </Mono>
        ) : b.kind === "item" ? (
          <View key={i} style={styles.item}>
            <View style={styles.dot} />
            <Body size={15} style={styles.text}>
              {b.text}
            </Body>
          </View>
        ) : (
          <Body key={i} size={15} style={[styles.text, styles.para]}>
            {b.text}
          </Body>
        ),
      )}
      {hidden > 0 && (
        <Pressable onPress={() => setOpen(true)} hitSlop={8} style={{ marginTop: 6, alignSelf: "flex-start" }} accessibilityRole="button">
          <Body size={14} weight="medium" color={colors.signal}>
            {t.notes.showAll(hidden)}
          </Body>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { marginTop: 18, marginBottom: 10 },
  item: { flexDirection: "row", gap: 12, marginBottom: 12 },
  dot: { width: 5, height: 5, borderRadius: 1, backgroundColor: colors.signal, marginTop: 9 },
  text: { flex: 1, lineHeight: 23 },
  para: { marginBottom: 12 },
});
