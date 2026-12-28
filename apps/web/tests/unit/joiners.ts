import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Work } from "@/lib/wood";

const content = resolve(__dirname, "../../../../content/simulations");
export const read = <T>(file: string) => JSON.parse(readFileSync(resolve(content, file), "utf8")) as T;

export const shop = read<{ challenges: { id: string; goal: Record<string, number>; work?: Work }[] }>(
  "woodworking.json",
);
export const stool = shop.challenges.find((one) => one.id === "stool")!.work!;

/** Every piece that can be put together. */
export const works: [name: string, work: Work][] = [["stool", stool]];
export const workOf = (name: string) => works.find(([id]) => id === name)![1];
