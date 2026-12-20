"use client";

import { useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RootState } from "@/redux/store";
import UploadWizard from "@/components/list-upload/UploadWizard";
import UploadLogs from "@/components/list-upload/UploadLogs";
import Sidebar from "@/components/Layout/Sidebar/Sidebar";
import MainPanel from '@/components/Layout/Dashboard/MainPanel/MainPanel';
import FloatingChatWidget from '@/components/chat/FloatingChatWidget'; 

export default function CSVImportPage() {
  const router = useRouter();
  const { user } = useSelector((state: RootState) => state.auth);
  const { collapsed } = useSelector((state: RootState) => state.theme);
  const role = user?.role;
  const [historyKey, setHistoryKey] = useState(0);

  useEffect(() => {
    if (!user) {
      router.replace("/login");
    } else if (role !== "ADMIN") {
      router.replace("/dashboard");
    }
  }, [user, role, router]);

  if (!user || role !== "ADMIN") {
    return null;
  }

  return (
    <div className="layout_admin flex">
      <Sidebar />
      <div
        className={`relative transition-all duration-300 z-9 w-full 
          ${collapsed ? "lg:ml-[6%] lg:w-[94%]" : "lg:ml-[17%] lg:w-[83%]"}`}
      >
        <MainPanel />
        <main className="bg-gray-100 w-full min-h-[calc(100vh-97px)] flex items-start justify-center px-6 py-6">
          <div className="w-full max-w-6xl space-y-8">
            <UploadWizard onLoaded={() => setHistoryKey((k) => k + 1)} />
            <UploadLogs refreshKey={historyKey} />
          </div>
        </main>
        <FloatingChatWidget />
      </div>
    </div>
  );
}
