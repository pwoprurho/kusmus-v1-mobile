import React, {useState, useEffect} from 'react';
import {View, Text, FlatList, StyleSheet, TouchableOpacity, ActivityIndicator, Linking} from 'react-native';
import {observer} from 'mobx-react';
import * as rssParser from 'react-native-rss-parser';
import LinearGradient from 'react-native-linear-gradient';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {GlassmorphicCard} from '../../components/GlassmorphicCard/GlassmorphicCard';
import {ONYX, VOLT, TEXT, SPACING, RADIUS, GLASS} from '../../theme/colors';

const NEWS_FEEDS = [
  // Global News
  'http://feeds.bbci.co.uk/news/world/rss.xml',
  'https://rss.nytimes.com/services/xml/rss/nyt/World.xml',
  'http://rss.cnn.com/rss/edition_world.rss',
  'https://moxie.foxnews.com/google-publisher/world.xml',
  'https://www.theguardian.com/world/rss',
  'https://www.aljazeera.com/xml/rss/all.xml',
  
  // Local (Nigeria)
  'https://www.arise.tv/feed/',
  'https://www.vanguardngr.com/feed/',
  'https://www.channelstv.com/feed/',
  
  // Niche (Sports & Fashion)
  'https://www.espn.com/espn/rss/news',
  'https://www.vogue.com/feed/rss',
  
  // Tech & Science
  'https://techcrunch.com/feed/',
  'https://news.ycombinator.com/rss',
  'https://www.nasa.gov/rss/dyn/breaking_news.rss'
];

export const NewsScreen: React.FC = observer(() => {
  const insets = useSafeAreaInsets();
  const [feed, setFeed] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFeed();
  }, []);

  const fetchFeed = async () => {
    try {
      setLoading(true);
      let allItems: any[] = [];
      
      const fetchPromises = NEWS_FEEDS.map(async (url) => {
        try {
          const response = await fetch(url);
          const responseData = await response.text();
          const parsed = await rssParser.parse(responseData);
          return parsed.items.map(item => ({
            ...item,
            sourceFeedTitle: parsed.title,
            timestamp: new Date(item.published).getTime()
          }));
        } catch (e) {
          console.warn(`[NewsScreen] Error fetching feed ${url}:`, e);
          return [];
        }
      });

      const results = await Promise.all(fetchPromises);
      for (const result of results) {
        allItems = [...allItems, ...result];
      }

      // Sort by newest first
      allItems.sort((a, b) => b.timestamp - a.timestamp);
      
      setFeed({items: allItems});
    } catch (e) {
      console.warn('[NewsScreen] Error combining feeds', e);
    } finally {
      setLoading(false);
    }
  };

  const openLink = (url: string) => {
    Linking.openURL(url).catch(() => {});
  };

  const renderItem = ({item}: {item: any}) => (
    <GlassmorphicCard style={styles.card}>
      <TouchableOpacity onPress={() => openLink(item.links[0]?.url)} activeOpacity={0.8}>
        <Text style={styles.sourceLabel}>{item.sourceFeedTitle || 'News Source'}</Text>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.date}>{item.published}</Text>
        <Text style={styles.description} numberOfLines={3}>
          {item.description}
        </Text>
      </TouchableOpacity>
    </GlassmorphicCard>
  );

  return (
    <View style={[styles.screen, {paddingTop: insets.top}]}>
      <LinearGradient
        colors={['rgba(57, 255, 20, 0.1)', 'rgba(57, 255, 20, 0)']}
        style={styles.heroGlow}
      />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>GLOBAL NEWS</Text>
        <Text style={styles.headerSubtitle}>LIVE FEED</Text>
      </View>
      
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={VOLT.primary} />
        </View>
      ) : (
        <FlatList
          data={feed?.items || []}
          keyExtractor={(item, index) => item.id || index.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: ONYX.black,
  },
  heroGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 150,
  },
  header: {
    padding: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: 'Inter-ExtraBold',
    color: VOLT.primary,
    letterSpacing: 2,
  },
  headerSubtitle: {
    fontSize: 10,
    fontFamily: 'Inter-Medium',
    color: TEXT.secondary,
    letterSpacing: 2,
  },
  listContent: {
    padding: SPACING.md,
    paddingBottom: SPACING.xxxl,
  },
  card: {
    marginBottom: SPACING.md,
    padding: SPACING.md,
  },
  sourceLabel: {
    fontSize: 9,
    fontFamily: 'Inter-Bold',
    color: '#FF2A6D',
    letterSpacing: 1,
    marginBottom: SPACING.xs,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 16,
    fontFamily: 'Inter-Bold',
    color: TEXT.primary,
    marginBottom: SPACING.xs,
  },
  date: {
    fontSize: 10,
    fontFamily: 'Inter-Medium',
    color: VOLT.tertiary,
    marginBottom: SPACING.sm,
  },
  description: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
    color: TEXT.secondary,
    lineHeight: 20,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
