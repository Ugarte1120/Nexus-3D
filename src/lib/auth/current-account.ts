import "server-only";

import { cache } from "react";
import { getPrisma } from "@/db/client";
import { createClient } from "@/lib/supabase/server";

export const getCurrentAccount = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;

  const prisma = getPrisma();
  let profile = await prisma.userProfile.findUnique({ where: { id: data.claims.sub } });
  // Explicit UUID bootstrap, never "first user to sign in wins".
  if (!profile && data.claims.sub === process.env.NEXUS_INITIAL_ADMIN_USER_ID) {
    const { data: verified } = await supabase.auth.getUser();
    const user = verified.user;
    if (user?.id === data.claims.sub && user.email && user.email_confirmed_at) {
      profile = await prisma.$transaction(async tx => {
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(20261104, 1)::text`;
        const existing = await tx.userProfile.findUnique({ where: { id: user.id } });
        if (existing) return existing;
        if (await tx.userProfile.count() !== 0) return null;
        const business = await tx.business.findFirst({ orderBy: { createdAt: "asc" } })
          ?? await tx.business.create({ data: { name: "Nexus 3D" } });
        return tx.userProfile.create({ data: {
          id: user.id, businessId: business.id, email: user.email!.toLowerCase(),
          name: "Administrador", status: "ACTIVE", role: "ADMIN",
        } });
      });
    }
  }
  if (!profile || profile.status !== "ACTIVE" || profile.role !== "ADMIN") return null;
  return { claims: data.claims, profile };
});
