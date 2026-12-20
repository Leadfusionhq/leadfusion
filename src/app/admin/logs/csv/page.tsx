import { redirect } from "next/navigation";

// CSV Logs now lives at the bottom of Tools > Upload CSV.
export default function CsvLogsPage() {
  redirect("/import-csv");
}
