import "server-only";

import { unstable_cache } from "next/cache";
import { redirect } from "next/navigation";
import { getPrisma } from "./client";

export const PRIMARY_BUSINESS_CACHE_TAG = "primary-business";

const getCachedPrimaryBusiness = unstable_cache(
  async () => {
    const business = await getPrisma().business.findFirst({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        currencyCode: true,
        locale: true,
        timezone: true,
        electricityRate: true,
        laborHourlyCost: true,
        defaultMarginBasisPoints: true,
      },
    });

    if (!business) return null;

    return {
      ...business,
      electricityRate: business.electricityRate.toString(),
      laborHourlyCost: business.laborHourlyCost.toString(),
    };
  },
  [PRIMARY_BUSINESS_CACHE_TAG],
  {
    revalidate: 3600,
    tags: [PRIMARY_BUSINESS_CACHE_TAG],
  },
);

export async function getPrimaryBusiness() {
  return getCachedPrimaryBusiness();
}

export async function requirePrimaryBusiness() {
  const business = await getPrimaryBusiness();
  if (!business) {
    redirect("/configuracion?setup=required");
  }
  return business;
}
