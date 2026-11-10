import { getPrisma } from "@/db/client";
import { getCurrentAccount } from "@/lib/auth/current-account";
import { createClient } from "@/lib/supabase/server";

const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const account = await getCurrentAccount();
  if (!account) return new Response(null, { status: 401, headers: privateHeaders });
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return new Response(null, { status: 404, headers: privateHeaders });
  const profile = await getPrisma().userProfile.findFirst({ where: { id, businessId: account.profile.businessId }, select: { avatarPath: true } });
  if (!profile?.avatarPath || !profile.avatarPath.startsWith(`${id}/`)) return new Response(null, { status: 404, headers: privateHeaders });
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("avatars").download(profile.avatarPath);
  if (error || !data) return new Response(null, { status: 404, headers: privateHeaders });
  if (!["image/jpeg", "image/png", "image/webp"].includes(data.type)) return new Response(null, { status: 404, headers: privateHeaders });
  return new Response(await data.arrayBuffer(), { headers: { ...privateHeaders, "Content-Type": data.type } });
}
