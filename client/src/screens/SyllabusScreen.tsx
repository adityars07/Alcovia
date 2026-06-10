// ============================================================
// Alcovia — Syllabus Progress Screen (Light Theme Redesign)
// ============================================================

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useAppState } from '../state';
import { SYLLABUS } from '../syllabus';
import { TaskStatus } from '../types';

interface SyllabusScreenProps {
  onBack: () => void;
}

const STATUS_CONFIG: Record<TaskStatus, { label: string; color: string; bg: string; icon: string }> = {
  not_started: { label: 'Not Started', color: '#9CA3AF', bg: '#F3F4F6', icon: '○' },
  in_progress: { label: 'In Progress', color: '#D97706', bg: '#FEF3C7', icon: '◐' },
  done: { label: 'Done', color: '#16A34A', bg: '#DCFCE7', icon: '✓' },
};

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  not_started: 'in_progress',
  in_progress: 'done',
  done: 'not_started',
};

const SUBJECT_COLORS: Record<string, { accent: string; bg: string; light: string }> = {
  math: { accent: '#E8445A', bg: '#FEF2F2', light: '#FEE2E2' },
  science: { accent: '#2563EB', bg: '#EFF6FF', light: '#DBEAFE' },
  english: { accent: '#7C3AED', bg: '#F5F3FF', light: '#EDE9FE' },
};

