import { describe, expect, it } from "vitest";
import {
  accountBody,
  accountChanged,
  auditPath,
  checkReference,
  concerns,
  detailPairs,
  draftOf,
  emptyFilm,
  emptyReference,
  filmBody,
  filmWords,
  findCrafts,
  findSources,
  fromFiles,
  indexBehind,
  isFilm,
  isYouTube,
  jobMoves,
  levelRows,
  locksOut,
  lostFirst,
  measureIsOld,
  nameOfSource,
  rightsEffect,
  rightsFor,
  size,
  waiting,
  type Account,
  type Evaluation,
  type FoundFilm,
  type IndexStatus,
  type Overview,
  type SystemInfo,
} from "@/lib/admin";

const overview = (changes: Partial<Overview> = {}): Overview => ({
  people: { accounts: 11, active_this_week: 4, new_this_week: 2 },
  atlas: { crafts: 47, by_level: { named: 34, sourced: 10, recorded: 0, taught: 3 }, nominations_waiting: 0 },
  content: { courses_published: 5, courses_waiting: 0, recordings: 3, recordings_published: 2, workshops: 5 },
  learning: {
    enrollments: 5,
    lessons_completed: 2,
    quiz_attempts: 11,
    quiz_passed: 3,
    challenges_tried: 0,
    challenges_passed: 0,
  },
  tutor: { questions: 33, not_in_sources: 0, closest_passage_only: 2, marked_helpful: 3, marked_unhelpful: 0 },
  jobs: { completed: 3 },
  ...changes,
});

const system = (changes: Partial<SystemInfo> = {}): SystemInfo => ({
  environment: "development",
  python: "3.13.2",
  database: "sqlite",
  schema_revision: "0001",
  worker: { enabled: true, alive: true, concurrency: 1 },
  storage: { recordings_bytes: 53336296, disk_free_bytes: 169967947776 },
  engines: { answers: "quotes", embeddings: "local-hash-512", speech: "faster-whisper:base" },
  mail: "outbox only",
  settings: {
    max_upload_mb: 600,
    max_video_minutes: 40,
    ai_daily_budget_usd: 2,
    tutor_questions_per_hour: 60,
    session_hours: 168,
    cookie_secure: false,
    demo_accounts: true,
    youtube_api: true,
  },
  films: { shown: 28, unavailable: 0, last_checked: "2026-12-27T09:00:00+00:00" },
  ...changes,
});

const account = (changes: Partial<Account> = {}): Account => ({
  id: "me",
  email: "admin@athar.example",
  full_name: "Demo admin",
  roles: ["admin", "learner"],
  is_active: true,
  email_verified: true,
  is_demo: true,
  created_at: "2026-12-25T10:00:00+00:00",
  ...changes,
});

describe("what waits for someone", () => {
  it("is nothing on a quiet day", () => {
    expect(waiting(overview(), system())).toEqual([]);
  });

  it("puts a worker that is down first: nothing else moves without it", () => {
    const list = waiting(
      overview({
        content: { ...overview().content, courses_waiting: 2 },
        atlas: { ...overview().atlas, nominations_waiting: 1 },
        jobs: { failed: 3, completed: 1 },
      }),
      system({ worker: { enabled: true, alive: false, concurrency: 1 } }),
    );
    expect(list.map((one) => [one.what, one.count, one.href])).toEqual([
      ["worker", 1, "/admin/system"],
      ["stopped", 3, "/admin/jobs"],
      ["lessons", 2, "/review"],
      ["crafts", 1, "/review#crafts"],
    ]);
  });

  it("does not report a worker that was switched off on purpose", () => {
    expect(waiting(overview(), system({ worker: { enabled: false, alive: false, concurrency: 1 } }))).toEqual([]);
  });
});

describe("the figures of the overview", () => {
  it("gives each level its share of the wall", () => {
    const rows = levelRows({ named: 34, sourced: 10, recorded: 0, taught: 3 });
    expect(rows.map((row) => row.level)).toEqual(["named", "sourced", "recorded", "taught"]);
    expect(rows.map((row) => Math.round(row.share))).toEqual([72, 21, 0, 6]);
    expect(rows.reduce((sum, row) => sum + row.share, 0)).toBeCloseTo(100);
  });

  it("draws no bar for an empty wall instead of dividing by zero", () => {
    expect(levelRows({}).every((row) => row.count === 0 && row.share === 0)).toBe(true);
  });

  it("writes a size in the unit a person reads", () => {
    expect(size(0)).toEqual([0, "B"]);
    expect(size(900)).toEqual([900, "B"]);
    expect(size(53336296)).toEqual([50.9, "MB"]);
    expect(size(169967947776)).toEqual([158.3, "GB"]);
    expect(size(-5)).toEqual([0, "B"]);
  });
});

