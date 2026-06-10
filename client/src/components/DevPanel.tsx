// ============================================================
// Alcovia — Dev Panel Component (Light Theme Redesign)
// ============================================================

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useAppState } from '../state';

export function DevPanel() {
  const {
    clientId, studentId, isOnline, syncStatus, lastSyncTime,
    stats, sessions, tasks, operations, notifications,
    setOnline, syncNow, refreshState, clearData, fetchNotifications,
  } = useAppState();

  const [isExpanded, setIsExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<'state' | 'ops' | 'notifs'>('state');

  if (!isExpanded) {
    return (
      <TouchableOpacity
        style={styles.collapsedPanel}
        onPress={() => setIsExpanded(true)}
        activeOpacity={0.8}
      >
        <Text style={styles.collapsedIcon}>🛠</Text>
        <Text style={styles.collapsedText}>Dev Panel</Text>
        <View style={styles.collapsedChip}>
          <Text style={styles.collapsedChipText}>{clientId}</Text>
        </View>
        <View style={[styles.collapsedDot, { backgroundColor: isOnline ? '#22c55e' : '#ef4444' }]} />
        <Text style={styles.collapsedStatus}>{syncStatus}</Text>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>🛠 Dev Panel</Text>
          <View style={styles.headerChip}>
            <Text style={styles.headerChipText}>{clientId}</Text>
          </View>
        </View>
        <TouchableOpacity onPress={() => setIsExpanded(false)} style={styles.closeBtn}>
          <Text style={styles.closeBtnText}>✕</Text>
        </TouchableOpacity>
      </View>

      {/* Status row */}
      <View style={styles.statusRow}>
        <View style={[styles.statusIndicator, {
          backgroundColor: isOnline ? '#F0FDF4' : '#FEF2F2',
          borderColor: isOnline ? '#BBF7D0' : '#FECACA',
        }]}>
          <View style={[styles.statusDotLarge, { backgroundColor: isOnline ? '#22c55e' : '#ef4444' }]} />
          <Text style={[styles.statusLabel, { color: isOnline ? '#16A34A' : '#DC2626' }]}>
            {isOnline ? 'Online' : 'Offline'} ({syncStatus})
          </Text>
        </View>
      </View>

      {/* Buttons */}
      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={[styles.btn, isOnline ? styles.btnDanger : styles.btnSuccess]}
          onPress={() => setOnline(!isOnline)}
        >
          <Text style={styles.btnText}>{isOnline ? '🔌 Go Offline' : '📡 Go Online'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, styles.btnPrimary, !isOnline && { opacity: 0.4 }]}
          onPress={syncNow}
          disabled={!isOnline}
        >
          <Text style={styles.btnText}>🔄 Sync</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, styles.btnDefault]} onPress={refreshState}>
          <Text style={styles.btnText}>♻️ Refresh</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.btn, styles.btnDanger]} onPress={clearData}>
          <Text style={styles.btnText}>🗑 Clear</Text>
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        {(['state', 'ops', 'notifs'] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.activeTab]}
            onPress={() => { setActiveTab(tab); if (tab === 'notifs') fetchNotifications(); }}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
              {tab === 'state' ? '📊 State' : tab === 'ops' ? `📝 Ops (${operations.length})` : `🔔 Notifs (${notifications.length})`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.tabContent} nestedScrollEnabled>
        {activeTab === 'state' && (
          <View>
            <View style={styles.statsRow}>
              <View style={styles.miniStat}>
                <Text style={styles.miniStatIcon}>🪙</Text>
                <Text style={styles.miniStatValue}>{stats.coins}</Text>
              </View>
              <View style={styles.miniStat}>
                <Text style={styles.miniStatIcon}>🔥</Text>
                <Text style={styles.miniStatValue}>{stats.focusStreak}</Text>
              </View>
              <View style={styles.miniStat}>
                <Text style={styles.miniStatIcon}>⏱</Text>
                <Text style={styles.miniStatValue}>{stats.todayFocusMinutes}m</Text>
              </View>
            </View>

            <Text style={styles.sectionLabel}>Sessions ({sessions.length})</Text>
            {sessions.slice(-5).reverse().map((s) => (
              <View key={s.sessionId} style={styles.logItem}>
                <Text style={styles.logText}>
                  {s.status === 'completed' ? '✅' : s.status === 'failed' ? '❌' : '⏳'}{' '}
                  {s.targetDuration}min • {s.status}{s.failReason ? ` (${s.failReason})` : ''}
                  {s.coinsEarned ? ` +${s.coinsEarned}🪙` : ''}
                </Text>
                <Text style={styles.logMeta}>{s.sessionId.slice(0, 8)}...</Text>
              </View>
            ))}

            <Text style={styles.sectionLabel}>Tasks Modified</Text>
            {Array.from(tasks.values()).filter((t) => !t.isDeleted).map((t) => (
              <View key={t.taskId} style={styles.logItem}>
                <Text style={styles.logText}>
                  {t.status === 'done' ? '✓' : t.status === 'in_progress' ? '◐' : '○'} {t.title} → {t.status}
                </Text>
              </View>
            ))}
          </View>
        )}

        {activeTab === 'ops' && (
          <View>
            {operations.sort((a, b) => b.hlc.ts - a.hlc.ts).slice(0, 30).map((op) => (
              <View key={op.opId} style={styles.logItem}>
                <Text style={styles.logText}>{op.type} • {op.entityId.slice(0, 8)}...</Text>
                <Text style={styles.logMeta}>
                  from: {op.clientId} • seq: {op.serverSeq ?? 'unsynced'} • {new Date(op.hlc.ts).toLocaleTimeString()}
                </Text>
              </View>
            ))}
            {operations.length === 0 && <Text style={styles.emptyText}>No operations yet</Text>}
          </View>
        )}

        {activeTab === 'notifs' && (
          <View>
            {notifications.length === 0 && <Text style={styles.emptyText}>No notifications yet. Complete a focus session and sync.</Text>}
            {notifications.sort((a, b) => b.sentAt - a.sentAt).map((n) => (
              <View key={n.id} style={styles.notifItem}>
                <Text style={styles.notifMessage}>{n.message}</Text>
                <Text style={styles.logMeta}>
                  Session: {n.sessionId.slice(0, 8)}... • {new Date(n.sentAt).toLocaleTimeString()}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {lastSyncTime && (
        <Text style={styles.lastSync}>Last sync: {new Date(lastSyncTime).toLocaleTimeString()}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  collapsedPanel: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#FFFFFF',
    paddingVertical: 10, paddingHorizontal: 16,
    borderTopWidth: 1, borderTopColor: '#E5E7EB',
    flexDirection: 'row', alignItems: 'center', gap: 8,
    shadowColor: '#000', shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.04, shadowRadius: 4, elevation: 4,
  },
  collapsedIcon: { fontSize: 14 },
  collapsedText: { color: '#6B7280', fontSize: 12, fontWeight: '600' },
  collapsedChip: {
    backgroundColor: '#F3F4F6', paddingHorizontal: 8,
    paddingVertical: 2, borderRadius: 8,
  },
  collapsedChipText: { color: '#6B7280', fontSize: 11, fontWeight: '600' },
  collapsedDot: { width: 7, height: 7, borderRadius: 4 },
  collapsedStatus: { color: '#9CA3AF', fontSize: 11, fontWeight: '500' },
  panel: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: '#FFFFFF', maxHeight: '55%',
    borderTopWidth: 2, borderTopColor: '#E8445A',
    shadowColor: '#000', shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1, shadowRadius: 12, elevation: 10,
  },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { color: '#1F2937', fontSize: 15, fontWeight: '700' },
  headerChip: { backgroundColor: '#FEF2F2', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  headerChipText: { color: '#E8445A', fontSize: 11, fontWeight: '700' },
  closeBtn: { padding: 6 },
  closeBtnText: { color: '#9CA3AF', fontSize: 18 },
  statusRow: { paddingHorizontal: 16, paddingVertical: 8 },
  statusIndicator: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10,
    borderWidth: 1, alignSelf: 'flex-start',
  },
  statusDotLarge: { width: 8, height: 8, borderRadius: 4 },
  statusLabel: { fontSize: 13, fontWeight: '700' },
  buttonRow: {
    flexDirection: 'row', paddingHorizontal: 12, paddingBottom: 8,
    gap: 6, flexWrap: 'wrap',
  },
  btn: {
    paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1,
  },
  btnPrimary: { borderColor: '#93C5FD', backgroundColor: '#EFF6FF' },
  btnSuccess: { borderColor: '#86EFAC', backgroundColor: '#F0FDF4' },
  btnDanger: { borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' },
  btnDefault: { borderColor: '#D1D5DB', backgroundColor: '#F9FAFB' },
  btnText: { color: '#374151', fontSize: 12, fontWeight: '600' },
  tabRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  tab: { flex: 1, paddingVertical: 8, alignItems: 'center' },
  activeTab: { borderBottomWidth: 2, borderBottomColor: '#E8445A' },
  tabText: { color: '#9CA3AF', fontSize: 12, fontWeight: '600' },
  activeTabText: { color: '#E8445A' },
  tabContent: { flex: 1, padding: 12 },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 10 },
  miniStat: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#F9FAFB', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
  },
  miniStatIcon: { fontSize: 14 },
  miniStatValue: { fontSize: 14, fontWeight: '700', color: '#1F2937' },
  sectionLabel: {
    fontSize: 11, fontWeight: '700', color: '#9CA3AF', textTransform: 'uppercase',
    letterSpacing: 0.5, marginTop: 10, marginBottom: 6,
  },
  logItem: { backgroundColor: '#F9FAFB', padding: 8, borderRadius: 8, marginBottom: 4 },
  logText: { color: '#374151', fontSize: 12 },
  logMeta: { color: '#9CA3AF', fontSize: 10, marginTop: 2 },
  notifItem: {
    backgroundColor: '#FEF2F2', padding: 10, borderRadius: 10,
    marginBottom: 6, borderWidth: 1, borderColor: '#FEE2E2',
  },
  notifMessage: { color: '#374151', fontSize: 13, fontWeight: '500' },
  emptyText: { color: '#9CA3AF', fontSize: 13, textAlign: 'center', paddingVertical: 20 },
  lastSync: { color: '#9CA3AF', fontSize: 10, textAlign: 'center', paddingVertical: 6 },
});
