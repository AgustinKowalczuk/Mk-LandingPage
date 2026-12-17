import Link from "next/link";

import { requireRole } from "@/lib/auth/dal";
import { getManagedUsers } from "@/lib/auth/users";
import UsersManagement from "./users-managment";

export default async function UsersPage() {
  await requireRole(["OWNER"]);

  const users = await getManagedUsers();

  return (
    <main className="min-h-screen bg-gray-700">
      <header className="border-b bg-white px-6 py-5">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-gray-500">
              MK Cars
            </p>
            <h1 className="text-xl font-semibold text-gray-900">
              Gestión de usuarios
            </h1>
          </div>

          <Link
            href="/dashboard"
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
          >
            Volver al panel
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-7xl space-y-8 px-6 py-10">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900">
            Administración de accesos
          </h2>
          <p className="mt-2 text-sm text-gray-500">
            Creá cuentas y administrá los permisos del equipo.
          </p>
        </div>

        <UsersManagement users={users} />
      </section>
    </main>
  );
}
