import { SignOutButton } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";

export default function Page() {
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-4 p-6 text-center">
      <h1 className="text-3xl font-bold">Account unavailable</h1>
      <p className="max-w-prose text-muted-foreground">
        We couldn’t open your account. Contact Ticketr support or sign out.
      </p>
      <SignOutButton>
        <Button variant="outline">Sign out</Button>
      </SignOutButton>
    </main>
  );
}