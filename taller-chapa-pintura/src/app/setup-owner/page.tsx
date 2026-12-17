import { redirect } from "next/navigation";
import { getCurrentUser, getCurrentProfile } from "@/lib/auth/dal";
import { SetupOwnerForm } from "./setup-owner-form";

export default async function SetupOwnerPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const profile = await getCurrentProfile();

  if (profile?.is_active) {
    redirect("/dashboard");
  }

  if (profile && !profile.is_active) {
    redirect("/login?error=account_disabled");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 px-6 py-12">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-gray-500">
          MK Cars
        </p>

        <h1 className="text-3xl font-semibold text-gray-900">
          Configuración inicial
        </h1>

        <p className="mt-3 mb-8 text-sm leading-6 text-gray-500">
          Configurá el propietario principal del sistema. Esta operación
          solamente puede realizarse una vez.
        </p>

        <SetupOwnerForm />
      </section>
    </main>
  );
}
