"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";

interface Auth {
  user: User | null;
  /** Ask the server again who is signed in (after login, registration, verification…). */
  refresh: () => Promise<User | null>;
  signOut: () => Promise<void>;
  has: (...roles: string[]) => boolean;
}

const Context = createContext<Auth | null>(null);

export function AuthProvider({ initial, children }: { initial: User | null; children: ReactNode }) {
  const [user, setUser] = useState<User | null>(initial);
  const refresh = useCallback(async () => {
    const next = (await api.get<{ user: User | null }>("/auth/me").catch(() => ({ user: null }))).user;
    setUser(next);
    return next;
  }, []);
  const signOut = useCallback(async () => {
    await api.post("/auth/logout").catch(() => undefined);
    setUser(null);
  }, []);
  const value = useMemo<Auth>(
    () => ({ user, refresh, signOut, has: (...roles) => !!user && roles.some((r) => user.roles.includes(r)) }),
    [user, refresh, signOut],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAuth(): Auth {
  const value = useContext(Context);
  if (!value) throw new Error("useAuth needs the AuthProvider of the root layout");
  return value;
}
