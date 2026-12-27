"use client";

import { useEffect, useState } from "react";
import { Ban } from "lucide-react";
import { Confirm, Problem, Tick, useAsking, useTrouble } from "@/components/form";
import { useToast } from "@/components/Providers";
import { useT } from "@/i18n/client";
import {
  accountBody,
  accountChanged,
  draftOf,
  GRANTABLE,
  locksOut,
  type Account,
  type AccountDraft,
  type Role,
} from "@/lib/admin";
import { api, ApiError, useApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, listOf } from "@/lib/format";

/** As many accounts as one page lists: beyond it the search finds the rest. */
const SHOWN = 100;

/** Every account, what it may do and whether it may sign in. One is changed in place, where it is listed. */
export function People({ initial }: { initial: Account[] }) {
  const { t, locale } = useT();
  const { user } = useAuth();
  const toast = useToast();
  const trouble = useTrouble();
  const [typed, setTyped] = useState("");
  const [query, setQuery] = useState("");
  // the list is read again once the typing pauses, not at every letter
  useEffect(() => {
    const later = setTimeout(() => setQuery(typed.trim()), 250);
    return () => clearTimeout(later);
  }, [typed]);
  const { data, error, reload } = useApi<Account[]>(
    `/admin/users?limit=${SHOWN}${query ? `&q=${encodeURIComponent(query)}` : ""}`,
    initial,
  );
  const accounts = data ?? initial;

  const { asking, ask, close } = useAsking<string>();
  const [draft, setDraft] = useState<AccountDraft>({ roles: [], is_active: true });
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const open = (account: Account) => {
    setDraft(draftOf(account));
    setFailure("");
    ask(account.id, `change-${account.id}`);
  };

  const grant = (role: Role, on: boolean) =>
    setDraft((now) => ({ ...now, roles: on ? [...now.roles, role] : now.roles.filter((held) => held !== role) }));

  const save = async (account: Account) => {
    if (busy) return;
    if (!accountChanged(account, draft)) return close();
    if (locksOut(account, user?.id, draft)) return setFailure(t("admin.people.own"));
    setBusy(true);
    setFailure("");
    try {
      await api.patch(`/admin/users/${account.id}`, accountBody(draft));
      await reload();
      close();
      toast(t("admin.people.saved", { name: account.full_name }));
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        close(true);
        toast(t("admin.people.gone"), "warn");
        await reload();
        document.getElementById("people-count")?.focus();
      } else setFailure(trouble(error, { 409: t("admin.people.own") }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pt-8">
      <div className="max-w-[26rem]">
        <label className="label" htmlFor="people-search">
          {t("admin.people.search")}
        </label>
        <input
          id="people-search"
          type="search"
          className="field"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
          dir="auto"
        />
      </div>

      {/* a search that could not be read leaves the last list on screen: say that it is not the answer */}
      {error && (
        <div className="mt-4 max-w-[34rem]">
          <Problem id="people-problem">{trouble(error)}</Problem>
        </div>
      )}

      <p id="people-count" tabIndex={-1} role="status" className="mt-6 text-muted">
        {accounts.length === 0
          ? t("admin.people.none")
          : accounts.length >= SHOWN
            ? t("admin.people.capped", { n: SHOWN })
            : t("admin.people.count", { n: accounts.length })}
      </p>

      <ul className="mt-3 divide-y divide-[var(--line)] border-y border-line empty:hidden">
        {accounts.map((account) => {
          const mine = account.id === user?.id;
          const held = GRANTABLE.filter((role) => account.roles.includes(role));
          return (
            <li key={account.id} className="py-4">
              <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                {/* wide enough that, on a phone, the button always sits under the account and never beside it */}
                <div className="min-w-0 flex-1 basis-72">
                  <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-lg font-semibold leading-snug">
                    <bdi>{account.full_name}</bdi>
                    {mine && <span className="chip chip-on">{t("admin.people.you")}</span>}
                  </p>
                  <p className="break-all text-sm text-muted">
                    <bdi dir="ltr">{account.email}</bdi>
                  </p>
                  <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                    <span className="text-[0.95rem] font-medium text-fg">
                      {listOf(
                        (held.length ? held : (["learner"] as Role[])).map((role) => t(`admin.role.${role}`)),
                        locale,
                      )}
                    </span>
                    <span>{t("admin.people.joined", { date: formatDate(account.created_at, locale) })}</span>
                    {account.is_demo && <span>{t("admin.people.demo")}</span>}
                    {!account.email_verified && <span>{t("admin.people.unverified")}</span>}
                    {!account.is_active && (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--warn)]">
                        <Ban size={14} aria-hidden="true" />
                        {t("admin.people.closed")}
                      </span>
                    )}
                  </p>
                </div>
                {asking !== account.id && (
                  <button
                    type="button"
                    id={`change-${account.id}`}
                    className="btn btn-ghost btn-sm"
                    aria-label={t("admin.people.changeOf", { name: account.full_name })}
                    onClick={() => open(account)}
                  >
                    {t("admin.people.change")}
                  </button>
                )}
              </div>

              {asking === account.id && (
                <div className="mt-4">
                  <Confirm
                    id="account"
                    tone="calm"
                    title={t("admin.people.editTitle", { name: account.full_name })}
                    body={mine ? t("admin.people.own") : t("admin.people.everyone")}
                    yes={t("action.save")}
                    no={t("action.cancel")}
                    busy={busy}
                    first={`account-${GRANTABLE[0]}`}
                    onYes={() => void save(account)}
                    onNo={() => close()}
                  >
                    <div className="grid gap-2">
                      {GRANTABLE.map((role) => (
                        <Tick
                          key={role}
                          id={`account-${role}`}
                          checked={draft.roles.includes(role)}
                          onChange={(on) => grant(role, on)}
                          label={t(`admin.role.${role}`)}
                          help={t(`admin.people.help.${role}`)}
                          disabled={mine && role === "admin"}
                        />
                      ))}
                      <Tick
                        id="account-active"
                        checked={draft.is_active}
                        onChange={(on) => setDraft((now) => ({ ...now, is_active: on }))}
                        label={t("admin.people.active")}
                        help={t("admin.people.activeHelp")}
                        disabled={mine}
                      />
                      <Problem id="account-problem">{failure}</Problem>
                    </div>
                  </Confirm>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
