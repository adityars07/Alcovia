// ============================================================
// Alcovia — Home Screen (Light Theme Redesign)
// ============================================================

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useAppState } from '../state';

interface HomeScreenProps {
  onNavigate: (screen: string) => void;
}

export function HomeScreen({ onNavigate }: HomeScreenProps) {
  const { stats, clientId, isOnline, syncStatus, sessions } = useAppState();

  const completedToday = sessions.filter((s) => {
    if (s.status !== 'completed') return false;
    const d = new Date(s.completedAt || s.startedAt).toISOString().split('T')[0];
    const today = new Date().toISOString().split('T')[0];
    return d === today;
  }).length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.greeting}>Good {getGreeting()} 👋</Text>
            <Text style={styles.logo}>Alcovia</Text>
          </View>
          <View style={styles.headerRight}>
            <View style={[styles.statusBadge, isOnline ? styles.online : styles.offline]}>
              <View style={[styles.statusDot, { backgroundColor: isOnline ? '#22c55e' : '#ef4444' }]} />
              <Text style={[styles.statusText, { color: isOnline ? '#16a34a' : '#dc2626' }]}>
                {isOnline ? (syncStatus === 'syncing' ? 'Syncing...' : 'Online') : 'Offline'}
              </Text>
            </View>
            <View style={styles.deviceChip}>
              <Text style={styles.deviceText}>{clientId}</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Hero Stats Banner */}
      <View style={styles.heroBanner}>
        <View style={styles.heroContent}>
          <Text style={styles.heroLabel}>Total Coins Earned</Text>
          <View style={styles.heroValueRow}>
            <Text style={styles.heroValue}>{stats.coins}</Text>
            <Text style={styles.heroIcon}>🪙</Text>
          </View>
        </View>
        <View style={styles.heroDivider} />
        <View style={styles.heroContent}>
          <Text style={styles.heroLabel}>Focus Streak</Text>
          <View style={styles.heroValueRow}>
            <Text style={styles.heroValue}>{stats.focusStreak}</Text>
            <Text style={styles.heroIcon}>🔥</Text>
          </View>
        </View>
      </View>

      {/* Stats Cards */}
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <View style={[styles.statIconBg, { backgroundColor: '#FEF3C7' }]}>
            <Text style={styles.statIcon}>⏱️</Text>
          </View>
          <Text style={styles.statValue}>{stats.todayFocusMinutes}</Text>
          <Text style={styles.statLabel}>Minutes Today</Text>
        </View>
        <View style={styles.statCard}>
          <View style={[styles.statIconBg, { backgroundColor: '#DCFCE7' }]}>
            <Text style={styles.statIcon}>✅</Text>
          </View>
          <Text style={styles.statValue}>{completedToday}</Text>
          <Text style={styles.statLabel}>Sessions Today</Text>
        </View>
      </View>

      {/* Navigation Cards */}
      <TouchableOpacity
        style={styles.navCard}
        onPress={() => onNavigate('focus')}
        activeOpacity={0.7}
      >
        <View style={styles.navCardInner}>
          <View style={styles.navIconContainer}>
            <Text style={styles.navIcon}>🧘</Text>
          </View>
          <View style={styles.navTextContainer}>
            <Text style={styles.navTitle}>Focus Session</Text>
            <Text style={styles.navSubtitle}>Start a timed study session and earn rewards</Text>
          </View>
          <View style={styles.navArrowContainer}>
            <Text style={styles.navArrow}>›</Text>
          </View>
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.navCard}
        onPress={() => onNavigate('syllabus')}
        activeOpacity={0.7}
      >
        <View style={styles.navCardInner}>
          <View style={[styles.navIconContainer, { backgroundColor: '#EDE9FE' }]}>
            <Text style={styles.navIcon}>📚</Text>
          </View>
          <View style={styles.navTextContainer}>
            <Text style={styles.navTitle}>Syllabus Progress</Text>
            <Text style={styles.navSubtitle}>Track your study tasks across subjects</Text>
          </View>
          <View style={styles.navArrowContainer}>
            <Text style={styles.navArrow}>›</Text>
          </View>
        </View>
      </TouchableOpacity>

      {/* Recent Sessions */}
      {sessions.length > 0 && (
        <View style={styles.recentSection}>
          <Text style={styles.sectionTitle}>Recent Sessions</Text>
          {sessions
            .sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0))
            .slice(0, 5)
            .map((session) => (
              <View key={session.sessionId} style={styles.sessionItem}>
                <View style={[
                  styles.sessionStatusBadge,
                  {
                    backgroundColor: session.status === 'completed' ? '#DCFCE7'
                      : session.status === 'failed' ? '#FEE2E2' : '#FEF9C3'
                  }
                ]}>
                  <Text style={styles.sessionStatusIcon}>
                    {session.status === 'completed' ? '✓' : session.status === 'failed' ? '✗' : '⏳'}
                  </Text>
                </View>
                <View style={styles.sessionInfo}>
                  <Text style={styles.sessionDuration}>{session.targetDuration} min session</Text>
                  <Text style={styles.sessionTime}>
                    {new Date(session.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
                {session.status === 'completed' && (
                  <View style={styles.coinsBadge}>
                    <Text style={styles.coinsText}>+{session.coinsEarned} 🪙</Text>
                  </View>
                )}
                {session.status === 'failed' && (
                  <View style={styles.failBadge}>
                    <Text style={styles.failText}>{session.failReason === 'give_up' ? 'Gave up' : 'Left app'}</Text>
                  </View>
                )}
              </View>
            ))}
        </View>
      )}

      <View style={{ height: 80 }} />
    </ScrollView>
  );
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FB',
  },
  content: {
    padding: 20,
  },
  header: {
    marginBottom: 20,
    paddingTop: 8,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  greeting: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
    marginBottom: 2,
  },
  logo: {
    fontSize: 30,
    fontWeight: '900',
    color: '#E8445A',
    letterSpacing: -1,
  },
  headerRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 6,
  },
  online: {
    backgroundColor: '#F0FDF4',
  },
  offline: {
    backgroundColor: '#FEF2F2',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  deviceChip: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  deviceText: {
    fontSize: 11,
    color: '#6B7280',
    fontWeight: '600',
  },
  // Hero banner
  heroBanner: {
    backgroundColor: '#E8445A',
    borderRadius: 20,
    padding: 24,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#E8445A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  heroContent: {
    flex: 1,
    alignItems: 'center',
  },
  heroDivider: {
    width: 1,
    height: 48,
    backgroundColor: 'rgba(255,255,255,0.3)',
    marginHorizontal: 16,
  },
  heroLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  heroValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroValue: {
    fontSize: 36,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  heroIcon: {
    fontSize: 24,
  },
  // Stats grid
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  statIconBg: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  statIcon: {
    fontSize: 20,
  },
  statValue: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1F2937',
  },
  statLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
    fontWeight: '600',
  },
  // Nav cards
  navCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  navCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  navIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  navIcon: {
    fontSize: 26,
  },
  navTextContainer: {
    flex: 1,
  },
  navTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1F2937',
  },
  navSubtitle: {
    fontSize: 13,
    color: '#9CA3AF',
    marginTop: 3,
  },
  navArrowContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  navArrow: {
    fontSize: 22,
    color: '#E8445A',
    fontWeight: '700',
    marginTop: -2,
  },
  // Recent sessions
  recentSection: {
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 12,
  },
  sessionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 14,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  sessionStatusBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  sessionStatusIcon: {
    fontSize: 16,
    fontWeight: '800',
  },
  sessionInfo: {
    flex: 1,
  },
  sessionDuration: {
    color: '#1F2937',
    fontWeight: '600',
    fontSize: 15,
  },
  sessionTime: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 2,
  },
  coinsBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  coinsText: {
    color: '#B45309',
    fontWeight: '700',
    fontSize: 13,
  },
  failBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  failText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '600',
  },
});
