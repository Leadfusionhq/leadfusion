import { Suspense } from "react";
import CCCampaign from "@/components/campaign-control/CCCampaign";

export default async function CampaignPage({ params }: { params: Promise<{ campaignKey: string }> }) {
  const { campaignKey } = await params;
  return (
    <Suspense fallback={<div className="p-6 text-sm text-gray-500">Loading…</div>}>
      <CCCampaign code={decodeURIComponent(campaignKey)} />
    </Suspense>
  );
}
