// @vitest-environment jsdom
/// <reference types="@testing-library/jest-dom" />
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as matchers from "@testing-library/jest-dom/matchers";
expect.extend(matchers);

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserFormDialog } from "@/features/users/components/UserFormDialog";
import {
  userSchema,
  type UserFormValues,
} from "@/features/users/hooks/use-user-form";
import type { Region } from "@/features/users/services/user.service";

const MOCK_REGIONS: Region[] = [
  { iddesa: "3510180001", nmdesa: "KEBALENAN", idkec: "3510180", nmkec: "BANYUWANGI" },
  { iddesa: "3510180002", nmdesa: "PAKIS", idkec: "3510180", nmkec: "BANYUWANGI" },
  { iddesa: "3510010001", nmdesa: "PESANGGARAN", idkec: "3510010", nmkec: "PESANGGARAN" },
];

function TestHarness({
  initialRole,
  onSubmitSpy,
}: {
  initialRole: "admin" | "ppl" | "pml" | "pengolahan";
  onSubmitSpy: (values: UserFormValues) => void;
}) {
  const form = useForm<UserFormValues>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      full_name: "",
      email: "",
      role: initialRole,
      assignments: [],
    },
  });
  return (
    <UserFormDialog
      mode="create"
      form={form}
      onSubmit={form.handleSubmit(onSubmitSpy)}
      regions={MOCK_REGIONS}
      isSubmitting={false}
      open={true}
      onOpenChange={() => undefined}
    />
  );
}

describe("users feature unit & integration tests", () => {
  beforeEach(() => {
    cleanup();
  });

  it("validates PPL/PML assignments via Zod userSchema", () => {
    const invalidPpl = userSchema.safeParse({
      full_name: "Petugas Lapangan",
      email: "ppl@bps.go.id",
      role: "ppl",
      assignments: [],
    });
    expect(invalidPpl.success).toBe(false);

    const validAdmin = userSchema.safeParse({
      full_name: "Admin BPS",
      email: "admin@bps.go.id",
      role: "admin",
      assignments: [],
    });
    expect(validAdmin.success).toBe(true);
  });

  it("lists Desa assignments for PPL and filters by search query", async () => {
    const user = userEvent.setup();
    render(<TestHarness initialRole="ppl" onSubmitSpy={vi.fn()} />);

    expect(screen.getByText(/KEBALENAN \(BANYUWANGI\)/i)).toBeInTheDocument();
    expect(screen.getByText(/PAKIS \(BANYUWANGI\)/i)).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/Cari Desa/i);
    await user.type(searchInput, "PAKIS");

    expect(screen.queryByText(/KEBALENAN \(BANYUWANGI\)/i)).not.toBeInTheDocument();
    expect(screen.getByText(/PAKIS \(BANYUWANGI\)/i)).toBeInTheDocument();
  });

  it("deduplicates Kecamatan assignments when role is PML", () => {
    render(<TestHarness initialRole="pml" onSubmitSpy={vi.fn()} />);

    // 2 desa di BANYUWANGI menjadi 1 baris kecamatan BANYUWANGI
    expect(screen.getAllByText("BANYUWANGI")).toHaveLength(1);
    expect(screen.getByText("PESANGGARAN")).toBeInTheDocument();
  });
});
