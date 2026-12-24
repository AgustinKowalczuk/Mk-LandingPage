"use client";

import { useActionState } from "react";

import type { ManagedUser } from "@/lib/auth/users";
import {
  createUserAction,
  updateUserRoleAction,
  toggleUserStatusAction,
  regenerateUserActivationCodeAction,
} from "./actions";

type ActionState = {
  status: "idle" | "success" | "error";
  message: string;
  activationCode?: string;
};

const initialState: ActionState = {
  status: "idle",
  message: "",
};

function ActionMessage({ state }: { state: ActionState }) {
  if (state.status === "idle") return null;

  return (
    <p
      role="status"
      className={`mt-3 text-sm ${
        state.status === "success" ? "text-green-700" : "text-red-600"
      }`}
    >
      {state.message}
    </p>
  );
}

function CreateUserForm() {
  const [state, formAction, pending] = useActionState(
    createUserAction,
    initialState,
  );

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-gray-900">Crear usuario</h2>
      <p className="mt-1 text-sm text-gray-500">
        Creá el acceso del empleado y compartile su código de activación
        personalmente o por WhatsApp.
      </p>

      <form action={formAction} className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium text-gray-700">
          Nombre completo
          <input
            name="full_name"
            type="text"
            required
            minLength={2}
            maxLength={100}
            placeholder="Nombre y apellido"
            className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-gray-900"
          />
        </label>

        <label className="text-sm font-medium text-gray-700">
          Correo electrónico
          <input
            name="email"
            type="email"
            required
            placeholder="usuario@ejemplo.com"
            className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-gray-900"
          />
        </label>

        <label className="text-sm font-medium text-gray-700 sm:col-span-2">
          Rol
          <select
            name="role"
            defaultValue="STAFF"
            className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-gray-900 sm:max-w-xs"
          >
            <option value="STAFF">Staff</option>
            <option value="MANAGER">Manager</option>
          </select>
        </label>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "Creando usuario..." : "Crear usuario"}
          </button>

          <ActionMessage state={state} />

          {state.activationCode && (
            <div className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-5">
              <h3 className="font-semibold text-amber-950">
                Código de activación
              </h3>

              <p className="mt-1 text-sm text-amber-900">
                Compartí este código con el empleado. Solo se muestra en esta
                pantalla y vence en 24 horas.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <code className="rounded-lg border border-amber-200 bg-white px-4 py-3 text-xl font-bold tracking-widest text-gray-900">
                  {state.activationCode}
                </code>

                <button
                  type="button"
                  onClick={() =>
                    navigator.clipboard.writeText(state.activationCode!)
                  }
                  className="rounded-lg bg-gray-900 px-4 py-3 text-sm font-semibold text-white hover:bg-gray-700"
                >
                  Copiar código
                </button>
              </div>
            </div>
          )}
        </div>
      </form>
    </section>
  );
}

function UserRow({ user }: { user: ManagedUser }) {
  const [roleState, roleAction, rolePending] = useActionState(
    updateUserRoleAction,
    initialState,
  );

  const [statusState, statusAction, statusPending] = useActionState(
    toggleUserStatusAction,
    initialState,
  );

  const isOwner = user.role === "OWNER";

  return (
    <article className="border-t border-gray-100 px-5 py-5 first:border-t-0">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h3 className="font-semibold text-gray-900">{user.full_name}</h3>
          <p className="mt-1 break-all text-sm text-gray-500">
            {user.email || "Sin correo disponible"}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
              {user.role}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                user.is_active
                  ? "bg-green-50 text-green-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {user.is_active ? "Activo" : "Inactivo"}
            </span>
          </div>
        </div>

        {!isOwner && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <form action={roleAction} className="flex items-end gap-2">
              <input type="hidden" name="userId" value={user.id} />

              <label className="text-xs font-medium text-gray-500">
                Rol
                <select
                  name="role"
                  defaultValue={user.role}
                  className="mt-1 block rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800"
                >
                  <option value="STAFF">Staff</option>
                  <option value="MANAGER">Manager</option>
                </select>
              </label>

              <button
                type="submit"
                disabled={rolePending}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                {rolePending ? "Guardando..." : "Guardar"}
              </button>
            </form>

            <form action={statusAction}>
              <input type="hidden" name="userId" value={user.id} />
              <input
                type="hidden"
                name="is_active"
                value={user.is_active ? "false" : "true"}
              />

              <button
                type="submit"
                disabled={statusPending}
                className={`rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-50 ${
                  user.is_active
                    ? "border border-red-200 text-red-700 hover:bg-red-50"
                    : "border border-green-200 text-green-700 hover:bg-green-50"
                }`}
              >
                {statusPending
                  ? "Procesando..."
                  : user.is_active
                    ? "Desactivar"
                    : "Activar"}
              </button>
            </form>
          </div>
        )}
      </div>

      <ActionMessage state={roleState} />
      <ActionMessage state={statusState} />
      {!isOwner && <RegenerateActivationCodeForm userId={user.id} />}
    </article>
  );
}

function RegenerateActivationCodeForm({ userId }: { userId: string }) {
  const [state, formAction, pending] = useActionState(
    regenerateUserActivationCodeAction,
    initialState,
  );

  return (
    <div className="mt-3">
      <form action={formAction}>
        <input type="hidden" name="userId" value={userId} />

        <button
          type="submit"
          disabled={pending}
          className="rounded-lg border border-amber-300 px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50 disabled:opacity-50"
        >
          {pending ? "Generando..." : "Regenerar código"}
        </button>
      </form>

      <ActionMessage state={state} />

      {state.activationCode && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-medium text-amber-950">
            Nuevo código de activación
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-3">
            <code className="rounded bg-white px-3 py-2 font-bold tracking-widest text-gray-900">
              {state.activationCode}
            </code>

            <button
              type="button"
              onClick={() =>
                navigator.clipboard.writeText(state.activationCode!)
              }
              className="rounded-lg bg-gray-900 px-3 py-2 text-sm font-semibold text-white hover:bg-gray-700"
            >
              Copiar
            </button>
          </div>

          <p className="mt-2 text-xs text-amber-900">
            Vence en 24 horas. El código anterior ya no funciona.
          </p>
        </div>
      )}
    </div>
  );
}

export default function UsersManagement({ users }: { users: ManagedUser[] }) {
  return (
    <div className="space-y-8">
      <CreateUserForm />

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-100 px-5 py-5">
          <h2 className="text-lg font-semibold text-gray-900">
            Usuarios registrados
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {users.length} {users.length === 1 ? "usuario" : "usuarios"} en el
            sistema.
          </p>
        </div>

        {users.length === 0 ? (
          <p className="px-5 py-8 text-sm text-gray-500">
            Todavía no hay usuarios registrados.
          </p>
        ) : (
          users.map((user) => <UserRow key={user.id} user={user} />)
        )}
      </section>
    </div>
  );
}
