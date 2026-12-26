import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { Star } from "@/components/Logo";
import { EnvPanel, Eyebrow } from "@/components/ui";
import { getI18n } from "@/lib/server";
import type { Environment } from "@/lib/types";

/** The door belongs to no craft: charcoal, gold, and the star every craft shares. */
const DOOR: Environment = {
  key: "door",
  label: "",
  bench: "",
  accent: "#27594D",
  accent2: "#B58B50",
  surface: "#efe6d6",
  deep: "#201B15",
  ink: "#F5EFE4",
  pattern: "khatam",
};

/** One frame for every page of the door: what an account is for on one side, the form on the other. */
export async function DoorShell({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  const { t } = await getI18n();
  return (
    <div className="wrap py-8 lg:py-14">
      <div className="panel mx-auto grid max-w-5xl overflow-hidden lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <EnvPanel env={DOOR} strength={0.3} className="hidden flex-col p-9 lg:flex">
          <Star size={34} className="text-[#D9B26F]" />
          <p className="display mt-6 max-w-[15ch] text-[2rem]">{t("brand.tagline")}</p>
          <h2 className="mt-auto pt-16 text-xl">{t("auth.keeps.title")}</h2>
          <ul className="mt-5 space-y-3 text-[0.95rem]">
            {(["attempts", "lessons", "pieces", "mentor"] as const).map((key) => (
              <li key={key} className="flex gap-3">
                <Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-[#D9B26F]" />
                {t(`auth.keeps.${key}`)}
              </li>
            ))}
          </ul>
          <p className="mt-7 border-t border-white/15 pt-5 text-sm opacity-80">{t("auth.keeps.address")}</p>
          <p className="mt-2 text-sm opacity-80">{t("auth.keeps.open")}</p>
        </EnvPanel>
        <div className="p-6 sm:p-10">
          <Eyebrow>{t("auth.eyebrow")}</Eyebrow>
          <h1 className="mt-4 text-3xl sm:text-4xl">{title}</h1>
          {lead && <p className="mt-3 text-muted">{lead}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
