import Link from "next/link";

import { requireProfile } from "@/lib/auth/dal";
import { logoutAction } from "@/app/logout/actions";

export default async function DashboardPage() {
  const profile = await requireProfile();

  return (
    <main className="min-h-screen bg-gray-100">
      <header className="flex items-center justify-between border-b bg-white px-6 py-5">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-gray-500">
            MK Cars
          </p>
          <h1 className="text-xl font-semibold text-gray-900">
            Panel de gestión
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {profile.role === "OWNER" && (
            <Link
              href="/dashboard/users"
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium transition hover:bg-gray-100  text-gray-200 bg-gray-700"
            >
              Gestionar usuarios
            </Link>
          )}

          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium transition hover:bg-gray-100  text-gray-200 bg-gray-700"
            >
              Cerrar sesión
            </button>
          </form>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-6 py-10">
        <div className="rounded-2xl border bg-white p-8 shadow-sm">
          <p className="text-sm text-gray-500">Bienvenido/a</p>

          <h2 className="mt-1 text-2xl font-semibold text-gray-900">
            {profile.full_name}
          </h2>

          <p className="mt-3 text-sm text-gray-500">Rol: {profile.role}</p>

          <div className="mt-8 border-t pt-6">
            <h3 className="text-lg font-semibold text-gray-900">
              Sistema de gestión
            </h3>

            <p className="mt-2 text-sm text-gray-500">
              Administrá clientes, vehículos, trabajos, inventario y finanzas.
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Link
                href="/dashboard/clients"
                className="rounded-xl border border-gray-200 p-5 transition hover:border-gray-400 hover:bg-gray-50"
              >
                <h4 className="font-semibold text-gray-900">Clientes</h4>
                <p className="mt-2 text-sm text-gray-500">
                  Consultar y administrar clientes del taller.
                </p>
              </Link>
              <Link
                href="/dashboard/vehicles"
                className="rounded-xl border border-gray-200 p-5 transition hover:border-gray-400 hover:bg-gray-50"
              >
                <h4 className="font-semibold text-gray-900">Vehículos</h4>
                <p className="mt-2 text-sm text-gray-500">
                  Consultar y administrar vehículos del taller.
                </p>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
