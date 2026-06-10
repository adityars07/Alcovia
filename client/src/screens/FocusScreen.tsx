// ============================================================
// Alcovia — Focus Session Screen (Light Theme Redesign)
// ============================================================

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useAppState } from '../state';

const DURATION_OPTIONS = [
  { label: '1', unit: 'min', value: 1, subtitle: 'Quick test', coins: 2 },
  { label: '25', unit: 'min', value: 25, subtitle: 'Pomodoro', coins: 50 },
  { label: '45', unit: 'min', value: 45, subtitle: 'Standard', coins: 90 },
  { label: '60', unit: 'min', value: 60, subtitle: 'Deep work', coins: 120 },
  { label: '90', unit: 'min', value: 90, subtitle: 'Extended', coins: 180 },
  { label: '120', unit: 'min', value: 120, subtitle: 'Marathon', coins: 240 },
];

const GRACE_PERIOD_MS = 5000;

interface FocusScreenProps {
  onBack: () => void;
}

export function FocusScreen({ onBack }: FocusScreenProps) {
  const {
    activeSession,
    startFocusSession,
    completeFocusSession,
    failFocusSession,
    stats,
  } = useAppState();

  const [selectedDuration, setSelectedDuration] = useState(25);
  const [timeRemainingMs, setTimeRemainingMs] = useState(0);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [showCompletion, setShowCompletion] = useState(false);
  const [completionCoins, setCompletionCoins] = useState(0);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const durationMsRef = useRef<number>(0);
  const hiddenAtRef = useRef<number | null>(null);
  const sessionIdRef = useRef<string | null>(null);

  const handleStart = useCallback(async () => {
    const sessionId = await startFocusSession(selectedDuration);
    setCurrentSessionId(sessionId);
    sessionIdRef.current = sessionId;
    const durationMs = selectedDuration * 60 * 1000;
    durationMsRef.current = durationMs;
    startTimeRef.current = Date.now();
    setTimeRemainingMs(durationMs);
    setIsRunning(true);
  }, [selectedDuration, startFocusSession]);

  useEffect(() => {
    if (!isRunning) return;
    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const remaining = durationMsRef.current - elapsed;
      if (remaining <= 0) {
        setTimeRemainingMs(0);
        setIsRunning(false);
        if (timerRef.current) clearInterval(timerRef.current);
        if (sessionIdRef.current) {
          const coins = selectedDuration * 2;
          setCompletionCoins(coins);
          completeFocusSession(sessionIdRef.current);
          setShowCompletion(true);
        }
      } else {
        setTimeRemainingMs(remaining);
      }
    }, 100);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isRunning, selectedDuration, completeFocusSession]);

  useEffect(() => {
    if (!isRunning) return;
    const handleVisibilityChange = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
      } else {
        if (hiddenAtRef.current) {
          const hiddenDuration = Date.now() - hiddenAtRef.current;
          if (hiddenDuration > GRACE_PERIOD_MS && sessionIdRef.current) {
            setIsRunning(false);
            if (timerRef.current) clearInterval(timerRef.current);
            failFocusSession(sessionIdRef.current, 'app_switch');
            setCurrentSessionId(null);
            sessionIdRef.current = null;
          }
          hiddenAtRef.current = null;
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isRunning, failFocusSession]);

  const handleGiveUp = useCallback(async () => {
    if (sessionIdRef.current) {
      setIsRunning(false);
      if (timerRef.current) clearInterval(timerRef.current);
      await failFocusSession(sessionIdRef.current, 'give_up');
      setCurrentSessionId(null);
      sessionIdRef.current = null;
    }
  }, [failFocusSession]);

  const formatTime = (ms: number) => {
    const totalSec = Math.ceil(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const progress = durationMsRef.current > 0 ? 1 - timeRemainingMs / durationMsRef.current : 0;

  // Completion overlay
  if (showCompletion) {
    return (
      <View style={styles.container}>
        <View style={styles.completionOverlay}>
          <View style={styles.completionBadge}>
            <Text style={styles.completionEmoji}>🎉</Text>
          </View>
          <Text style={styles.completionTitle}>Great job!</Text>
          <Text style={styles.completionDuration}>
            You stayed focused for {selectedDuration} minutes
          </Text>
          <View style={styles.completionReward}>
            <Text style={styles.completionCoinsLabel}>Earned</Text>
            <Text style={styles.completionCoins}>{completionCoins} 🪙</Text>
          </View>
          <View style={styles.completionStatsRow}>
            <View style={styles.completionStatCard}>
              <Text style={styles.completionStatIcon}>🔥</Text>
              <Text style={styles.completionStatValue}>{stats.focusStreak}</Text>
              <Text style={styles.completionStatLabel}>Day Streak</Text>
            </View>
            <View style={styles.completionStatCard}>
              <Text style={styles.completionStatIcon}>⏱️</Text>
              <Text style={styles.completionStatValue}>{stats.todayFocusMinutes}</Text>
              <Text style={styles.completionStatLabel}>Min Today</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.completionButton}
            onPress={() => {
              setShowCompletion(false);
              setCurrentSessionId(null);
              sessionIdRef.current = null;
            }}
          >
            <Text style={styles.completionButtonText}>Back to Home</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Active session view
  if (isRunning) {
    return (
      <View style={styles.container}>
        <View style={styles.timerHeader}>
          <TouchableOpacity style={styles.backButton} onPress={onBack}>
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.timerContainer}>
          <Text style={styles.timerLabel}>Stay focused</Text>
          <Text style={styles.timerSublabel}>Don't leave the app!</Text>

          <View style={styles.timerRing}>
            <Text style={styles.timerText}>{formatTime(timeRemainingMs)}</Text>
            <Text style={styles.timerDuration}>{selectedDuration} min session</Text>
          </View>

          <View style={styles.progressBarContainer}>
            <View style={[styles.progressBar, { width: `${progress * 100}%` }]} />
          </View>
          <Text style={styles.progressText}>{Math.round(progress * 100)}% complete</Text>

          <TouchableOpacity style={styles.giveUpButton} onPress={handleGiveUp}>
            <Text style={styles.giveUpText}>Give Up</Text>
          </TouchableOpacity>

          <View style={styles.warningBanner}>
            <Text style={styles.warningIcon}>⚠️</Text>
            <Text style={styles.warningText}>
              Leaving the app for more than 5 seconds will end your session
            </Text>
          </View>
        </View>
      </View>
    );
  }

  // Duration picker
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.pickerContent}>
      <TouchableOpacity style={styles.backButton} onPress={onBack}>
        <Text style={styles.backText}>← Back</Text>
      </TouchableOpacity>

      <Text style={styles.title}>Focus Session</Text>
      <Text style={styles.subtitle}>Choose your focus duration</Text>

      <View style={styles.durationGrid}>
        {DURATION_OPTIONS.map((opt) => (
          <TouchableOpacity
            key={opt.value}
            style={[
              styles.durationCard,
              selectedDuration === opt.value && styles.durationSelected,
            ]}
            onPress={() => setSelectedDuration(opt.value)}
            activeOpacity={0.7}
          >
            <View style={styles.durationValueRow}>
              <Text style={[
                styles.durationValue,
                selectedDuration === opt.value && styles.durationValueSelected,
              ]}>
                {opt.label}
              </Text>
              <Text style={[
                styles.durationUnit,
                selectedDuration === opt.value && styles.durationUnitSelected,
              ]}>
                {opt.unit}
              </Text>
            </View>
            <Text style={styles.durationSubtitle}>{opt.subtitle}</Text>
            <View style={styles.durationCoinsBadge}>
              <Text style={styles.durationCoins}>+{opt.coins} 🪙</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.startButton} onPress={handleStart} activeOpacity={0.8}>
        <Text style={styles.startButtonText}>
          Start {selectedDuration} min Session
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FB',
  },
  pickerContent: {
    padding: 20,
    paddingBottom: 100,
  },
  backButton: {
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  backText: {
    color: '#E8445A',
    fontSize: 16,
    fontWeight: '600',
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: '#1F2937',
    marginTop: 4,
  },
  subtitle: {
    fontSize: 15,
    color: '#9CA3AF',
    marginTop: 4,
    marginBottom: 24,
    fontWeight: '500',
  },
  durationGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  durationCard: {
    width: '47%',
    padding: 18,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#F3F4F6',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  durationSelected: {
    borderColor: '#E8445A',
    backgroundColor: '#FEF2F2',
  },
  durationValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  durationValue: {
    fontSize: 28,
    fontWeight: '900',
    color: '#1F2937',
  },
  durationValueSelected: {
    color: '#E8445A',
  },
  durationUnit: {
    fontSize: 14,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  durationUnitSelected: {
    color: '#E8445A',
  },
  durationSubtitle: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
    fontWeight: '500',
  },
  durationCoinsBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginTop: 10,
  },
  durationCoins: {
    fontSize: 12,
    color: '#B45309',
    fontWeight: '700',
  },
  startButton: {
    backgroundColor: '#E8445A',
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 24,
    shadowColor: '#E8445A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  // Timer
  timerHeader: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  timerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  timerLabel: {
    fontSize: 24,
    color: '#1F2937',
    fontWeight: '800',
  },
  timerSublabel: {
    fontSize: 14,
    color: '#9CA3AF',
    marginBottom: 32,
    fontWeight: '500',
  },
  timerRing: {
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: '#FFFFFF',
    borderWidth: 6,
    borderColor: '#E8445A',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 32,
    shadowColor: '#E8445A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 6,
  },
  timerText: {
    fontSize: 52,
    fontWeight: '900',
    color: '#1F2937',
    fontVariant: ['tabular-nums'],
  },
  timerDuration: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 4,
    fontWeight: '500',
  },
  progressBarContainer: {
    width: '80%',
    height: 8,
    backgroundColor: '#F3F4F6',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#E8445A',
    borderRadius: 4,
  },
  progressText: {
    color: '#9CA3AF',
    fontSize: 13,
    marginBottom: 36,
    fontWeight: '500',
  },
  giveUpButton: {
    paddingVertical: 14,
    paddingHorizontal: 40,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  giveUpText: {
    color: '#DC2626',
    fontSize: 16,
    fontWeight: '700',
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 28,
    gap: 8,
    maxWidth: 360,
  },
  warningIcon: {
    fontSize: 16,
  },
  warningText: {
    color: '#92400E',
    fontSize: 12,
    fontWeight: '500',
    flex: 1,
  },
  // Completion
  completionOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  completionBadge: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  completionEmoji: {
    fontSize: 44,
  },
  completionTitle: {
    fontSize: 32,
    fontWeight: '900',
    color: '#1F2937',
    marginBottom: 8,
  },
  completionDuration: {
    fontSize: 16,
    color: '#6B7280',
    marginBottom: 28,
    fontWeight: '500',
  },
  completionReward: {
    backgroundColor: '#FEF3C7',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  completionCoinsLabel: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '600',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  completionCoins: {
    fontSize: 32,
    fontWeight: '900',
    color: '#B45309',
  },
  completionStatsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 32,
  },
  completionStatCard: {
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 14,
    alignItems: 'center',
    minWidth: 110,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  completionStatIcon: {
    fontSize: 20,
    marginBottom: 6,
  },
  completionStatValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#1F2937',
  },
  completionStatLabel: {
    fontSize: 11,
    color: '#9CA3AF',
    fontWeight: '600',
    marginTop: 4,
  },
  completionButton: {
    backgroundColor: '#E8445A',
    paddingVertical: 16,
    paddingHorizontal: 48,
    borderRadius: 14,
    shadowColor: '#E8445A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  completionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
