import { UserButton } from "@clerk/nextjs";

export function PortalPlaceholder({ title, email }: { title: string; email: string }) {
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">{title}</h1>
        <UserButton />
      </header>
      <p className="text-muted-foreground">Signed in as {email}.</p>
    </main>
  );
}