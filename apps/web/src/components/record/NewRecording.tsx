"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { Check, Film } from "lucide-react";
import { Field, Problem, Tick, useTrouble } from "@/components/form";
import { useUpload } from "@/components/record/useUpload";
import { Meter, Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  checkRecording,
  recordingBody,
  RECORDING,
  type FormInfo,
  type Recording,
  type RecordingDraft,
  type RecordingProblem,
} from "@/lib/contribute";
import { cx, ltr } from "@/lib/format";
import { fileSize } from "@/lib/upload";

type Fields = Omit<RecordingDraft, "file" | "uploaded">;
/** the craft is missing from the wall: its name is asked for instead */
const MISSING = "+";
const ACCEPT = "video/*,audio/*,.mp4,.mov,.m4a,.3gp,.mkv,.webm,.avi,.mp3,.wav,.ogg,.flac,.ts,.wmv";
/** where the keyboard is sent for each thing that stops the form */
const FIELD: Record<RecordingProblem, string> = {
  craft: "craft",
  new_name: "new-name",
  new_family: "new-family",
  material: "file",
  uploading: "file",
  title: "title",
  creator: "creator",
  holder_name: "holder",
  people_consented: "consent",
};

/** The form a recording starts from: which craft, the film or the words, who is shown, and what is allowed. */
export function NewRecording({
  form,
  crafts,
  craft,
  holder,
}: {
  form: FormInfo;
  crafts: { slug: string; name: string; family: string }[];
  /** the craft the visitor came from, already chosen */
  craft: string;
  /** the name on the account, offered as the holder of the rights */
  holder: string;
}) {
  const { t, locale } = useT();
  const trouble = useTrouble();
  const router = useRouter();
  const { refresh } = useAuth();
  const upload = useUpload(form.max_mb);
  const { sending } = upload;
  const [draft, setDraft] = useState<Fields>({
    craft_slug: craft,
    new_name: "",
    new_place: "",
    new_family: "",
    title: "",
    creator: "",
    description: "",
    language: locale,
    transcript_text: "",
    holder_is_declarant: true,
    holder_name: holder,
    people_consented: false,
    allow_processing: false,
    allow_publication: false,
    allow_training: false,
  });
  const [naming, setNaming] = useState(false);
  const [problems, setProblems] = useState<RecordingProblem[]>([]);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const set = <K extends keyof Fields>(key: K, value: Fields[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const whole: RecordingDraft = { ...draft, file: sending.state !== "none", uploaded: sending.state === "done" };
  // what the last try to send found, less what has been put right since: a sentence leaves with its cause
  const stopped = problems.filter((problem) => checkRecording(whole).includes(problem));
  const said = (problem: RecordingProblem) =>
    stopped.includes(problem) ? t(`record.create.error.${problem}`, { n: RECORDING.words }) : undefined;
  const fileSaid = upload.problem || said("uploading") || said("material");

  const families = form.families.filter((family) => crafts.some((one) => one.family === family));

  // Choosing a file, or letting it go, replaces the control that had the focus. The keyboard is put on the one
  // that took its place, unless the person has already moved on to another field.
  const chosen = sending.state !== "none";
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!document.activeElement || document.activeElement === document.body) document.getElementById("file")?.focus();
  }, [chosen]);

  const dropped = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    if (sending.state === "none") upload.choose(event.dataTransfer.files[0]);
  };

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const found = checkRecording(whole);
    setProblems(found);
    setFailure("");
    if (found.length) {
      document.getElementById(FIELD[found[0]])?.focus();
      return;
    }
    setBusy(true);
    const uploaded = sending.state === "done" ? sending.id : null;
    try {
      const made = await api.post<Recording>("/contributions", recordingBody(whole, uploaded));
      upload.used();
      // sending a first recording makes its author a contributor: the menu learns it here
      void refresh();
      router.push(`/studio/${made.id}`);
    } catch (error) {
      const refused = error instanceof ApiError && error.status === 422 && typeof error.detail === "string";
      if (refused && uploaded) {
        // the server opened the file and found no film and no sound in it: it kept nothing
        upload.refuse(t("record.create.error.notMedia"));
        document.getElementById(FIELD.material)?.focus();
      } else
        setFailure(
          trouble(error, {
            404: uploaded ? t("record.create.error.gone") : t("record.create.error.craftGone"),
            409: t("record.create.error.uploading"),
            422: t("record.create.error.refused"),
          }),
        );
      setBusy(false);
    }
  };

  return (
    <form onSubmit={send} noValidate>
      <section aria-labelledby="part-craft" className="border-t border-line py-8">
        <h2 id="part-craft" className="text-2xl">
          {t("record.create.craft.title")}
        </h2>
        <div className="mt-5 space-y-5">
          <Field id="craft" label={t("record.create.craft.pick")} error={said("craft")}>
            <select
              id="craft"
              className="field"
              value={naming ? MISSING : draft.craft_slug}
              onChange={(event) => {
                const missing = event.target.value === MISSING;
                setNaming(missing);
                set("craft_slug", missing ? "" : event.target.value);
              }}
              aria-invalid={said("craft") ? true : undefined}
              aria-describedby={said("craft") ? "craft-error" : undefined}
            >
              <option value="">{t("record.create.craft.choose")}</option>
              {families.map((family) => (
                <optgroup key={family} label={t(`family.${family}` as "family.clay")}>
                  {crafts
                    .filter((one) => one.family === family)
                    .map((one) => (
                      <option key={one.slug} value={one.slug}>
                        {one.name}
                      </option>
                    ))}
                </optgroup>
              ))}
              <option value={MISSING}>{t("record.create.craft.missing")}</option>
            </select>
          </Field>
          {naming && (
            <div className="space-y-5 border-s-2 border-line ps-5">
              <p className="text-sm text-muted">{t("record.create.craft.hidden")}</p>
              <Field id="new-name" label={t("record.create.craft.name")} error={said("new_name")}>
                <input
                  id="new-name"
                  className="field"
                  value={draft.new_name}
                  onChange={(event) => set("new_name", event.target.value)}
                  maxLength={160}
                  autoComplete="off"
                  aria-invalid={said("new_name") ? true : undefined}
                  aria-describedby={said("new_name") ? "new-name-error" : undefined}
                />
              </Field>
              <Field id="new-place" label={t("record.create.craft.place")} help={t("record.create.craft.placeHelp")}>
                <input
                  id="new-place"
                  className="field"
                  value={draft.new_place}
                  onChange={(event) => set("new_place", event.target.value)}
                  maxLength={160}
                  autoComplete="off"
                  aria-describedby="new-place-help"
                />
              </Field>
              <Field id="new-family" label={t("record.create.craft.family")} error={said("new_family")}>
                <select
                  id="new-family"
                  className="field"
                  value={draft.new_family}
                  onChange={(event) => set("new_family", event.target.value)}
                  aria-invalid={said("new_family") ? true : undefined}
                  aria-describedby={said("new_family") ? "new-family-error" : undefined}
                >
                  <option value="">{t("record.create.craft.chooseFamily")}</option>
                  {form.families.map((family) => (
                    <option key={family} value={family}>
                      {t(`family.${family}` as "family.clay")}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="part-file" className="border-t border-line py-8">
        <h2 id="part-file" className="text-2xl">
          {t("record.create.file.title")}
        </h2>
        <div className="mt-5 space-y-5">
          {sending.state === "none" ? (
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={dropped}
              className={cx(
                "flex flex-col items-center gap-3 border border-dashed px-5 py-8 text-center",
                over ? "border-[var(--env-accent)] bg-[var(--raise)]" : "border-line",
                fileSaid && "border-[var(--warn)]",
              )}
            >
              <Film size={28} aria-hidden="true" className="text-muted" />
              {/* the input is the control: it takes the focus, and the label drawn as a button shows where it is */}
              <input
                id="file"
                type="file"
                accept={ACCEPT}
                className="peer sr-only"
                onChange={(event) => {
                  upload.choose(event.target.files?.[0]);
                  event.target.value = "";
                }}
                aria-invalid={fileSaid ? true : undefined}
                aria-describedby={fileSaid ? "file-limits file-problem" : "file-limits"}
              />
              <label
                htmlFor="file"
                className="btn btn-ghost peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-[3px] peer-focus-visible:outline-[var(--env-accent2)]"
              >
                {t("record.create.file.choose")}
              </label>
              <p className="text-sm text-muted">{t("record.create.file.drop")}</p>
              <p id="file-limits" className="text-sm text-muted">
                {t("record.create.file.limits", { mb: form.max_mb, minutes: form.max_minutes })}
              </p>
            </div>
          ) : (
            <div className="panel p-5">
              <p className="flex items-start gap-3 font-semibold">
                {sending.state === "done" ? (
                  <Check size={20} aria-hidden="true" className="mt-1 shrink-0 text-[var(--ok)]" />
                ) : (
                  <Film size={20} aria-hidden="true" className="mt-1 shrink-0 text-muted" />
                )}
                <bdi className="min-w-0 break-words">
                  {sending.state === "done"
                    ? t("record.create.file.received", {
                        name: sending.file.name,
                        size: fileSize(sending.file.size, locale),
                      })
                    : sending.file.name}
                </bdi>
              </p>
              {sending.state !== "done" && (
                <div className="mt-4">
                  <Meter value={(100 * sending.received) / sending.file.size} label={t("record.create.file.title")} />
                  <p className="mt-2 text-sm text-muted">
                    {t("record.create.file.sending", {
                      done: fileSize(sending.received, locale),
                      total: fileSize(sending.file.size, locale),
                    })}
                  </p>
                </div>
              )}
              {sending.state === "sending" && sending.resumed && (
                <p className="mt-2 text-sm text-muted">{t("record.create.file.resumed")}</p>
              )}
              {sending.state === "lost" && (
                <p role="alert" className="mt-3 font-medium text-[var(--warn)]">
                  {t("record.create.file.lost")}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-3">
                {sending.state === "lost" && (
                  <button type="button" className="btn btn-env btn-sm" onClick={() => void upload.resume()}>
                    {t("record.create.file.resume")}
                  </button>
                )}
                <button id="file" type="button" className="btn btn-ghost btn-sm" onClick={() => void upload.drop()}>
                  {sending.state === "done" ? t("record.create.file.remove") : t("record.create.file.cancel")}
                </button>
              </div>
            </div>
          )}
          <div id="file-problem">
            {fileSaid && (
              <Notice
                tone="warn"
                title={fileSaid}
                action={
                  upload.blocked ? (
                    <button type="button" className="btn btn-sm" onClick={() => void upload.dropAll()}>
                      {t("record.create.file.dropAll")}
                    </button>
                  ) : undefined
                }
              />
            )}
          </div>

          <Field
            id="words"
            label={t("record.create.file.words")}
            help={
              sending.state === "none"
                ? t("record.create.file.wordsAlone", { n: RECORDING.words })
                : form.speech
                  ? t("record.create.file.wordsSpeech")
                  : t("record.create.file.wordsNoSpeech")
            }
          >
            <textarea
              id="words"
              className="field"
              rows={6}
              value={draft.transcript_text}
              onChange={(event) => set("transcript_text", event.target.value)}
              maxLength={RECORDING.wordsMax}
              aria-describedby="words-help"
            />
          </Field>
          <Field id="language" label={t("record.create.file.language")}>
            <select
              id="language"
              className="field"
              value={draft.language}
              onChange={(event) => set("language", event.target.value as Fields["language"])}
            >
              {(["ar", "fr", "en"] as const).map((code) => (
                <option key={code} value={code}>
                  {t(`record.create.file.languages.${code}`)}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </section>

      <section aria-labelledby="part-about" className="border-t border-line py-8">
        <h2 id="part-about" className="text-2xl">
          {t("record.create.about.title")}
        </h2>
        <div className="mt-5 space-y-5">
          <Field
            id="title"
            label={t("record.create.about.name")}
            help={t("record.create.about.nameHelp")}
            error={said("title")}
          >
            <input
              id="title"
              className="field"
              value={draft.title}
              onChange={(event) => set("title", event.target.value)}
              maxLength={200}
              autoComplete="off"
              required
              aria-invalid={said("title") ? true : undefined}
              aria-describedby={said("title") ? "title-error" : "title-help"}
            />
          </Field>
          <Field
            id="creator"
            label={t("record.create.about.creator")}
            help={t("record.create.about.creatorHelp")}
            error={said("creator")}
          >
            <input
              id="creator"
              className="field"
              value={draft.creator}
              onChange={(event) => set("creator", event.target.value)}
              maxLength={160}
              autoComplete="off"
              required
              aria-invalid={said("creator") ? true : undefined}
              aria-describedby={said("creator") ? "creator-error" : "creator-help"}
            />
          </Field>
          <Field
            id="description"
            label={t("record.create.about.description")}
            help={t("record.create.about.descriptionHelp")}
          >
            <textarea
              id="description"
              className="field"
              rows={3}
              value={draft.description}
              onChange={(event) => set("description", event.target.value)}
              maxLength={1200}
              aria-describedby="description-help"
            />
          </Field>
        </div>
      </section>

      <section aria-labelledby="part-rights" className="border-t border-line py-8">
        <h2 id="part-rights" className="text-2xl">
          {t("record.create.rights.title")}
        </h2>
        <div className="mt-5 space-y-3">
          <Tick
            id="holder-me"
            checked={draft.holder_is_declarant}
            onChange={(checked) =>
              setDraft((current) => ({
                ...current,
                holder_is_declarant: checked,
                // the name on the account is offered, and taken away again, only while nobody has typed another
                holder_name: checked
                  ? current.holder_name || holder
                  : current.holder_name === holder
                    ? ""
                    : current.holder_name,
              }))
            }
            label={t("record.create.rights.holderMe")}
            help={t("record.create.rights.holderMeHelp")}
          />
          <div className="pb-2 pt-1">
            <Field
              id="holder"
              label={t("record.create.rights.holderName")}
              help={t("record.create.rights.holderNameHelp")}
              error={said("holder_name")}
            >
              <input
                id="holder"
                className="field"
                value={draft.holder_name}
                onChange={(event) => set("holder_name", event.target.value)}
                maxLength={160}
                autoComplete="off"
                required
                aria-invalid={said("holder_name") ? true : undefined}
                aria-describedby={said("holder_name") ? "holder-error" : "holder-help"}
              />
            </Field>
          </div>
          <Tick
            id="consent"
            checked={draft.people_consented}
            onChange={(checked) => set("people_consented", checked)}
            label={t("record.create.rights.consent")}
            help={said("people_consented") ?? t("record.create.rights.consentHelp")}
            invalid={Boolean(said("people_consented"))}
          />
          <Tick
            id="processing"
            checked={draft.allow_processing}
            onChange={(checked) => set("allow_processing", checked)}
            label={t("record.create.rights.processing")}
            help={t("record.create.rights.processingHelp")}
          />
          <Tick
            id="publication"
            checked={draft.allow_processing && draft.allow_publication}
            onChange={(checked) => set("allow_publication", checked)}
            disabled={!draft.allow_processing}
            label={t("record.create.rights.publication")}
            help={t("record.create.rights.publicationHelp")}
          />
          <Tick
            id="training"
            checked={draft.allow_processing && draft.allow_training}
            onChange={(checked) => set("allow_training", checked)}
            disabled={!draft.allow_processing}
            label={t("record.create.rights.training")}
            help={t("record.create.rights.trainingHelp")}
          />
          <p className="pt-2 text-sm text-muted">
            {t("record.create.rights.statement", {
              version: ltr(form.statement_version),
              license: ltr(form.license),
            })}{" "}
            <Link href="/content-policy" className="font-semibold text-[var(--env-text)] underline underline-offset-4">
              {t("record.door.rules")}
            </Link>
          </p>
        </div>
      </section>

      <div className="space-y-4 border-t border-line pt-8">
        <Problem id="create-problem">{stopped.length ? t("record.create.fix") : failure}</Problem>
        <button type="submit" className="btn btn-env" aria-disabled={busy || undefined}>
          {busy ? t("record.create.sending") : t("record.create.send")}
        </button>
      </div>
    </form>
  );
}
