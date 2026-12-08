import { Map as MapIcon, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import AssignmentMap from "@/features/users/components/AssignmentMap";
import type { UserType } from "@/features/users/components/columns";
import type { Region } from "@/features/users/services/user.service";

interface UserAssignmentDialogProps {
  user: UserType | null;
  onClose: () => void;
  regions: Region[];
}

export function UserAssignmentDialog({
  user,
  onClose,
  regions,
}: UserAssignmentDialogProps) {
  return (
    <Dialog open={!!user} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[700px] p-0 overflow-hidden border-stone-200">
        <DialogHeader className="p-6 pb-4 bg-stone-50/50 border-b border-stone-100">
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-3">
              <div className="bg-indigo-100 p-2 rounded-md">
                <MapIcon className="size-5 text-indigo-600" strokeWidth={1.5} />
              </div>
              <div>
                <DialogTitle className="text-xl font-light tracking-tight">
                  Wilayah Penugasan
                </DialogTitle>
                <DialogDescription className="text-stone-400 text-sm">
                  {user?.full_name} • {user?.role.toUpperCase()}
                </DialogDescription>
              </div>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-col">
          <div className="border-b border-stone-100 p-6">
            <h4 className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-3">
              Daftar Wilayah ({user?.assignments?.length || 0})
            </h4>

            <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
              {user?.assignments?.map((id: string) => {
                const region = regions.find(
                  (r) => r.iddesa === id || r.idkec === id,
                );
                const displayName = region
                  ? user.role.toLowerCase() === "ppl"
                    ? region.nmdesa
                    : region.nmkec
                  : id;

                return (
                  <div
                    key={id}
                    className="flex items-center gap-2 px-3 py-1.5 bg-stone-50 rounded-md border border-stone-200"
                  >
                    <MapPin
                      className="size-3 text-indigo-400 shrink-0"
                      strokeWidth={1.5}
                    />
                    <span className="text-xs text-stone-700 font-medium truncate">
                      {displayName}
                    </span>
                  </div>
                );
              })}
              {(!user?.assignments || user.assignments.length === 0) && (
                <p className="text-xs text-stone-400 italic col-span-2">
                  Tidak ada wilayah ditentukan.
                </p>
              )}
            </div>
          </div>

          <div className="h-[400px] bg-stone-100 relative overflow-hidden">
            {user && (
              <AssignmentMap
                assignments={user.assignments || []}
                role={user.role}
              />
            )}

            <div className="absolute top-4 right-4 z-10 pointer-events-none">
              <Badge
                variant="outline"
                className="bg-white/80 backdrop-blur-sm border-stone-200 text-stone-600 font-normal"
              >
                Interactive Map
              </Badge>
            </div>
          </div>
        </div>

        <div className="p-4 bg-stone-50/50 border-t border-stone-100 flex justify-end">
          <Button
            variant="outline"
            onClick={onClose}
            className="rounded-md h-9 text-sm font-normal"
          >
            Tutup
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
