import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth-utils";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof Error && e.message === "Forbidden") {
      redirect("/poll");
    }
    redirect("/login");
  }

  return <>{children}</>;
}
