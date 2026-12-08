import { useEffect, useState } from "react";
import {
  Users,
  Plus,
  ArrowLeft,
  Upload,
  RefreshCw,
  HardDrive,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { DataTable } from "@/components/ui/data-table";
import { type UserType, columns } from "@/features/users/components/columns";
import { useUserForm } from "@/features/users/hooks/use-user-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useUsersQuery } from "@/features/users/hooks/use-users";
import {
  type CreateUserPayload,
  type BulkUploadResult,
  userService,
  type Region,
} from "@/features/users/services/user.service";
import { BulkUploadModal } from "@/features/users/components/BulkUploadDialog";
import { UserFormDialog } from "@/features/users/components/UserFormDialog";
import { UserAssignmentDialog } from "@/features/users/components/UserAssignmentDialog";
import { ModeToggle } from "@/components/ui/mode-toggle";

export default function UsersPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkProgress, setBulkProgress] = useState({ processed: 0, total: 0 });
  const [regions, setRegions] = useState<Region[]>([]);
  const [viewingUserAssignment, setViewingUserAssignment] = useState<
    UserType | null
  >(null);
  const [userToDelete, setUserToDelete] = useState<UserType | null>(null);
  const [editingUser, setEditingUser] = useState<UserType | null>(null);

  useEffect(() => {
    userService
      .getMasterRegions()
      .then(setRegions)
      .catch((err) => {
        console.error("Gagal memuat data wilayah:", err);
        toast.error("Gagal memuat data wilayah.");
      });
  }, []);

  const {
    users,
    totalPages,
    isLoading,
    isFetching,
    createUser,
    isCreating,
    bulkCreateUsers,
    isBulkUploading,
    deleteUser,
    updateUser,
    isUpdating,
    refetch,
  } = useUsersQuery(page, 10);

  const { form, onSubmit } = useUserForm((data) => {
    createUser(data);
  });

  const { form: editForm, onSubmit: onEditSubmit } = useUserForm((data) => {
    if (editingUser) {
      updateUser({ id: editingUser.id, data });
      setEditingUser(null);
    }
  });

  useEffect(() => {
    if (editingUser) {
      editForm.reset({
        full_name: editingUser.full_name,
        email: editingUser.email,
        role: editingUser.role,
        assignments: editingUser.assignments || [],
      });
    }
  }, [editingUser, editForm]);

  const handleBulkUpload = (
    payloadUsers: CreateUserPayload[],
  ): Promise<BulkUploadResult> => {
    return new Promise((resolve, reject) => {
      bulkCreateUsers(
        {
          users: payloadUsers,
          onProgress: (processed, total) => {
            setBulkProgress({ processed, total });
          },
        },
        {
          onSuccess: (result) => {
            setBulkProgress({ processed: 0, total: 0 });
            resolve(result as BulkUploadResult);
          },
          onError: (error) => {
            setBulkProgress({ processed: 0, total: 0 });
            reject(error);
          },
        },
      );
    });
  };

  return (
    <div className="min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-10">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
            <div className="flex items-center gap-4">
              <div className="border dark:border-zinc-600 p-2.5">
                <Users className="size-5 text-primary" strokeWidth={1.5} />
              </div>
              <div>
                <h1 className="text-2xl font-light text-foreground tracking-tight">
                  User Management
                </h1>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Kelola hak akses Petugas Lapangan dan Administrator
                </p>
                {isFetching && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Memperbarui...
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto mt-6 lg:mt-0">
              <Button
                variant="ghost"
                onClick={() => navigate("/dashboard")}
                className="flex-1 lg:flex-none border-stone-600 text-stone-700 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:border-stone-700 hover:bg-stone-50 hover:border-stone-300 rounded-md h-9 px-3 text-sm font-normal"
              >
                <ArrowLeft className="mr-2 size-3.5" strokeWidth={1.5} />
                Dashboard
              </Button>

              <Button
                variant="ghost"
                onClick={() => refetch()}
                disabled={isFetching}
                className="flex-1 lg:flex-none border-stone-600 text-stone-700 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:border-stone-700 hover:bg-stone-50 hover:border-stone-300 rounded-md h-9 px-3 text-sm font-normal"
              >
                <RefreshCw
                  className={`mr-2 size-3.5 ${isFetching ? "animate-spin" : ""}`}
                  strokeWidth={1.5}
                />
                Refresh
              </Button>

              <Button
                variant="outline"
                onClick={() => setIsBulkModalOpen(true)}
                className="flex-1 lg:flex-none border-stone-200 text-stone-700 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:border-stone-700 hover:bg-stone-50 hover:border-stone-300 rounded-md h-9 px-3 text-sm font-normal"
              >
                <Upload className="mr-2 size-3.5" strokeWidth={1.5} />
                Import
              </Button>

              <Button
                variant="outline"
                onClick={() => navigate("/upload")}
                className="flex-1 lg:flex-none border-indigo-200 text-indigo-700 dark:text-indigo-400 dark:border-indigo-900/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-md h-9 px-3 text-sm font-medium"
              >
                <HardDrive className="mr-2 size-3.5" strokeWidth={1.5} />
                Upload Data
              </Button>

              <ModeToggle />

              <UserFormDialog
                mode="create"
                form={form}
                onSubmit={onSubmit}
                regions={regions}
                isSubmitting={isCreating}
                trigger={
                  <Button className="w-full lg:w-auto bg-primary hover:bg-primary/90 text-white rounded-md h-9 px-4 text-sm font-normal">
                    <Plus className="mr-2 size-3.5" strokeWidth={1.5} />
                    Tambah Pengguna
                  </Button>
                }
              />
            </div>
          </div>
        </div>

        {/* Table Section */}
        <div className="border rounded-md">
          <div className="p-6">
            <DataTable
              columns={columns({
                onDelete: (id) => {
                  const u = users.find((user) => user.id === id);
                  setUserToDelete(u ?? null);
                },
                onEdit: (user) => setEditingUser(user),
                onViewAssignment: (user) => setViewingUserAssignment(user),
                regions: regions,
              })}
              data={users}
              isLoading={isLoading}
            />

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-between items-center mt-6 pt-6 border-t border-stone-200 dark:border-zinc-800">
                <Button
                  variant="outline"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0 || isFetching}
                  className="rounded-md border-stone-200 text-stone-600 dark:text-stone-400 dark:border-zinc-800 hover:bg-stone-50 dark:hover:bg-zinc-800 h-8 px-3 text-sm font-normal"
                >
                  Previous
                </Button>
                <span className="text-sm text-stone-400">
                  {page + 1} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  onClick={() =>
                    setPage((p) => Math.min(totalPages - 1, p + 1))
                  }
                  disabled={page === totalPages - 1 || isFetching}
                  className="rounded-md border-stone-200 text-stone-600 dark:text-stone-400 dark:border-zinc-800 hover:bg-stone-50 dark:hover:bg-zinc-800 h-8 px-3 text-sm font-normal"
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bulk Upload Modal */}
      <BulkUploadModal
        isOpen={isBulkModalOpen}
        onClose={() => {
          setIsBulkModalOpen(false);
          setBulkProgress({ processed: 0, total: 0 });
        }}
        onUpload={handleBulkUpload}
        isUploading={isBulkUploading}
        progress={bulkProgress}
      />

      {/* View Assignment Modal */}
      <UserAssignmentDialog
        user={viewingUserAssignment}
        onClose={() => setViewingUserAssignment(null)}
        regions={regions}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!userToDelete}
        onOpenChange={(open) => !open && setUserToDelete(null)}
      >
        <DialogContent className="sm:max-w-[400px] border-stone-200 rounded-md p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold tracking-tight text-rose-600">
              Konfirmasi Hapus
            </DialogTitle>
            <DialogDescription className="text-stone-500 mt-2">
              Apakah Anda yakin ingin menghapus pengguna{" "}
              <span className="font-semibold text-stone-900">
                {userToDelete?.full_name}
              </span>
              ? Tindakan ini tidak dapat dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-3 mt-6">
            <Button
              variant="ghost"
              onClick={() => setUserToDelete(null)}
              className="text-stone-500 hover:text-stone-900"
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (userToDelete) {
                  deleteUser(userToDelete.id);
                  setUserToDelete(null);
                }
              }}
              className="bg-rose-600 hover:bg-rose-700 text-white"
            >
              Hapus Pengguna
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit User Modal */}
      <UserFormDialog
        mode="edit"
        open={!!editingUser}
        onOpenChange={(open) => !open && setEditingUser(null)}
        form={editForm}
        onSubmit={onEditSubmit}
        regions={regions}
        isSubmitting={isUpdating}
      />
    </div>
  );
}