describe("changing an account", () => {
  it("starts from what the account holds, without the role everyone has", () => {
    expect(draftOf(account({ roles: ["learner", "reviewer", "artisan"] }))).toEqual({
      roles: ["artisan", "reviewer"],
      is_active: true,
    });
  });

  it("refuses to let administrators remove their own access or close their own door", () => {
    const mine = account();
    expect(locksOut(mine, "me", { roles: ["reviewer"], is_active: true })).toBe(true);
    expect(locksOut(mine, "me", { roles: ["admin"], is_active: false })).toBe(true);
    expect(locksOut(mine, "me", { roles: ["admin", "reviewer"], is_active: true })).toBe(false);
    // someone else's account is theirs to change
    expect(locksOut(mine, "another", { roles: [], is_active: false })).toBe(false);
  });

  it("knows when nothing was changed, whatever the order of the ticks", () => {
    const one = account({ roles: ["learner", "artisan", "reviewer"] });
    expect(accountChanged(one, { roles: ["reviewer", "artisan"], is_active: true })).toBe(false);
    expect(accountChanged(one, { roles: ["artisan"], is_active: true })).toBe(true);
    expect(accountChanged(one, { roles: ["artisan", "reviewer"], is_active: false })).toBe(true);
  });

  it("always sends the learner role with the others", () => {
    expect(accountBody({ roles: ["admin", "artisan"], is_active: true })).toEqual({
      roles: ["learner", "artisan", "admin"],
      is_active: true,
    });
  });
});

describe("the rights of a source", () => {
  it("only lets a video on YouTube be shown, held for review or kept out", () => {
    expect(rightsFor("youtube")).toEqual(["EMBED_ONLY", "REVIEW_REQUIRED", "RESTRICTED"]);
    expect(rightsFor("video")).toHaveLength(7);
    // a page of the web has no film and no words to process
    expect(rightsFor("document")).toEqual(["EMBED_ONLY", "PUBLIC_DOMAIN", "REVIEW_REQUIRED", "RESTRICTED"]);
  });

  it("says what a status does to a recording at once", () => {
    expect(rightsEffect("video", "AUTHORIZED_PROCESSING")).toBe("none");
    expect(rightsEffect("audio", "PUBLIC_DOMAIN")).toBe("none");
    expect(rightsEffect("video", "EMBED_ONLY")).toBe("stops");
    expect(rightsEffect("transcript", "REVIEW_REQUIRED")).toBe("held");
    expect(rightsEffect("video", "RESTRICTED")).toBe("offline");
  });

  it("says whether a status shows a link on its craft's page", () => {
    expect(rightsEffect("youtube", "EMBED_ONLY")).toBe("shown");
    expect(rightsEffect("document", "PUBLIC_DOMAIN")).toBe("shown");
    expect(rightsEffect("document", "REVIEW_REQUIRED")).toBe("hidden");
    expect(rightsEffect("youtube", "RESTRICTED")).toBe("hidden");
  });

  it("knows a source that belongs to the content files", () => {
    expect(fromFiles({ external_id: "ref:zellige-fes:unesco" })).toBe(true);
    expect(fromFiles({ external_id: "dQw4w9WgXcQ" })).toBe(false);
    expect(fromFiles({ external_id: "" })).toBe(false);
  });
});

describe("a link before it is registered", () => {
  const good = {
    ...emptyReference(),
    craft_slug: "zellige-fes",
    title: "Zellige, a living craft",
    creator: "Maison de l'artisan",
    url: "https://example.org/zellige",
  };

  it("passes when it names a craft, a title, an author and an address of the web", () => {
    expect(checkReference(good)).toEqual([]);
  });

  it("names every field that is missing", () => {
    expect(checkReference(emptyReference())).toEqual(["craft_slug", "title", "creator", "url"]);
  });

  it("refuses what is not an address of the web", () => {
    for (const url of ["example.org/page", "ftp://example.org/file", "https://localhost", "javascript:alert(1)", " "])
      expect(checkReference({ ...good, url })).toEqual(["url"]);
  });

  it("recognises a video on YouTube however its address is written", () => {
    for (const url of [
      "https://www.youtube.com/watch?v=abcdefghijk",
      "https://youtu.be/abcdefghijk",
      "https://www.youtube.com/watch?feature=share&v=abcdefghijk",
      "https://www.youtube-nocookie.com/embed/abcdefghijk",
      "https://youtube.com/shorts/abcdefghijk",
    ])
      expect(isYouTube(url)).toBe(true);
    expect(isYouTube("https://example.org/watch?v=abcdefghijk")).toBe(false);
    expect(isYouTube("https://www.youtube.com/@atelier")).toBe(false);
  });

  it("does not let a video on YouTube be called public domain", () => {
    const video = { ...good, url: "https://youtu.be/abcdefghijk" };
    expect(checkReference({ ...video, rights_status: "PUBLIC_DOMAIN" })).toEqual(["rights_status"]);
    expect(checkReference({ ...video, rights_status: "EMBED_ONLY" })).toEqual([]);
  });
});

