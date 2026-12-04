import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AppText, Avatar, Chip, FadeInUp, ProductArt, Surface, kindOfCategory, theme, timeAgo, useQuotations, usd } from '@makhzan/mobile-core';
import { Page } from '../components/Page';
import { Segments } from '../components/Segments';
import { Empty, Failed, Loader, QUOTE_LABEL, isClosed, shortName } from '../lib/ui';

type Tab = 'new' | 'quoted' | 'closed';

export default function RequestsScreen() {
  const router = useRouter();
  const q = useQuotations();
  const all = q.data ?? [];
  const [tab, setTab] = useState<Tab>('new');
  const groups = {
    new: all.filter((r) => r.status === 'REQUESTED'),
    quoted: all.filter((r) => r.status === 'QUOTED'),
    closed: all.filter((r) => isClosed(r.status)),
  };
  const list = groups[tab];

  return (
    <Page title="Requests" subtitle="Buyers asking for your price." refresh={{ refreshing: q.isRefetching, onRefresh: () => void q.refetch() }}>
      <Segments value={tab} onChange={setTab} tabs={[{ id: 'new', label: 'New', count: groups.new.length }, { id: 'quoted', label: 'Quoted', count: groups.quoted.length }, { id: 'closed', label: 'Closed' }]} />
      {q.isPending ? <Loader /> : q.isError ? <Failed what="requests" onRetry={() => void q.refetch()} /> : list.length === 0 ? (
        <Empty icon="doc" title="No requests here" message={tab === 'new' ? 'New buyer requests will appear here.' : 'Nothing in this list yet.'} />
      ) : (
        list.map((r, i) => (
          <FadeInUp key={`${tab}-${r.id}`} index={i}>
            <Surface onPress={() => router.push(`/request/${r.id}` as never)} accessibilityLabel={`Request from ${r.buyer.name}`} style={{ gap: 12, padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <ProductArt kind={kindOfCategory(r.product.category)} size={56} />
                <View style={{ flex: 1 }}>
                  <AppText style={{ fontFamily: theme.fonts.display, fontSize: 18, lineHeight: 24 }} numberOfLines={1}>{shortName(r.product.name)}</AppText>
                  <AppText variant="caption" muted>{Number(r.quantity)} MT · {r.incoterm} · need by {r.neededBy}</AppText>
                </View>
                <Chip label={r.status === 'QUOTED' && r.unitPrice ? `${usd(r.unitPrice)}/MT` : QUOTE_LABEL[r.status]} tone={r.status === 'REQUESTED' ? 'gold' : r.status === 'QUOTED' || r.status === 'ACCEPTED' ? 'green' : 'neutral'} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Avatar initials={r.buyer.name.slice(0, 2).toUpperCase()} size={30} gold />
                <AppText variant="caption" style={{ flex: 1 }} numberOfLines={1}>{r.buyer.name}{r.buyer.city ? ` · ${r.buyer.city}` : ''}</AppText>
                <AppText variant="caption" muted>{timeAgo(r.createdAt)}</AppText>
              </View>
            </Surface>
          </FadeInUp>
        ))
      )}
    </Page>
  );
}
