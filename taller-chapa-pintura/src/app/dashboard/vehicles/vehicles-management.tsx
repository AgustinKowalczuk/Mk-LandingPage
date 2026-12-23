"use client";

import { useMemo, useState, useActionState } from "react";

import type { WorkshopClient } from "@/lib/workshop/clients";
import type { WorkshopVehicle } from "@/lib/workshop/vehicles";
import {
  createVehicleAction,
  updateVehicleAction,
  toggleVehicleStatusAction,
  type VehicleActionState,
} from "./actions";

const initialState: VehicleActionState = {
  status: "idle",
  message: "",
};

type VehicleFilter = "ALL" | "ACTIVE" | "INACTIVE";

function ActionMessage({ state }: { state: VehicleActionState }) {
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

function VehicleForm({
  vehicle,
  clients,
}: {
  vehicle?: WorkshopVehicle;
  clients: WorkshopClient[];
}) {
  const action = vehicle ? updateVehicleAction : createVehicleAction;
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      {vehicle && <input type="hidden" name="id" value={vehicle.id} />}

      <label className="text-sm font-medium text-gray-700 sm:col-span-2">
        Cliente *
        <select
          name="client_id"
          required
          defaultValue={vehicle?.client_id ?? ""}
          className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-gray-900"
        >
          <option value="" disabled>
            Seleccioná un cliente
          </option>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.full_name} · {client.phone}
            </option>
          ))}
        </select>
        {clients.length === 0 && (
          <span className="mt-1 block text-xs text-red-600">
            No hay clientes activos disponibles.
          </span>
        )}
      </label>

      <label className="text-sm font-medium text-gray-700">
        Patente *
        <input
          name="plate"
          required
          maxLength={20}
          defaultValue={vehicle?.plate ?? ""}
          placeholder="AB123CD"
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-gray-900"
        />
      </label>

      <label className="text-sm font-medium text-gray-700">
        Marca *
        <input
          name="make"
          required
          maxLength={100}
          defaultValue={vehicle?.make ?? ""}
          placeholder="Toyota"
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-gray-900"
        />
      </label>

      <label className="text-sm font-medium text-gray-700">
        Modelo *
        <input
          name="model"
          required
          maxLength={100}
          defaultValue={vehicle?.model ?? ""}
          placeholder="Corolla"
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-gray-900"
        />
      </label>

      <label className="text-sm font-medium text-gray-700">
        Año
        <input
          name="year"
          type="number"
          min={1886}
          max={2100}
          defaultValue={vehicle?.year ?? ""}
          placeholder="2022"
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-gray-900"
        />
      </label>

      <label className="text-sm font-medium text-gray-700">
        Color
        <input
          name="color"
          maxLength={60}
          defaultValue={vehicle?.color ?? ""}
          placeholder="Blanco"
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-gray-900"
        />
      </label>

      <label className="text-sm font-medium text-gray-700">
        Número de chasis (VIN)
        <input
          name="vin"
          maxLength={50}
          defaultValue={vehicle?.vin ?? ""}
          placeholder="Número de identificación"
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-gray-900"
        />
      </label>

      <label className="text-sm font-medium text-gray-700 sm:col-span-2">
        Observaciones
        <textarea
          name="notes"
          rows={3}
          maxLength={2000}
          defaultValue={vehicle?.notes ?? ""}
          placeholder="Información adicional..."
          className="mt-2 w-full resize-y rounded-lg border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-gray-900"
        />
      </label>

      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={pending || clients.length === 0}
          className="rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending
            ? "Guardando..."
            : vehicle
              ? "Guardar cambios"
              : "Registrar vehículo"}
        </button>
        <ActionMessage state={state} />
      </div>
    </form>
  );
}

