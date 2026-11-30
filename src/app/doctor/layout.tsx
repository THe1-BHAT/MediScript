import { redirect } from "next/navigation";
import { requireDoctor } from "@/lib/auth-guard";

export default async function DoctorLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const doctor = await requireDoctor();
  if (!doctor) redirect("/login");
  return children;
}
