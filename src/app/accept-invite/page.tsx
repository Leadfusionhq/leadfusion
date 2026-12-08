import { Metadata } from "next";
import { Suspense } from "react";
import AcceptInviteForm from '@/components/auth/AcceptInvite/AcceptInviteForm';

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <AcceptInviteForm />
    </Suspense>
  );
}

export const metadata: Metadata = {
  title: 'Accept Invite | Leadfusion',
  description: 'Finish setting up your Lead Fusion account.'
};
