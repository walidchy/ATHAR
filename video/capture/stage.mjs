/**
 * The people of the film, and what they did before the camera turns.
 *
 * Everything goes through ATHAR itself, with the demonstration accounts every development install starts with: the
 * exercises are marked by its engine, the lessons are finished by their quizzes, the recording is read by its pipeline.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const repo = new URL("../../", import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, repo), "utf8"));

const PEOPLE = {
  learner: ["learner@athar.example", "AtharLearn!2026"],
  artisan: ["artisan@athar.example", "AtharCraft!2026"],
  reviewer: ["reviewer@athar.example", "AtharReview!2026"],
};

/** `sessions` keeps one sign-in a person for the whole film: ATHAR counts them, and is right to. */
export async function signIn({ context, site }, sessions, who) {
  if (!sessions.has(who)) {
    const [email, password] = PEOPLE[who];
    const entered = context.request
      .post(`${site}/api/v1/auth/login`, { data: { email, password }, headers: { origin: site } })
      .then(async (answer) => {
        if (!answer.ok()) throw new Error(`${who} could not sign in: ${answer.status()}`);
        return (await context.cookies(site)).filter((cookie) => cookie.name === "athar_session");
      });
    sessions.set(who, entered);
  }
  await context.addCookies(await sessions.get(who));
}

/** Asks the API as the person of this camera, from the site, as a page would. */
export async function ask(camera, method, path, data) {
  const answer = await camera.context.request.fetch(`${camera.site}/api/v1${path}`, {
    method,
    data,
    headers: { origin: camera.site, "accept-language": camera.language },
  });
  if (!answer.ok()) throw new Error(`${method} ${path}: ${answer.status()} ${(await answer.text()).slice(0, 200)}`);
  return answer.json();
}

/** A solved exercise, from the ones the engine itself is tested with. */
export function solved(workshop, challenge) {
  const { cases } = read(`content/simulations/golden/${workshop}.json`);
  const found = cases.find((one) => one.challenge === challenge && one.name === "solution");
  return found.state ?? { tiles: found.tiles };
}

/** Leaves unfinished work on a bench, the way ATHAR keeps it for a learner who comes back. */
export const leave = (camera, workshop, challenge, state) =>
  ask(camera, "PUT", `/workshops/${workshop}/draft`, { challenge_id: challenge, state });

/** What the learner of the film has learned so far. */
const LEARNED = {
  exercises: [
    ["zellige", ["almond-ring", "open-khatam", "four-safts", "swirl"]],
    ["loom", ["plain-weave", "twill", "broken-twill"]],
    ["woodworking", ["mark-tenon", "square-frame", "stool"]],
  ],
  lessons: { "geometry-of-a-wall": 5, "a-joint-that-holds": 3, "reading-a-cloth": 2 },
};

export async function learn(camera) {
  for (const [workshop, challenges] of LEARNED.exercises)
    for (const challenge of challenges) {
      const body = { challenge_id: challenge, state: solved(workshop, challenge) };
      const { passed } = await ask(camera, "POST", `/workshops/${workshop}/validate`, body);
      if (!passed) throw new Error(`${workshop}/${challenge} did not pass`);
    }
  for (const [slug, count] of Object.entries(LEARNED.lessons))
    for (const { slug: lesson, quiz } of read(`content/courses/${slug}.json`).lessons.slice(0, count)) {
      const { id, quiz_id } = await ask(camera, "GET", `/courses/${slug}/lessons/${lesson}`);
      if (!quiz_id) {
        await ask(camera, "POST", `/lessons/${id}/progress`, { completed: true });
        continue;
      }
      const { questions } = await ask(camera, "GET", `/quizzes/${quiz_id}`);
      const answers = Object.fromEntries(questions.map((question, i) => [question.id, quiz[i].answer]));
      const { passed } = await ask(camera, "POST", `/quizzes/${quiz_id}/submit`, { answers });
      if (!passed) throw new Error(`the quiz of ${lesson} was not passed`);
    }
}

/** The artisan sends the demonstration recording, and waits until ATHAR has read it. Returns its number. */
export async function sendRecording(camera) {
  const page = await camera.context.newPage();
  await page.goto(`${camera.site}/studio/new?craft=zellige-fes`, { waitUntil: "networkidle" });
  const { title, creator } = camera.names.recording;
  await page.setInputFiles("#file", fileURLToPath(new URL(`./demonstration.${camera.language}.mp4`, import.meta.url)));
  await page.fill("#title", title);
  await page.fill("#creator", creator);
  await page.selectOption("#language", camera.language);
  for (const box of ["#consent", "#processing", "#publication"]) await page.check(box);
  await page.locator("section[aria-labelledby=part-file] svg.lucide-check").waitFor({ timeout: 60_000 });
  await page.getByRole("main").locator("form button[type=submit]").click();
  await page.waitForURL(/\/studio\/[0-9a-f-]{36}$/);
  await page.locator('input[id^="step-"][id$="-title"]').first().waitFor({ timeout: 180_000 });
  const id = page.url().split("/").pop();
  await page.close();
  return id;
}

/** The artisan has read the words, and sends the lesson to a reviewer. */
export async function sendToReview(camera, id) {
  const { transcript } = await ask(camera, "GET", `/contributions/${id}`);
  const segments = transcript.segments.map(({ start, end, text }) => ({ start, end, text }));
  await ask(camera, "PUT", `/contributions/${id}/transcript`, { segments, verified: true });
  await ask(camera, "POST", `/contributions/${id}/submit`);
}
