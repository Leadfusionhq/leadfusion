import { Metadata } from "next";
import CCOverview from "@/components/campaign-control/CCOverview";

export const metadata: Metadata = {
  title: 'Campaign Control | Lead Management Platform',
  description: 'Texting campaigns: what is on, what is missing, appointments and costs.'
};

export default function CampaignControlPage() {
  return <CCOverview />;
}