describe("the list of sources", () => {
  it("calls a film by our words: YouTube's title is forgotten after a month", () => {
    const row = { about: "", title: "", url: "https://www.youtube.com/watch?v=horseBits01" };
    expect(nameOfSource(row)).toBe(row.url);
    expect(nameOfSource({ ...row, title: "صناعة اللجام" })).toBe("صناعة اللجام");
    expect(nameOfSource({ ...row, title: "صناعة اللجام", about: "A bit maker at the forge." })).toBe(
      "A bit maker at the forge.",
    );
  });

  const rows = [
    { id: "a", kind: "document", available: true, about: "", title: "Le zellige", creator: "Musée", craft: null },
    {
      id: "b",
      kind: "youtube",
      available: true,
      about: "Hands lay a panel.",
      title: "",
      creator: "M24",
      craft: "zellige-fes",
    },
    {
      id: "c",
      kind: "youtube",
      available: false,
      about: "A saddler.",
      title: "السرج",
      creator: "Étriers TV",
      craft: "stirrups",
    },
  ] as const;
  const names: Record<string, string> = { "zellige-fes": "Zellige of Fez", stirrups: "Stirrups" };
  const found = (query: string) => findSources([...rows], query, (slug) => names[slug]).map((row) => row.id);

  it("is searched by our words, the title, the author and the craft", () => {
    expect(found("")).toEqual(["a", "b", "c"]);
    expect(found("zellige")).toEqual(["a", "b"]);
    expect(found("etriers")).toEqual(["c"]);
    expect(found("السرج")).toEqual(["c"]);
    expect(found("panel")).toEqual(["b"]);
    expect(found("nothing like it")).toEqual([]);
  });

  it("opens on the films that have left YouTube, and keeps the order of the others", () => {
    expect(lostFirst([...rows]).map((row) => row.id)).toEqual(["c", "a", "b"]);
  });
});

describe("a film for a craft", () => {
  const found: FoundFilm = {
    id: "horseBits01",
    url: "https://www.youtube.com/watch?v=horseBits01",
    title: "صناعة اللجام",
    channel: "A museum",
    seconds: 149,
    published: "2021-03-04",
    open_licence: false,
    beside: [],
  };

  it("is looked for by the craft's name and its country, without the signs of a title", () => {
    const names = { en: "Mokahla, the fantasia rifle", ar: "التابوت (الطين المدكوك)" };
    expect(filmWords({ names }, "en")).toBe("Mokahla the fantasia rifle Morocco");
    expect(filmWords({ names }, "ar")).toBe("التابوت الطين المدكوك المغرب");
    expect(filmWords({ names }, "fr")).toBe("");
    expect(filmWords(undefined, "ar")).toBe("");
  });

  it("counts as a film of its craft for as long as YouTube shows it", () => {
    expect(isFilm({ kind: "youtube", available: true })).toBe(true);
    expect(isFilm({ kind: "youtube", available: false })).toBe(false);
    expect(isFilm({ kind: "document", available: true })).toBe(false);
  });

  it("is sent with our own words, and only ever to be shown", () => {
    const draft = { about: "  A bit maker at the forge. ", spoken: "ar", subtitles: "fr" } as const;
    expect(filmBody("horse-bits", found, emptyFilm)).toMatchObject({ language: "", subtitles: "" });
    expect(filmBody("horse-bits", found, draft)).toEqual({
      craft_slug: "horse-bits",
      title: found.title,
      creator: found.channel,
      url: found.url,
      language: "ar",
      subtitles: "fr",
      about: "A bit maker at the forge.",
      rights_status: "EMBED_ONLY",
    });
  });
});

describe("a preparation", () => {
  it("can be stopped while it waits or runs, once", () => {
    expect(jobMoves({ status: "queued", cancel_requested: false })).toEqual({ stop: true, again: false });
    expect(jobMoves({ status: "running", cancel_requested: false })).toEqual({ stop: true, again: false });
    expect(jobMoves({ status: "running", cancel_requested: true })).toEqual({ stop: false, again: false });
  });

  it("can be run again after it stopped, and is left alone once it finished", () => {
    expect(jobMoves({ status: "failed", cancel_requested: false })).toEqual({ stop: false, again: true });
    expect(jobMoves({ status: "cancelled", cancel_requested: true })).toEqual({ stop: false, again: true });
    expect(jobMoves({ status: "completed", cancel_requested: false })).toEqual({ stop: false, again: false });
  });
});

