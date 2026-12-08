import { useMemo, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Pen, Search, UserLock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { UserFormValues } from "@/features/users/hooks/use-user-form";
import type { Region } from "@/features/users/services/user.service";

interface UserFormDialogProps {
  mode: "create" | "edit";
  form: UseFormReturn<UserFormValues>;
  onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void> | void;
  regions: Region[];
  isSubmitting: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
}

export function UserFormDialog({
  mode,
  form,
  onSubmit,
  regions,
  isSubmitting,
  open,
  onOpenChange,
  trigger,
}: UserFormDialogProps) {
  const [assignmentSearch, setAssignmentSearch] = useState("");
  const isEdit = mode === "edit";

  const selectedRole = form.watch("role") || "ppl";
  const selectedAssignments = form.watch("assignments") || [];

  const availableRegions = useMemo(() => {
    const role = selectedRole.toLowerCase();
    if (role === "ppl") {
      return regions.map((r) => ({
        label: `${r.nmdesa} (${r.nmkec})`,
        value: r.iddesa,
      }));
    }
    const seen = new Set<string>();
    const result: Array<{ label: string; value: string }> = [];
    for (const r of regions) {
      if (!seen.has(r.idkec)) {
        seen.add(r.idkec);
        result.push({ label: r.nmkec, value: r.idkec });
      }
    }
    return result;
  }, [regions, selectedRole]);

  const toggleAssignment = (value: string) => {
    const current = [...selectedAssignments];
    const index = current.indexOf(value);
    if (index > -1) {
      current.splice(index, 1);
    } else {
      current.push(value);
    }
    form.setValue("assignments", current);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        className={
          isEdit
            ? "sm:max-w-[425px] border-stone-200 rounded-md p-0"
            : "sm:max-w-[425px] border-border dark:border-zinc-800 rounded-md p-0"
        }
      >
        <DialogHeader className="p-6 pb-2">
          <div
            className={
              isEdit
                ? "border border-stone-200 w-10 h-10 flex items-center justify-center mb-4"
                : "border border-border dark:border-zinc-700 w-10 h-10 flex items-center justify-center mb-4"
            }
          >
            {isEdit ? (
              <Pen className="size-5 text-primary" strokeWidth={1.5} />
            ) : (
              <UserLock className="size-5 text-primary" strokeWidth={1.5} />
            )}
          </div>
          <DialogTitle className="text-xl font-light tracking-tight">
            {isEdit ? "Ubah Data Petugas" : "Tambah Petugas Baru"}
          </DialogTitle>
          <DialogDescription
            className={
              isEdit ? "text-stone-400 text-sm" : "text-muted-foreground text-sm"
            }
          >
            {isEdit
              ? "Perbarui informasi identitas pengguna"
              : "Masukkan informasi identitas pengguna"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="px-6 pb-6 space-y-5">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground dark:text-zinc-400 uppercase tracking-wide">
              Nama Lengkap
            </label>
            <Input
              placeholder="Budi Santoso"
              {...form.register("full_name")}
              className="rounded-md border-stone-200 focus:border-primary focus:ring-0 h-10 text-sm"
            />
            {form.formState.errors.full_name && (
              <p className="text-xs text-red-500">
                {form.formState.errors.full_name.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground dark:text-zinc-400 uppercase tracking-wide">
              Alamat Email
            </label>
            <Input
              type="email"
              placeholder="budi@bps.go.id"
              {...form.register("email")}
              className={
                isEdit
                  ? "rounded-md border-stone-200 bg-stone-50/50 cursor-not-allowed h-10 text-sm"
                  : "rounded-md border-border dark:border-zinc-700 bg-background focus:border-primary focus:ring-0 h-10 text-sm"
              }
              readOnly={isEdit}
            />
            {isEdit ? (
              <p className="text-[10px] text-muted-foreground dark:text-zinc-500 italic">
                Email tidak dapat diubah
              </p>
            ) : (
              form.formState.errors.email && (
                <p className="text-xs text-red-500">
                  {form.formState.errors.email.message}
                </p>
              )
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground dark:text-zinc-400 uppercase tracking-wide">
              Hak Akses
            </label>
            <select
              {...form.register("role")}
              className={
                isEdit
                  ? "w-full h-10 px-3 text-sm rounded-md border border-stone-200 dark:border-zinc-600 bg-white dark:bg-zinc-800 dark:text-zinc-100 focus:outline-none focus:border-primary"
                  : "w-full h-10 px-3 text-sm rounded-md border border-border dark:border-zinc-700 bg-background dark:text-zinc-100 focus:outline-none focus:border-primary"
              }
            >
              {!isEdit && (
                <option value="" disabled>
                  Pilih Hak Akses
                </option>
              )}
              <option value="ppl">Petugas Pendataan Lapangan (PPL)</option>
              <option value="pml">Pengawas Lapangan (PML)</option>
              <option value="pengolahan">
                Petugas Pengolahan Peta (Banyuwangi)
              </option>
              <option disabled value="admin">
                Administrator Sensus
              </option>
            </select>
            {!isEdit && form.formState.errors.role && (
              <p className="text-xs text-red-500">
                {form.formState.errors.role.message}
              </p>
            )}
          </div>

          {(selectedRole === "ppl" || selectedRole === "pml") && (
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground dark:text-zinc-400 uppercase tracking-wide flex justify-between items-center">
                <span>Wilayah Penugasan ({selectedRole.toUpperCase()})</span>
                <span
                  className={
                    isEdit
                      ? "text-[10px] text-stone-400 dark:text-zinc-500 normal-case font-normal italic"
                      : "text-[10px] text-stone-400 normal-case font-normal italic"
                  }
                >
                  Dipilih: {selectedAssignments.length}
                </span>
              </label>

              <div className="relative mb-2">
                <Search className="absolute left-2.5 top-2.5 size-3.5 text-stone-400" />
                <Input
                  placeholder={`Cari ${selectedRole === "pml" ? "Kecamatan" : "Desa"}...`}
                  value={assignmentSearch}
                  onChange={(e) => setAssignmentSearch(e.target.value)}
                  className={
                    isEdit
                      ? "h-9 pl-8 text-xs border-stone-100 bg-stone-50/50 dark:bg-zinc-900 dark:border-zinc-600 dark:text-zinc-100"
                      : "h-9 pl-8 text-xs border-stone-100 bg-stone-50/50"
                  }
                />
              </div>

              <div
                className={
                  isEdit
                    ? "border border-stone-100 rounded-md p-1 bg-stone-50/30 dark:text-zinc-100 dark:bg-zinc-900 dark:border-zinc-600 max-h-[160px] overflow-y-auto custom-scrollbar"
                    : "border border-stone-100 rounded-md p-1 bg-stone-50/30 dark:bg-zinc-800 dark:border-zinc-600 max-h-[160px] overflow-y-auto custom-scrollbar"
                }
              >
                <div className="grid grid-cols-1 gap-0.5">
                  {availableRegions
                    .filter((r) =>
                      r.label
                        .toLowerCase()
                        .includes(assignmentSearch.toLowerCase()),
                    )
                    .map((region) => (
                      <div
                        key={region.value}
                        onClick={() => toggleAssignment(region.value)}
                        className={cn(
                          "flex items-center gap-2 p-2 hover:bg-stone-100/50 dark:hover:bg-zinc-700/50 rounded cursor-pointer transition-colors group",
                          selectedAssignments.includes(region.value) &&
                            "bg-white dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 shadow-sm",
                        )}
                      >
                        <div
                          className="shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Checkbox
                            checked={selectedAssignments.includes(region.value)}
                            onCheckedChange={() => toggleAssignment(region.value)}
                          />
                        </div>
                        <span className="text-xs text-foreground select-none">
                          {region.label}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          <Button
            type="submit"
            className="w-full bg-primary hover:bg-primary/90 rounded-md h-10 text-sm font-normal"
            disabled={isSubmitting}
          >
            {isEdit
              ? isSubmitting
                ? "Memperbarui..."
                : "Perbarui Pengguna"
              : isSubmitting
                ? "Menyimpan..."
                : "Simpan Pengguna"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
