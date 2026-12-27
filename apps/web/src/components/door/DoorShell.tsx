import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { Star } from "@/components/Logo";
import { EnvPanel } from "@/components/ui";
import { HOUSE } from "@/lib/learn";
import { getI18n } from "@/lib/server";

/** One frame for every page of the door: what an account is for on one side, the form on the other. */
export async function DoorShell({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  const { t } = await getI18n();
  return (
    <div className="wrap py-8 lg:py-14">
      <div className="panel mx-auto grid max-w-5xl overflow-hidden lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <EnvPanel env={HOUSE} strength={0.3} className="hidden flex-col p-9 lg:flex">
          <Star size={34} className="text-gold" />
          <p className="display mt-6 max-w-[15ch] text-[2rem]">{t("brand.tagline")}</p>
          <h2 className="mt-auto pt-16 text-xl">{t("auth.keeps.title")}</h2>
          <ul className="mt-5 space-y-3 text-ui">
            {(["attempts", "lessons", "pieces", "mentor"] as const).map((key) => (
              <li key={key} className="flex gap-3">
                <Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-gold" />
                {t(`auth.keeps.${key}`)}
              </li>
            ))}
          </ul>
          <p className="mt-7 border-t border-ivory/15 pt-5 text-sm text-ivory/85">{t("auth.keeps.address")}</p>
          <p className="mt-2 text-sm text-ivory/85">{t("auth.keeps.open")}</p>
        </EnvPanel>
        <div className="p-6 sm:p-10">
          <h1 className="text-3xl sm:text-4xl">{title}</h1>
          {lead && <p className="mt-3 text-muted">{lead}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
