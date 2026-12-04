import { Panel } from '@makhzan/ui';
import type { Metadata } from 'next';
import { PageHeader } from '@/components/dashboard';
import { AnnouncementForm } from '@/components/forms/AnnouncementForm';

export const metadata: Metadata = { title: 'Announcements' };

export default function AnnouncementsPage() {
  return (
    <>
      <PageHeader
        title="Announcements"
        description="Send a notification to every buyer, every supplier, or the whole platform. It appears in their app straight away."
      />
      <Panel title="New announcement">
        <AnnouncementForm />
      </Panel>
    </>
  );
}
