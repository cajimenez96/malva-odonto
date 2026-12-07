"use client";

import { KeyRound, Pencil, Plus, Power } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { useSetUserActive, useUsers } from "../queries";
import { ROLE_LABELS, type UserListItem } from "../schemas";
import { ResetPasswordDialog } from "./reset-password-dialog";
import { UserFormDialog } from "./user-form-dialog";

function UserActions({ user }: { user: UserListItem }) {
  const setActive = useSetUserActive();

  // Administrators are managed outside the app.
  if (user.role === "administrador") return null;

  const toggle = async () => {
    const result = await setActive.mutateAsync({
      id: user.id,
      isActive: !user.is_active,
    });
    if (result.ok) {
      toast.success(
        user.is_active ? "Usuario desactivado" : "Usuario activado",
      );
    } else {
      toast.error(result.error);
    }
  };

  return (
    <div className="flex flex-wrap justify-end gap-2">
      <UserFormDialog
        user={user}
        trigger={
          <Button variant="outline" size="sm">
            <Pencil data-icon="inline-start" />
            Editar
          </Button>
        }
      />
      <ResetPasswordDialog
        user={user}
        trigger={
          <Button variant="outline" size="sm">
            <KeyRound data-icon="inline-start" />
            Restablecer contraseña
          </Button>
        }
      />
      <Button
        variant="outline"
        size="sm"
        disabled={setActive.isPending}
        onClick={toggle}
      >
        <Power data-icon="inline-start" />
        {user.is_active ? "Desactivar" : "Activar"}
      </Button>
    </div>
  );
}

function StatusBadge({ active }: { active: boolean }) {
  return (
    <Badge variant={active ? "success" : "neutral"}>
      {active ? "Activo" : "Inactivo"}
    </Badge>
  );
}

function UsersList() {
  const { data, isPending, isError, error, refetch } = useUsers();

  if (isPending) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="rounded-lg bg-error-soft p-4 text-sm text-error"
      >
        {error.message || "No se pudo cargar el listado de usuarios."}{" "}
        <button type="button" className="underline" onClick={() => refetch()}>
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">Acciones</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((u) => (
              <TableRow key={u.id} data-testid="user-row">
                <TableCell className="font-medium">{u.full_name}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell>{ROLE_LABELS[u.role]}</TableCell>
                <TableCell>
                  <StatusBadge active={u.is_active} />
                </TableCell>
                <TableCell>
                  <UserActions user={u} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="flex flex-col gap-2 md:hidden">
        {data.map((u) => (
          <li
            key={u.id}
            data-testid="user-row"
            className="flex flex-col gap-3 rounded-lg border bg-card p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium">{u.full_name}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {u.email}
                </p>
                <p className="text-sm text-muted-foreground">
                  {ROLE_LABELS[u.role]}
                </p>
              </div>
              <StatusBadge active={u.is_active} />
            </div>
            <UserActions user={u} />
          </li>
        ))}
      </ul>
    </>
  );
}

export function UsersView() {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Usuarios</h1>
        <UserFormDialog
          trigger={
            <Button>
              <Plus data-icon="inline-start" />
              Nuevo usuario
            </Button>
          }
        />
      </div>
      <UsersList />
    </section>
  );
}
