'use client';

// Google / Calendly send the buyer back here after "Connect" on a campaign's Booking Calendar.
// Sends them to that campaign's edit page (admin or buyer side), Delivery step, with the result.
import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';

function Back() {
  const router = useRouter();
  const q = useSearchParams();
  const role = useSelector((s: RootState) => s.auth.user?.role);
  useEffect(() => {
    const id = q.get('campaign') || '';
    const rest = new URLSearchParams({ calendar: q.get('calendar') || '', ...(q.get('message') ? { message: q.get('message') as string } : {}), tab: 'delivery' }).toString();
    const admin = String(role || '').toUpperCase() === 'ADMIN';
    if (!id) { router.replace(admin ? '/admin/campaigns' : '/dashboard/campaigns'); return; }
    router.replace(`${admin ? '/admin' : '/dashboard'}/campaigns/${id}/edit?${rest}`);
  }, [q, role, router]);
  return <p style={{ padding: 24 }}>Returning to your campaign…</p>;
}

export default function CalendarConnectedPage() {
  return <Suspense fallback={<p style={{ padding: 24 }}>Returning to your campaign…</p>}><Back /></Suspense>;
}
