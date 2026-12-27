import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonPlayer } from "@/components/learn/LessonPlayer";
import { Offline } from "@/components/Offline";
import { EnvScope } from "@/components/ui";
import { Words } from "@/i18n/Words";
import { HOUSE, startTime, type LessonPage } from "@/lib/learn";
import { serverApi, serverRead } from "@/lib/server";
import type { OpenWorkshop } from "@/lib/types";

type Props = {
  params: Promise<{ course: string; lesson: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const read = (course: string, lesson: string, asUser: boolean) =>
  serverRead<LessonPage>(`/courses/${encodeURIComponent(course)}/lessons/${encodeURIComponent(lesson)}`, { asUser });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { course, lesson } = await params;
  const { data } = await read(course, lesson, false);
  if (!data) return {};
  // a lesson made from one recording carries its course's name: once is enough
  const title = data.title === data.course.title ? data.title : `${data.title} · ${data.course.title}`;
  return { title, description: data.summary };
}

export default async function LessonRoute({ params, searchParams }: Props) {
  const [{ course, lesson }, query] = await Promise.all([params, searchParams]);
  const [{ data, status }, shops] = await Promise.all([
    read(course, lesson, true),
    serverApi<OpenWorkshop[]>("/workshops", { asUser: true }),
  ]);
  if (status === 404) notFound();
  if (!data) return <Offline />;
  const env = data.course.craft?.environment ?? HOUSE;
  const shop = shops?.find((item) => item.slug === data.workshop?.slug);
  return (
    <Words of={["learn", "figure"]}>
      <EnvScope env={env}>
        {/* a new lesson is a new player: nothing of the last one's answers or notes may stay */}
        <LessonPlayer key={data.id} lesson={data} bench={shop ? { env, shop } : null} startAt={startTime(query.t)} />
      </EnvScope>
    </Words>
  );
}
