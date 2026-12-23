
import Link from "next/link";

import { requireProfile } from "@/lib/auth/dal";
import { getClients } from "@/lib/workshop/clients";
import { getVehicles } from "@/lib/workshop/vehicles";
import VehiclesManagement from "./vehicles-management";

export default async function VehiclesPage() {
  const profile = await requireProfile();

  const [vehicles, clients] = await Promise.all([
    getVehicles(),
    getClients(),
  ]);

  const canManage = ["OWNER", "MANAGER"].includes(profile.role);

  return (
    <main className="min-h-screen bg-gray-700">
      <header className="border-b bg-white px-6 py-5">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-gray-500">
              MK Cars
            </p>
            <h1 className="text-xl font-semibold text-gray-900">
              Gestión de vehículos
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
            Vehículos del taller
          </h2>
          <p className="mt-2 text-sm text-gray-500">
            Consultá y administrá los vehículos vinculados a los clientes.
          </p>
        </div>

        <VehiclesManagement
          vehicles={vehicles}
          clients={clients}
          canManage={canManage}
        />
      </section>
    </main>
  );
}
