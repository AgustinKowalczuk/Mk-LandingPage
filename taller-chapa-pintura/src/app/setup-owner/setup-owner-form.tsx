"use client";

import { useActionState } from "react";
import { setupOwnerAction, type SetupOwnerState } from "./actions";

const initialState: SetupOwnerState = {
  error: null,
};

export function SetupOwnerForm() {
  const [state, formAction, pending] = useActionState(
    setupOwnerAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-5">
      <div>
        <label htmlFor="fullName" className="mb-2 block text-sm font-medium">
          Nombre completo
        </label>
        <input
          id="fullName"
          name="fullName"
          type="text"
          minLength={2}
          maxLength={100}
          autoComplete="name"
          required
          className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-black"
          placeholder="Nombre y apellido"
        />
      </div>

      {state.error && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-black px-4 py-3 font-medium text-white transition hover:bg-gray-800 disabled:opacity-50"
      >
        {pending ? "Configurando..." : "Configurar propietario"}
      </button>
    </form>
  );
}
