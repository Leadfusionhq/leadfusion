import CampaignRunDetail from "@/components/admin-dashboard/campaign-control/CampaignRunDetail";

export default async function CampaignRunPage({ params }: { params: Promise<{ campaignKey: string }> }) {
  const { campaignKey } = await params;
  return <CampaignRunDetail campaignKey={campaignKey} />;
}
