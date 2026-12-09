import { Metadata } from "next";
import ArchiveClient from "@/components/admin-dashboard/archive/ArchiveClient";

export const metadata: Metadata = {
  title: 'Archive | Lead Management Platform',
  description: 'Review inactive users and campaigns, archive them, and restore archived ones.'
};

export default function ArchivePage() {
  return <ArchiveClient />;
}
