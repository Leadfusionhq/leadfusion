import { Metadata } from "next";
import CampaignControlOverview from "@/components/admin-dashboard/campaign-control/CampaignControlOverview";

export const metadata: Metadata = {
  title: 'Campaign Control | Lead Management Platform',
  description: 'Preview of the campaign control dashboard (not connected).'
};

export default function CampaignControlPage() {
  return <CampaignControlOverview />;
}
