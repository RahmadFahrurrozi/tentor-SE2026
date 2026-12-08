// @vitest-environment jsdom
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import * as matchers from "@testing-library/jest-dom/matchers";
expect.extend(matchers);

import { MemoryRouter, Route, Routes } from "react-router-dom";

interface MockAuthState {
  session: { user: { id: string } } | null;
  profile: {
    id: string;
    role: string | null;
    full_name: string | null;
    email: string | null;
    created_at: string | null;
    updated_at: string | null;
  } | null;
  setAuth: (
    session: MockAuthState["session"],
    profile: MockAuthState["profile"],
  ) => void;
  clearAuth: () => void;
}

vi.mock("@/store/auth-store", async () => {
  const { create } = await import("zustand");
  const mockStore = create<MockAuthState>((set) => ({
    session: null,
    profile: null,
    setAuth: (session, profile) => set({ session, profile }),
    clearAuth: () => set({ session: null, profile: null }),
  }));
  return { useAuthStore: mockStore };
});

import { AuthGuard } from "@/features/auth/components/auth-guard";
import { useAuthStore } from "@/store/auth-store";

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: vi.fn().mockReturnValue({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
    },
  },
}));

vi.mock("@/features/auth/services/profile.service", () => ({
  profileService: {
    getById: vi.fn().mockResolvedValue(null),
  },
}));

describe("AuthGuard integration tests", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    useAuthStore.setState({ session: null, profile: null });
  });

  it("redirects unauthenticated users to /login", async () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route path="/login" element={<div>Halaman Login</div>} />
          <Route element={<AuthGuard allowedRoles={["admin", "ppl"]} />}>
            <Route path="/dashboard" element={<div>Rahasia Dashboard</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Halaman Login")).toBeInTheDocument();
    expect(screen.queryByText("Rahasia Dashboard")).not.toBeInTheDocument();
  });

  it("redirects authenticated users with disallowed role to /unauthorized", async () => {
    const { supabase } = await import("@/lib/supabase");
    const { profileService } = await import("@/features/auth/services/profile.service");
    const pplProfile = {
      id: "u-ppl",
      role: "ppl",
      full_name: "Petugas",
      email: "ppl@bps.go.id",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: null,
    };
    vi.mocked(supabase.auth.getSession).mockResolvedValueOnce({
      data: { session: { user: { id: "u-ppl" } } },
    } as never);
    vi.mocked(profileService.getById).mockResolvedValueOnce(pplProfile);

    useAuthStore.setState({
      session: {
        user: { id: "u-ppl" },
      } as ReturnType<typeof useAuthStore.getState>["session"],
      profile: pplProfile,
    });

    render(
      <MemoryRouter initialEntries={["/users"]}>
        <Routes>
          <Route path="/unauthorized" element={<div>Akses Ditolak</div>} />
          <Route element={<AuthGuard allowedRoles={["admin"]} />}>
            <Route path="/users" element={<div>Kelola User</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Akses Ditolak")).toBeInTheDocument();
    expect(screen.queryByText("Kelola User")).not.toBeInTheDocument();
  });

  it("renders protected Outlet when session and role are authorized", async () => {
    const { supabase } = await import("@/lib/supabase");
    const { profileService } = await import("@/features/auth/services/profile.service");
    const adminProfile = {
      id: "u-admin",
      role: "admin",
      full_name: "Admin BPS",
      email: "admin@bps.go.id",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: null,
    };
    vi.mocked(supabase.auth.getSession).mockResolvedValueOnce({
      data: { session: { user: { id: "u-admin" } } },
    } as never);
    vi.mocked(profileService.getById).mockResolvedValueOnce(adminProfile);

    useAuthStore.setState({
      session: {
        user: { id: "u-admin" },
      } as ReturnType<typeof useAuthStore.getState>["session"],
      profile: adminProfile,
    });

    render(
      <MemoryRouter initialEntries={["/users"]}>
        <Routes>
          <Route path="/unauthorized" element={<div>Akses Ditolak</div>} />
          <Route element={<AuthGuard allowedRoles={["admin"]} />}>
            <Route path="/users" element={<div>Kelola User</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Kelola User")).toBeInTheDocument();
  });
});
