import ActivateAccountForm from "./activate-account-form";

export default function ActivateAccountPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 px-5 py-12">
      <section className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-widest text-gray-500">
          MK Cars
        </p>

        <h1 className="mt-3 text-2xl font-bold text-gray-900">
          Activar cuenta
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          Ingresá el email registrado por el propietario, tu código de
          activación y elegí una contraseña.
        </p>

        <ActivateAccountForm />
      </section>
    </main>
  );
}