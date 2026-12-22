import { redirect } from "next/navigation";

// Old preview link: the run view is now the Activity & costs tab.
export default async function CampaignRunPage({ params }: { params: Promise<{ campaignKey: string }> }) {
  const { campaignKey } = await params;
  redirect(`/admin/campaign-control/${campaignKey}?tab=activity`);
}
