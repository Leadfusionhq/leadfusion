import { Metadata } from "next";
import UploadLogs from "@/components/list-upload/UploadLogs";

export const metadata: Metadata = {
  title: 'CSV Logs | Lead Management Platform',
  description: 'Every homeowner list file loaded for texting, with its counts, rejected rows and Pull.',
};

export default function CsvLogsPage() {
  return <UploadLogs />;
}
