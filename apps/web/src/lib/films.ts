import type { Locale } from "@/i18n";
import { youtubeEmbed } from "@/lib/learn";
import type { Film } from "@/lib/types";

/** A film's poster, from our own address: no page calls YouTube before someone presses play. */
export const posterOf = (film: Pick<Film, "id">, size: "wide" | "small"): string =>
  `/api/v1/films/${film.id}/poster?size=${size}`;

/**
 * YouTube's player for a film whose play button was just pressed: in the reader's language, with
 * its subtitles on when the voice is not one the reader has chosen to read in.
 */
export function playerOf(film: Pick<Film, "video_id" | "spoken" | "subtitles">, locale: Locale): string | null {
  const address = youtubeEmbed(film.video_id);
  if (!address) return null;
  const captions = film.subtitles && film.spoken !== locale ? `&cc_load_policy=1&cc_lang_pref=${film.subtitles}` : "";
  return `${address}&autoplay=1&playsinline=1&hl=${locale}${captions}`;
}

/** Whether someone who reads in this language can follow the film. What nobody has checked is not claimed. */
export const follows = (film: Pick<Film, "spoken" | "subtitles">, locale: Locale): boolean =>
  film.spoken === locale || film.subtitles === locale;
