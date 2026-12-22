"use client";

import { useMemo, useState, useActionState } from "react";

import type { WorkshopClient } from "@/lib/workshop/clients";
import {
  createClientAction,
  updateClientAction,
  toggleClientStatusAction,
  type ClientActionState,
} from "./actions";

const initialState: ClientActionState = {
  status: "idle",
  message: "",
};

type ClientFilter = "ALL" | "ACTIVE" | "INACTIVE";

function ActionMessage({ state }: { state: ClientActionState }) {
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

function ClientForm({ client }: { client?: WorkshopClient }) {
  const action = client ? updateClientAction : createClientAction;
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      {client && <input type="hidden" name="id" value={client.id} />}

      <label className="text-sm font-medium text-gray-700">
        Nombre completo *
        <input
          name="full_name"
          type="text"
          required
          maxLength={150}
          defaultValue={client?.full_name ?? ""}
          placeholder="Nombre y apellido"
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-gray-900"
        />
      </label>

      <label className="text-sm font-medium text-gray-700">
        Teléfono *
        <input
          name="phone"
          type="tel"
          required
          maxLength={50}
          defaultValue={client?.phone ?? ""}
          placeholder="Número de teléfono"
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-gray-900"
        />
      </label>

      <label className="text-sm font-medium text-gray-700">
        Correo electrónico
        <input
          name="email"
          type="email"
          defaultValue={client?.email ?? ""}
          placeholder="cliente@ejemplo.com"
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-gray-900"
        />
      </label>

      <label className="text-sm font-medium text-gray-700">
        DNI / CUIT
        <input
          name="document_number"
          type="text"
          maxLength={30}
          defaultValue={client?.document_number ?? ""}
          placeholder="Documento"
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-gray-900"
        />
      </label>

      <label className="text-sm font-medium text-gray-700 sm:col-span-2">
        Dirección
        <input
          name="address"
          type="text"
          maxLength={250}
          defaultValue={client?.address ?? ""}
          placeholder="Dirección del cliente"
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-gray-900"
        />
      </label>

      <label className="text-sm font-medium text-gray-700 sm:col-span-2">
        Observaciones
        <textarea
          name="notes"
          rows={3}
          maxLength={2000}
          defaultValue={client?.notes ?? ""}
          placeholder="Información adicional..."
          className="mt-2 w-full resize-y rounded-lg border border-gray-300 px-3 py-2.5 font-normal outline-none focus:border-gray-900"
        />
      </label>

      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending
            ? "Guardando..."
            : client
              ? "Guardar cambios"
              : "Crear cliente"}
        </button>

        <ActionMessage state={state} />
      </div>
    </form>
  );
}

function ClientRow({
  client,
  canManage,
}: {
  client: WorkshopClient;
  canManage: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    toggleClientStatusAction,
    initialState,
  );

  return (
    <article className="border-t border-gray-100 px-5 py-5 first:border-t-0">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-gray-900">{client.full_name}</h3>

            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                client.is_active
                  ? "bg-green-50 text-green-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {client.is_active ? "Activo" : "Inactivo"}
            </span>
          </div>

          <div className="mt-2 space-y-1 text-sm text-gray-500">
            <p>Teléfono: {client.phone}</p>
            {client.email && <p>Email: {client.email}</p>}
            {client.document_number && (
              <p>Documento: {client.document_number}</p>
            )}
            {client.address && <p>Dirección: {client.address}</p>}
            {client.notes && <p>Observaciones: {client.notes}</p>}
          </div>
        </div>

        {canManage && (
          <div className="flex flex-wrap gap-2">
            <form action={formAction}>
              <input type="hidden" name="id" value={client.id} />
              <input
                type="hidden"
                name="is_active"
                value={client.is_active ? "false" : "true"}
              />

              <button
                type="submit"
                disabled={pending}
                className={`rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-50 ${
                  client.is_active
                    ? "border-red-200 text-red-700 hover:bg-red-50"
                    : "border-green-200 text-green-700 hover:bg-green-50"
                }`}
              >
                {pending
                  ? "Procesando..."
                  : client.is_active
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
                  Editar cliente
                </h4>
                <ClientForm client={client} />
              </div>
            </details>
          </div>
        )}
      </div>

      <ActionMessage state={state} />
    </article>
  );
}

export default function ClientsManagement({
  clients,
  canManage,
}: {
  clients: WorkshopClient[];
  canManage: boolean;
}) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ClientFilter>("ACTIVE");

  const filteredClients = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return clients.filter((client) => {
      const matchesStatus =
        filter === "ALL" ||
        (filter === "ACTIVE" && client.is_active) ||
        (filter === "INACTIVE" && !client.is_active);

      const searchableText = [
        client.full_name,
        client.phone,
        client.email ?? "",
        client.document_number ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return matchesStatus && searchableText.includes(normalizedSearch);
    });
  }, [clients, filter, search]);

  const activeCount = clients.filter((client) => client.is_active).length;

  return (
    <div className="space-y-8">
      {canManage && (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">
            Registrar cliente
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Completá los datos para incorporar un cliente al taller.
          </p>

          <div className="mt-6">
            <ClientForm />
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="space-y-4 border-b border-gray-100 px-5 py-5">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Clientes registrados
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {clients.length} {clients.length === 1 ? "cliente" : "clientes"}{" "}
              en total · {activeCount} activos.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre, teléfono, email o documento..."
              className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-gray-900"
            />

            <select
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value as ClientFilter)
              }
              className="rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-gray-900"
            >
              <option value="ACTIVE">Activos</option>
              <option value="INACTIVE">Inactivos</option>
              <option value="ALL">Todos</option>
            </select>
          </div>
        </div>

        {filteredClients.length === 0 ? (
          <p className="px-5 py-8 text-sm text-gray-500">
            {clients.length === 0
              ? "Todavía no hay clientes disponibles."
              : "No se encontraron clientes con esos filtros."}
          </p>
        ) : (
          filteredClients.map((client) => (
            <ClientRow key={client.id} client={client} canManage={canManage} />
          ))
        )}
      </section>
    </div>
  );
}
