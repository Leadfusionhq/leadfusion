import CampaignSettings from "@/components/admin-dashboard/campaign-control/CampaignSettings";

export default async function CampaignSettingsPage({ params }: { params: Promise<{ campaignKey: string }> }) {
  const { campaignKey } = await params;
  return <CampaignSettings campaignKey={campaignKey} />;
}
