import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-8 p-6">
      <h1 className="text-xl font-medium">Iniciar sessió</h1>
      {reason === "idle" && (
        <p className="text-sm text-muted-foreground">
          La sessió s&apos;ha tancat per inactivitat.
        </p>
      )}
      <LoginForm />
    </main>
  );
}
