import { redirect } from "next/navigation";
import { getCurrentUser, getCurrentProfile } from "@/lib/auth/dal";
import { LoginForm } from "./login-form";

type LoginPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const user = await getCurrentUser();

  if (user) {
    const profile = await getCurrentProfile();

    if (!profile) {
      redirect("/setup-owner");
    }

    if (profile.is_active) {
      redirect("/dashboard");
    }
  }

  const params = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 px-6 py-12">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
        <div className="mb-8">
          <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-gray-500">
            MK Cars
          </p>
          <h1 className="text-3xl font-semibold text-gray-900">
            Gestión del taller
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Ingresá con tu cuenta para continuar.
          </p>
        </div>

        {params.error === "account_disabled" && (
          <p className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            Tu cuenta se encuentra desactivada. Contactá al administrador.
          </p>
        )}

        <LoginForm />
      </section>
    </main>
  );
}