function VehicleRow({
  vehicle,
  client,
  clients,
  canManage,
}: {
  vehicle: WorkshopVehicle;
  client?: WorkshopClient;
  clients: WorkshopClient[];
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    toggleVehicleStatusAction,
    initialState,
  );

  const editClients =
    client && !client.is_active ? [...clients, client] : clients;

  return (
    <article className="border-t border-gray-100 px-5 py-5 first:border-t-0">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-gray-900">
              {vehicle.make} {vehicle.model}
            </h3>
            <span className="rounded-md bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
              {vehicle.plate}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                vehicle.is_active
                  ? "bg-green-50 text-green-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {vehicle.is_active ? "Activo" : "Inactivo"}
            </span>
          </div>

          <div className="mt-2 space-y-1 text-sm text-gray-500">
            <p>Cliente: {client?.full_name ?? "Cliente no disponible"}</p>
            {vehicle.year && <p>Año: {vehicle.year}</p>}
            {vehicle.color && <p>Color: {vehicle.color}</p>}
            {vehicle.vin && <p>Chasis (VIN): {vehicle.vin}</p>}
            {vehicle.notes && <p>Observaciones: {vehicle.notes}</p>}
          </div>
        </div>

        {canManage && (
          <div className="flex flex-wrap gap-2">
            <form action={formAction}>
              <input type="hidden" name="id" value={vehicle.id} />
              <input
                type="hidden"
                name="is_active"
                value={vehicle.is_active ? "false" : "true"}
              />
              <button
                type="submit"
                disabled={pending}
                className={`rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-50 ${
                  vehicle.is_active
                    ? "border-red-200 text-red-700 hover:bg-red-50"
                    : "border-green-200 text-green-700 hover:bg-green-50"
                }`}
              >
                {pending
                  ? "Procesando..."
                  : vehicle.is_active
                    ? "Desactivar"
                    : "Activar"}
              </button>
            </form>

            <details className="relative">
              <summary className="cursor-pointer list-none rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                Editar
              </summary>
              <div className="mt-3 w-full rounded-xl border border-gray-200 bg-gray-50 p-4 sm:min-w-[420px] lg:absolute lg:right-0 lg:z-10 lg:shadow-lg">
                <h4 className="mb-4 font-semibold text-gray-900">
                  Editar vehículo
                </h4>
                <VehicleForm vehicle={vehicle} clients={editClients} />
              </div>
            </details>
          </div>
        )}
      </div>

      <ActionMessage state={state} />
    </article>
  );
}

export default function VehiclesManagement({
  vehicles,
  clients,
  canManage,
}: {
  vehicles: WorkshopVehicle[];
  clients: WorkshopClient[];
  canManage: boolean;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<VehicleFilter>("ACTIVE");

  const filteredVehicles = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return vehicles.filter((vehicle) => {
      const matchesStatus =
        filter === "ALL" ||
        (filter === "ACTIVE" && vehicle.is_active) ||
        (filter === "INACTIVE" && !vehicle.is_active);

      const client = clients.find((item) => item.id === vehicle.client_id);

      const searchableText = [
        vehicle.plate,
        vehicle.make,
        vehicle.model,
        vehicle.year?.toString() ?? "",
        vehicle.color ?? "",
        client?.full_name ?? "",
        client?.phone ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return matchesStatus && searchableText.includes(normalizedSearch);
    });
  }, [vehicles, clients, filter, search]);

  const activeCount = vehicles.filter((vehicle) => vehicle.is_active).length;
  const activeClients = clients.filter((client) => client.is_active);

  return (
    <div className="space-y-8">
      {canManage && (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">
            Registrar vehículo
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Vinculá el vehículo con un cliente registrado.
          </p>
          <div className="mt-6">
            <VehicleForm clients={activeClients} />
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="space-y-4 border-b border-gray-100 px-5 py-5">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Vehículos registrados
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {vehicles.length}{" "}
              {vehicles.length === 1 ? "vehículo" : "vehículos"} en total ·{" "}
              {activeCount} activos.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por patente, marca, modelo o cliente..."
              className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-gray-900"
            />
            <select
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value as VehicleFilter)
              }
              className="rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-gray-900"
            >
              <option value="ACTIVE">Activos</option>
              <option value="INACTIVE">Inactivos</option>
              <option value="ALL">Todos</option>
            </select>
          </div>
        </div>

        {filteredVehicles.length === 0 ? (
          <p className="px-5 py-8 text-sm text-gray-500">
            {vehicles.length === 0
              ? "Todavía no hay vehículos disponibles."
              : "No se encontraron vehículos con esos filtros."}
          </p>
        ) : (
          filteredVehicles.map((vehicle) => (
            <VehicleRow
              key={vehicle.id}
              vehicle={vehicle}
              client={clients.find((item) => item.id === vehicle.client_id)}
              clients={activeClients}
              canManage={canManage}
            />
          ))
        )}
      </section>
    </div>
  );
}