export function SyllabusScreen({ onBack }: SyllabusScreenProps) {
  const { tasks, changeTaskStatus } = useAppState();
  const [expandedSubject, setExpandedSubject] = useState<string | null>(null);
  const [expandedChapter, setExpandedChapter] = useState<string | null>(null);

  const getTaskStatus = (taskId: string): TaskStatus => {
    return tasks.get(taskId)?.status || 'not_started';
  };

  const getChapterProgress = (chapterId: string): { done: number; total: number } => {
    const chapter = SYLLABUS.flatMap((s) => s.chapters).find((c) => c.chapterId === chapterId);
    if (!chapter) return { done: 0, total: 0 };
    const done = chapter.tasks.filter((t) => getTaskStatus(t.taskId) === 'done').length;
    return { done, total: chapter.tasks.length };
  };

  const getSubjectProgress = (subjectId: string): { done: number; total: number } => {
    const subject = SYLLABUS.find((s) => s.subjectId === subjectId);
    if (!subject) return { done: 0, total: 0 };
    let totalDone = 0, totalTasks = 0;
    for (const ch of subject.chapters) {
      const { done, total } = getChapterProgress(ch.chapterId);
      totalDone += done;
      totalTasks += total;
    }
    return { done: totalDone, total: totalTasks };
  };

  const handleTaskPress = (taskId: string, subjectId: string, chapterId: string, title: string) => {
    const newStatus = NEXT_STATUS[getTaskStatus(taskId)];
    changeTaskStatus(taskId, subjectId, chapterId, title, newStatus);
  };

  // Overall progress
  let totalDone = 0, totalAll = 0;
  SYLLABUS.forEach((s) => {
    const p = getSubjectProgress(s.subjectId);
    totalDone += p.done;
    totalAll += p.total;
  });
  const overallPercent = totalAll > 0 ? Math.round((totalDone / totalAll) * 100) : 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <TouchableOpacity style={styles.backButton} onPress={onBack}>
        <Text style={styles.backText}>← Back</Text>
      </TouchableOpacity>

      <Text style={styles.title}>Syllabus Progress</Text>
      <Text style={styles.subtitle}>Tap a task to change its status</Text>

      {/* Overall progress */}
      <View style={styles.overallCard}>
        <View style={styles.overallInfo}>
          <Text style={styles.overallLabel}>Overall Progress</Text>
          <Text style={styles.overallFraction}>{totalDone}/{totalAll} tasks</Text>
        </View>
        <View style={styles.overallCircle}>
          <Text style={styles.overallPercent}>{overallPercent}%</Text>
        </View>
      </View>

      {SYLLABUS.map((subject) => {
        const colors = SUBJECT_COLORS[subject.subjectId] || SUBJECT_COLORS.math;
        const subjectProgress = getSubjectProgress(subject.subjectId);
        const subjectPercent = subjectProgress.total > 0
          ? Math.round((subjectProgress.done / subjectProgress.total) * 100) : 0;
        const isExpanded = expandedSubject === subject.subjectId;

        return (
          <View key={subject.subjectId} style={styles.subjectContainer}>
            <TouchableOpacity
              style={[styles.subjectHeader, { backgroundColor: colors.bg }]}
              onPress={() => setExpandedSubject(isExpanded ? null : subject.subjectId)}
              activeOpacity={0.7}
            >
              <View style={styles.subjectTitleRow}>
                <Text style={styles.subjectName}>{subject.name}</Text>
                <View style={styles.subjectMeta}>
                  <Text style={[styles.subjectPercent, { color: colors.accent }]}>
                    {subjectPercent}%
                  </Text>
                  <Text style={styles.expandIcon}>{isExpanded ? '▾' : '▸'}</Text>
                </View>
              </View>
              <View style={styles.progressBarBg}>
                <View style={[styles.progressBarFill, {
                  width: `${subjectPercent}%`,
                  backgroundColor: colors.accent,
                }]} />
              </View>
              <Text style={styles.subjectFraction}>
                {subjectProgress.done} of {subjectProgress.total} tasks completed
              </Text>
            </TouchableOpacity>

            {isExpanded && subject.chapters.map((chapter) => {
              const cp = getChapterProgress(chapter.chapterId);
              const cpPercent = cp.total > 0 ? Math.round((cp.done / cp.total) * 100) : 0;
              const isChExpanded = expandedChapter === chapter.chapterId;

              return (
                <View key={chapter.chapterId} style={styles.chapterContainer}>
                  <TouchableOpacity
                    style={styles.chapterHeader}
                    onPress={() => setExpandedChapter(isChExpanded ? null : chapter.chapterId)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.chapterTitleRow}>
                      <Text style={styles.chapterName}>{chapter.name}</Text>
                      <View style={[styles.chapterBadge, {
                        backgroundColor: cpPercent === 100 ? '#DCFCE7' : '#F3F4F6',
                      }]}>
                        <Text style={[styles.chapterBadgeText, {
                          color: cpPercent === 100 ? '#16A34A' : '#6B7280',
                        }]}>
                          {cp.done}/{cp.total}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.chapterProgressBg}>
                      <View style={[styles.chapterProgressFill, {
                        width: `${cpPercent}%`,
                        backgroundColor: cpPercent === 100 ? '#22c55e' : colors.accent,
                      }]} />
                    </View>
                  </TouchableOpacity>

                  {isChExpanded && chapter.tasks.map((task) => {
                    const status = getTaskStatus(task.taskId);
                    const config = STATUS_CONFIG[status];
                    return (
                      <TouchableOpacity
                        key={task.taskId}
                        style={styles.taskItem}
                        onPress={() => handleTaskPress(task.taskId, subject.subjectId, chapter.chapterId, task.title)}
                        activeOpacity={0.6}
                      >
                        <View style={[styles.taskStatusBadge, { backgroundColor: config.bg }]}>
                          <Text style={[styles.taskStatusIcon, { color: config.color }]}>
                            {config.icon}
                          </Text>
                        </View>
                        <View style={styles.taskInfo}>
                          <Text style={[
                            styles.taskTitle,
                            status === 'done' && styles.taskTitleDone,
                          ]}>{task.title}</Text>
                          <Text style={[styles.taskStatus, { color: config.color }]}>
                            {config.label}
                          </Text>
                        </View>
                        <View style={styles.tapHintContainer}>
                          <Text style={styles.tapHint}>tap to change</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              );
            })}
          </View>
        );
      })}

      <View style={{ height: 80 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FB' },
  content: { padding: 20 },
  backButton: { paddingVertical: 12, paddingHorizontal: 4 },
  backText: { color: '#E8445A', fontSize: 16, fontWeight: '600' },
  title: { fontSize: 28, fontWeight: '900', color: '#1F2937', marginTop: 4 },
  subtitle: { fontSize: 15, color: '#9CA3AF', marginTop: 4, marginBottom: 20, fontWeight: '500' },
  // Overall card
  overallCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  overallInfo: { flex: 1 },
  overallLabel: { fontSize: 14, color: '#6B7280', fontWeight: '600' },
  overallFraction: { fontSize: 13, color: '#9CA3AF', marginTop: 2 },
  overallCircle: {
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: '#E8445A',
    justifyContent: 'center', alignItems: 'center',
  },
  overallPercent: { fontSize: 18, fontWeight: '900', color: '#FFFFFF' },
  // Subject
  subjectContainer: { marginBottom: 14 },
  subjectHeader: {
    borderRadius: 16, padding: 18,
    borderWidth: 1, borderColor: 'rgba(0,0,0,0.04)',
  },
  subjectTitleRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 10,
  },
  subjectName: { fontSize: 17, fontWeight: '700', color: '#1F2937' },
  subjectMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  subjectPercent: { fontSize: 15, fontWeight: '800' },
  expandIcon: { fontSize: 14, color: '#9CA3AF' },
  progressBarBg: {
    height: 8, backgroundColor: 'rgba(0,0,0,0.06)',
    borderRadius: 4, overflow: 'hidden', marginBottom: 6,
  },
  progressBarFill: { height: '100%', borderRadius: 4 },
  subjectFraction: { fontSize: 12, color: '#6B7280', fontWeight: '500' },
  // Chapter
  chapterContainer: { marginLeft: 12, marginTop: 8 },
  chapterHeader: {
    backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03, shadowRadius: 4, elevation: 1,
  },
  chapterTitleRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: 8,
  },
  chapterName: { fontSize: 15, fontWeight: '600', color: '#374151' },
  chapterBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  chapterBadgeText: { fontSize: 12, fontWeight: '700' },
  chapterProgressBg: {
    height: 4, backgroundColor: '#F3F4F6',
    borderRadius: 2, overflow: 'hidden',
  },
  chapterProgressFill: { height: '100%', borderRadius: 2 },
  // Task
  taskItem: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF', padding: 14,
    marginLeft: 12, marginTop: 6, borderRadius: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02, shadowRadius: 3, elevation: 1,
  },
  taskStatusBadge: {
    width: 34, height: 34, borderRadius: 10,
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  taskStatusIcon: { fontSize: 16, fontWeight: '800' },
  taskInfo: { flex: 1 },
  taskTitle: { color: '#1F2937', fontSize: 14, fontWeight: '600' },
  taskTitleDone: { textDecorationLine: 'line-through', color: '#9CA3AF' },
  taskStatus: { fontSize: 11, marginTop: 2, fontWeight: '700' },
  tapHintContainer: {
    backgroundColor: '#F3F4F6', paddingHorizontal: 8,
    paddingVertical: 3, borderRadius: 6,
  },
  tapHint: { color: '#9CA3AF', fontSize: 10, fontWeight: '600' },
});
