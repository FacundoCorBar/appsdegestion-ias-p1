import { create } from "zustand";

export type Role = "dueno" | "admin" | "vendedor";

export interface SessionUser {
  id: number;
  username: string;
  full_name: string;
  role: Role;
}

interface SessionState {
  user: SessionUser | null;
  setUser: (u: SessionUser | null) => void;
  logout: () => void;
}

export const useSession = create<SessionState>((set) => ({
  user: null,
  setUser: (u) => set({ user: u }),
  logout: () => set({ user: null }),
}));

export function canAccess(role: Role | undefined, allowed: Role[]) {
  if (!role) return false;
  return allowed.includes(role);
}

export const ROLE_LABEL: Record<Role, string> = {
  dueno: "Dueño",
  admin: "Administrador",
  vendedor: "Vendedor",
};
