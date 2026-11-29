import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radius } from '@/theme';
import { Button, Chip, Row, Screen, SectionHeader, T, Tag, toast } from '@/components/ui';
import { Icon } from '@/components/Icon';
import { Photo } from '@/components/Photo';
import { SearchBar, TopBar } from '@/components/shop';
import { POSTS } from '@/data/mock';
import { useApp } from '@/store/useApp';

const FILTERS = ['Trending', 'Top Designers', 'Bridal', 'Party Wear', 'Custom'];

export default function Community() {
  const [f, setF] = useState('Trending');
  const [following, setFollowing] = useState(false);
  const [liked, setLiked] = useState<string[]>([]);
  const start = useApp((s) => s.startTryOn);
  const left = POSTS.filter((_, i) => i % 2 === 0);
  const right = POSTS.filter((_, i) => i % 2 === 1);

  const Post = ({ p }: { p: (typeof POSTS)[number] }) => (
    <Pressable
      style={st.post}
      onPress={() => {
        if (p.kind === 'AI Try-On') { start({ mode: 'normal', productId: 'p5' }); router.push('/tryon/upload'); }
        else router.push('/studio/drape');
      }}
    >
      <Photo src={p.image} label={p.title} style={{ height: p.tall ? 240 : 180 }}>
        <Tag label={p.kind} icon={p.kind === 'AI Try-On' ? 'checkroom' : 'auto_awesome'} color="#fff" bg="rgba(0,0,0,0.55)" style={{ position: 'absolute', left: 8, top: 8 }} />
        <Pressable onPress={() => setLiked((l) => (l.includes(p.id) ? l.filter((x) => x !== p.id) : [...l, p.id]))} style={st.like}>
          <Icon name={liked.includes(p.id) ? 'favorite' : 'favorite_border'} size={16} color={liked.includes(p.id) ? colors.maroon : colors.onSurface} />
        </Pressable>
      </Photo>
      <View style={{ padding: 10 }}>
        <T v="titleSm" numberOfLines={1}>{p.title}</T>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="bodySm" color={colors.onSurfaceVariant}>{p.user}</T>
          <Row gap={3}>
            <Icon name="favorite" size={12} color={colors.maroon} />
            <T v="labelSm" color={colors.onSurfaceVariant}>{p.likes}</T>
          </Row>
        </Row>
      </View>
    </Pressable>
  );

  return (
    <Screen header={<TopBar title="Community" />}>
      <SearchBar placeholder="Search designers, looks, fabrics..." />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 14 }}>
        {FILTERS.map((x) => <Chip key={x} label={x} active={f === x} onPress={() => setF(x)} />)}
      </ScrollView>

      <View style={st.creator}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Tag label="Featured Creator of the Week" icon="workspace_premium" color={colors.secondary} bg={colors.goldSoft} />
          <T v="labelLg" color={colors.secondary}>4.9 ★</T>
        </Row>
        <Row gap={12} style={{ marginTop: 12 }}>
          <Photo src="creator-ananya" icon="person" rounded={30} style={{ width: 60, height: 60 }} />
          <View style={{ flex: 1 }}>
            <T v="titleLg">Studio Ananya Atelier</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>@ananya_atelier • Mumbai</T>
            <T v="bodySm" color={colors.onSurfaceVariant}>Handwoven Banarasi & AI-draped bridal silhouettes</T>
          </View>
        </Row>
        <Button title={following ? 'Following' : 'Follow'} icon={following ? 'check' : 'person_add'} kind={following ? 'outline' : 'primary'} small style={{ marginTop: 12 }} onPress={() => { setFollowing(!following); toast(following ? 'Unfollowed' : 'Following Ananya Atelier'); }} />
      </View>

      <SectionHeader title="Explore Designs" sub="6 inspirations" />
      <Row gap={12} style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 12 }}>{left.map((p) => <Post key={p.id} p={p} />)}</View>
        <View style={{ flex: 1, gap: 12 }}>{right.map((p) => <Post key={p.id} p={p} />)}</View>
      </Row>
    </Screen>
  );
}

const st = StyleSheet.create({
  creator: { backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, padding: 14 },
  post: { backgroundColor: '#fff', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.ghost, overflow: 'hidden' },
  like: { position: 'absolute', right: 8, top: 8, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' },
});
