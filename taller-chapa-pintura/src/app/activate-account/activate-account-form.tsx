"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";

import { activateAccountAction } from "./actions";

const initialState = {
  status: "idle" as const,
  message: "",
};

export default function ActivateAccountForm() {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    activateAccountAction,
    initialState,
  );

  useEffect(() => {
    if (state.status === "success") {
      router.replace("/login?activated=1");
      router.refresh();
    }
  }, [state.status, router]);

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <label className="block text-sm font-medium text-gray-700">
        Correo electrónico
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="usuario@ejemplo.com"
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-3 font-normal outline-none focus:border-gray-900"
        />
      </label>

      <label className="block text-sm font-medium text-gray-700">
        Código de activación
        <input
          name="code"
          type="text"
          required
          autoComplete="one-time-code"
          placeholder="XXXX-XXXX-XXXX"
          maxLength={14}
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-3 font-mono font-normal uppercase tracking-widest outline-none focus:border-gray-900"
        />
      </label>

      <label className="block text-sm font-medium text-gray-700">
        Nueva contraseña
        <input
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-3 font-normal outline-none focus:border-gray-900"
        />
      </label>

      <label className="block text-sm font-medium text-gray-700">
        Confirmar contraseña
        <input
          name="confirm_password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-3 font-normal outline-none focus:border-gray-900"
        />
      </label>

      {state.message && (
        <p
          role="status"
          className={`text-sm ${
            state.status === "error" ? "text-red-600" : "text-green-700"
          }`}
        >
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-gray-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Activando cuenta..." : "Activar cuenta"}
      </button>
    </form>
  );
}
