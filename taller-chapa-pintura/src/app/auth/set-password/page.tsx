import SetPasswordForm from "./set-password-form";

export default function SetPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-950 px-4 py-12">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-xl">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-gray-900">
            Bienvenido a MK Cars
          </h1>

          <p className="mt-2 text-sm text-gray-600">
            Tu invitación fue aceptada. Ahora configurá tu contraseña
            para acceder a la aplicación.
          </p>
        </div>

        <SetPasswordForm />
      </div>
    </main>
  );
}