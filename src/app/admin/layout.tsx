import { auth } from "@/auth";
import { AdminSidebar } from "@/components/admin/AdminSidebar";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  // /admin/login renders without the admin sidebar shell
  if (!session?.user || session.user.role !== "ADMIN") {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen lg:flex">
      <AdminSidebar userEmail={session.user.email} />
      <main className="flex-1 px-4 py-6 sm:px-8 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
