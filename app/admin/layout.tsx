import { UserButton } from "@clerk/nextjs";
import { AdminNav } from "@/components/admin/nav";
import { requireRole } from "@/lib/auth";

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRole("ADMIN");
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <aside className="bg-[#2b1220] text-white md:sticky md:top-0 md:h-dvh md:overflow-y-auto">
        <div className="flex items-center justify-between p-5 pb-2">
          <strong className="font-display text-2xl">Ticketr</strong>
          <UserButton />
        </div>
        <AdminNav />
      </aside>
      <div className="min-w-0 md:p-4">{children}</div>
    </div>
  );
}
