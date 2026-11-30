import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function requireDoctor() {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  const user = await db.user.findUnique({ where: { id }, select: { id: true, role: true, name: true, email: true, clinicName: true, clinicPhone: true } });
  return user && (user.role === "doctor" || user.role === "admin") ? user : null;
}
