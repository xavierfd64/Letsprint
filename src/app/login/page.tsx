import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center bg-secondary/40 p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold">Letsprint</h1>
          <p className="text-sm text-muted-foreground">Printing Business Management System</p>
        </div>
        <LoginForm callbackUrl={callbackUrl ?? "/"} />
        <div className="rounded-md border bg-card p-4 text-xs text-muted-foreground space-y-1">
          <p className="font-medium text-foreground">Demo accounts (see README for password)</p>
          <p>admin@demo.com — Admin</p>
          <p>staff@demo.com — Staff</p>
          <p>production@demo.com — Production</p>
          <p>customer@demo.com — Customer</p>
        </div>
      </div>
    </div>
  );
}