describe("what the mentor knows", () => {
  const index: IndexStatus = { embedder: "local-hash-512", chunks: 242, embedded: 242, by_kind: { lesson: 98 } };
  const measure = (changes: Partial<Evaluation> = {}) =>
    ({ embedder: "local-hash-512", index: { ...index }, ...changes }) as Evaluation;

  it("is behind while some passages were written by another engine", () => {
    expect(indexBehind(index)).toBe(false);
    expect(indexBehind({ ...index, embedded: 240 })).toBe(true);
  });

  it("does not trust a measure taken with another engine or on other passages", () => {
    expect(measureIsOld({ index, evaluation: null })).toBe(false);
    expect(measureIsOld({ index, evaluation: measure() })).toBe(false);
    expect(measureIsOld({ index, evaluation: measure({ embedder: "ollama:qwen3-embedding:0.6b" }) })).toBe(true);
    expect(measureIsOld({ index, evaluation: measure({ index: { ...index, chunks: 236 } }) })).toBe(true);
  });
});

describe("finding a craft", () => {
  const crafts = [
    { name: "Zellige of Fez", native_name: "الزليج الفاسي", place: "Fez", slug: "zellige-fes" },
    { name: "Cedar joinery", native_name: "نجارة الأرز", place: "Middle Atlas cedar country", slug: "cedar-woodwork" },
    { name: "Poterie de Safi", native_name: "فخار آسفي", place: "Safi", slug: "safi-pottery" },
  ];

  it("gives every craft back when nothing is typed", () => {
    expect(findCrafts(crafts, "  ")).toHaveLength(3);
  });

  it("finds by name, place, slug or Arabic name, whatever the case and the accents", () => {
    expect(findCrafts(crafts, "ZELLIGE").map((c) => c.slug)).toEqual(["zellige-fes"]);
    expect(findCrafts(crafts, "atlas").map((c) => c.slug)).toEqual(["cedar-woodwork"]);
    expect(findCrafts(crafts, "الأرز").map((c) => c.slug)).toEqual(["cedar-woodwork"]);
    expect(findCrafts(crafts, "pottery").map((c) => c.slug)).toEqual(["safi-pottery"]);
    expect(findCrafts(crafts, "fès").map((c) => c.slug)).toEqual(["zellige-fes"]);
    expect(findCrafts(crafts, "tadelakt")).toEqual([]);
  });
});

describe("what an operator should know first", () => {
  it("accepts a development install as it is meant to run", () => {
    expect(concerns(system())).toEqual([]);
  });

  it("names what a public install lacks", () => {
    expect(concerns(system({ environment: "production" }))).toEqual(["mail", "cookie"]);
    expect(
      concerns(
        system({
          environment: "production",
          mail: "smtp",
          settings: { ...system().settings, cookie_secure: true },
        }),
      ),
    ).toEqual([]);
  });

  it("says when films cannot be heard and when nothing is being prepared", () => {
    expect(
      concerns(
        system({
          worker: { enabled: true, alive: false, concurrency: 1 },
          engines: { ...system().engines, speech: null },
        }),
      ),
    ).toEqual(["worker", "speech"]);
  });

  it("says when films are watched over by nobody, and when some have left YouTube", () => {
    const keyless = { ...system().settings, youtube_api: false };
    expect(concerns(system({ settings: keyless }))).toEqual(["youtube"]);
    expect(concerns(system({ settings: keyless, films: { shown: 0, unavailable: 0, last_checked: null } }))).toEqual(
      [],
    );
    expect(concerns(system({ films: { shown: 26, unavailable: 2, last_checked: null } }))).toEqual(["films"]);
  });
});

describe("the log", () => {
  it("asks the server for one family of actions, or for all of them", () => {
    expect(auditPath("", 100)).toBe("/admin/audit?limit=100");
    expect(auditPath("course", 200)).toBe("/admin/audit?limit=200&action=course.");
  });

  it("prints what was recorded and leaves out what is empty", () => {
    expect(
      detailPairs({
        before: "AUTHORIZED_PROCESSING",
        after: "RESTRICTED",
        roles: ["learner", "admin"],
        note: "",
        x: null,
      }),
    ).toEqual([
      ["before", "AUTHORIZED_PROCESSING"],
      ["after", "RESTRICTED"],
      ["roles", "learner, admin"],
    ]);
    expect(detailPairs({ overall: { hit_at_1: 0.8 }, rows: [{ id: 1 }] })).toEqual([
      ["overall", '{"hit_at_1":0.8}'],
      ["rows", '[{"id":1}]'],
    ]);
    expect(detailPairs({ is_published: false, version: 2 })).toEqual([
      ["is_published", "false"],
      ["version", "2"],
    ]);
    expect(detailPairs(null)).toEqual([]);
  });
});
