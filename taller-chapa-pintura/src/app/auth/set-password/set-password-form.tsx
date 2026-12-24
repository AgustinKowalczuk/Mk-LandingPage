"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

const supabase = createClient();

export default function SetPasswordForm() {
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function checkInvitation() {
      const { data, error: authError } = await supabase.auth.getUser();

      if (!mounted) return;

      setIsAuthenticated(!authError && Boolean(data.user));
      setIsLoading(false);

      if (authError || !data.user) {
        setError(
          "El enlace de invitación es inválido o venció. Solicitá una nueva invitación al administrador.",
        );
      }
    }

    void checkInvitation();

    return () => {
      mounted = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setIsSubmitting(true);

    const { error: updateError } = await supabase.auth.updateUser({
      password,
    });

    if (updateError) {
      setError("No se pudo guardar la contraseña. Intentá nuevamente.");
      setIsSubmitting(false);
      return;
    }

    const { error: signOutError } = await supabase.auth.signOut();

    if (signOutError) {
      setError(
        "La contraseña se guardó, pero no pudimos cerrar la sesión. Cerrá sesión e ingresá nuevamente.",
      );
      setIsSubmitting(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  if (isLoading) {
    return (
      <p className="text-center text-sm text-gray-600">
        Verificando invitación...
      </p>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-red-600">{error}</p>

        <a
          href="/login"
          className="block text-center text-sm font-semibold text-blue-700 hover:underline"
        >
          Ir al inicio de sesión
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label
          htmlFor="password"
          className="mb-2 block text-sm font-medium text-gray-800"
        >
          Nueva contraseña
        </label>

        <input
          id="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none focus:border-blue-600"
          placeholder="Mínimo 8 caracteres"
        />
      </div>

      <div>
        <label
          htmlFor="confirmPassword"
          className="mb-2 block text-sm font-medium text-gray-800"
        >
          Confirmar contraseña
        </label>

        <input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none focus:border-blue-600"
          placeholder="Repetí tu contraseña"
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting ? "Guardando..." : "Guardar contraseña"}
      </button>
    </form>
  );
}
