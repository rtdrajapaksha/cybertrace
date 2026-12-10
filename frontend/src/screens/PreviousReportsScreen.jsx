// Scan history: slate header with the score trend, then each scan newest
// first, with view-report and delete.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Banner, ConfirmDialog, EmptyState, PageHero, Screen, formatDate,
} from '../components/ui';
import { brand, font, radius, space, useTheme } from '../theme/theme';
import { RISK_COPY } from '../utils/riskScoring';
import { useScans } from '../state/scanStore';

// Bar trend of the last few scores (oldest → newest), drawn on the slate
// header in sand, with the newest bar fully lit.
function Trend({ scans }) {
  const recent = scans.slice(0, 7).reverse();
  return (
    <View style={styles.trend} accessibilityLabel={`Scores, oldest to newest: ${recent.map((s) => s.risk_score).join(', ')}`}>
      {recent.map((s, i) => (
        <View key={s.scan_id} style={styles.barCol}>
          <View style={[styles.barTrack, { backgroundColor: brand.heroField }]}>
            <View
              style={[styles.bar, {
                height: `${Math.max(s.risk_score, 4)}%`,
                backgroundColor: brand.accent,
                opacity: i === recent.length - 1 ? 1 : 0.55,
              }]}
            />
          </View>
          <Text style={[styles.barLabel, { color: brand.heroMuted }]}>{s.risk_score}</Text>
        </View>
      ))}
    </View>
  );
}

// Three quick stats across all scans, shown in the header.
function SummaryStrip({ scans }) {
  const lowest = Math.min(...scans.map((s) => s.risk_score));
  const done = scans.reduce((n, s) => n + s.completedTips.length, 0);
  const total = scans.reduce((n, s) => n + s.recommendations.length, 0);
  const stats = [
    { label: scans.length === 1 ? 'Scan' : 'Scans', value: String(scans.length) },
    { label: 'Lowest score', value: String(lowest) },
    { label: 'Fixes done', value: `${done} of ${total}` },
  ];
  return (
    <View style={[styles.stats, { backgroundColor: brand.heroField }]}>
      {stats.map((s, i) => (
        <View key={s.label} style={[styles.stat, i > 0 && { borderLeftWidth: 1, borderLeftColor: brand.hero }]}>
          <Text style={[styles.statValue, { color: brand.accent }]}>{s.value}</Text>
          <Text style={[styles.statLabel, { color: brand.heroMuted }]}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
}

// "2 of 3 fixes done" with a small bar, under each scan.
function FixProgress({ scan }) {
  const { colors } = useTheme();
  const total = scan.recommendations.length;
  if (!total) return null;
  const done = scan.completedTips.length;
  const all = done === total;
  return (
    <View style={styles.fixRow}>
      <View style={[styles.fixTrack, { backgroundColor: colors.cardAlt }]}>
        <View style={[styles.fixFill, { width: `${(done / total) * 100}%`, backgroundColor: all ? colors.mintInk : colors.primary }]} />
      </View>
      <Text style={[styles.fixText, { color: all ? colors.mintInk : colors.textMuted }]}>
        {all ? 'All fixes done' : `${done} of ${total} fixes done`}
      </Text>
    </View>
  );
}

function ChangePill({ change }) {
  const up = change > 0;
  const label = change === 0 ? 'No change since last scan' : `${up ? '+' : ''}${change} since last scan`;
  return (
    <View style={[styles.change, { backgroundColor: brand.heroField }]}>
      <Ionicons name={up ? 'trending-up' : change < 0 ? 'trending-down' : 'remove'} size={14} color={brand.accent} />
      <Text style={[styles.changeText, { color: brand.heroText }]}>{label}</Text>
    </View>
  );
}

function HistoryRow({ scan, last, onOpen, onReport, onDelete }) {
  const { colors } = useTheme();
  const risk = colors.risk[scan.risk_level];
  const n = scan.results.length;
  return (
    <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${scan.identifier}, score ${scan.risk_score}, ${RISK_COPY[scan.risk_level].label}. Open results`}
        style={({ pressed }) => [styles.rowMain, pressed && { opacity: 0.7 }]}
      >
        <View style={[styles.score, { backgroundColor: risk.bg }]}>
          <Text style={[styles.scoreText, { color: risk.fg }]}>{scan.risk_score}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>{scan.identifier}</Text>
          <Text style={[styles.rowSub, { color: colors.textMuted }]} numberOfLines={1}>
            {formatDate(scan.created_at)} · {n} {n === 1 ? 'finding' : 'findings'}
          </Text>
          <Text style={[styles.rowRisk, { color: risk.fg }]}>{RISK_COPY[scan.risk_level].label}</Text>
          <FixProgress scan={scan} />
        </View>
      </Pressable>
      <Pressable onPress={onReport} hitSlop={6} accessibilityRole="button" accessibilityLabel="View report" style={[styles.action, { backgroundColor: colors.sky }]}>
        <Ionicons name="document-text-outline" size={18} color={colors.skyInk} />
      </Pressable>
      <Pressable onPress={onDelete} hitSlop={6} accessibilityRole="button" accessibilityLabel="Delete scan" style={[styles.action, { backgroundColor: colors.peach }]}>
        <Ionicons name="trash-outline" size={18} color={colors.peachInk} />
      </Pressable>
    </View>
  );
}

export default function PreviousReportsScreen({ navigation }) {
  const { colors } = useTheme();
  const { scans, deleteScan } = useScans();
  const [toDelete, setToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState('');

  const change = scans.length > 1 ? scans[0].risk_score - scans[1].risk_score : null;
  const subtitle = scans.length
    ? `${scans.length} ${scans.length === 1 ? 'scan' : 'scans'} saved. Tap one to see its results.`
    : 'Your past scans show up here.';

  return (
    <Screen padded={false} edges={[]}>
      <PageHero title="Scan history" subtitle={subtitle}>
        {scans.length ? <SummaryStrip scans={scans} /> : null}
        {scans.length > 1 ? (
          <View style={{ marginTop: space.md, gap: space.sm }}>
            <View style={styles.trendHead}>
              <Text style={[styles.overline, { color: brand.accent }]}>RISK OVER TIME</Text>
              <ChangePill change={change} />
            </View>
            <Trend scans={scans} />
          </View>
        ) : null}
      </PageHero>

      <View style={styles.body}>
        {deleteError ? <Banner tone="danger" icon="alert-circle" text={deleteError} /> : null}

        {scans.length === 0 ? (
          <EmptyState
            icon="time"
            title="No scans yet"
            text="Your past scans will show up here so you can track your risk over time."
            actionLabel="Start a scan"
            onAction={() => navigation.navigate('Scan')}
          />
        ) : (
          <>
            <Text role="heading" style={[styles.sectionTitle, { color: colors.text }]}>All scans</Text>
            <View style={[styles.card, { backgroundColor: colors.card }]}>
              {scans.map((s, i) => (
                <HistoryRow
                  key={s.scan_id}
                  scan={s}
                  last={i === scans.length - 1}
                  onOpen={() => navigation.navigate('AnalysisResults', { scanId: s.scan_id })}
                  onReport={() => navigation.navigate('ReportPreview', { scanId: s.scan_id })}
                  onDelete={() => setToDelete(s)}
                />
              ))}
            </View>

            {scans.length === 1 ? (
              <View style={[styles.nudge, { backgroundColor: colors.card }]}>
                <View style={[styles.nudgeIcon, { backgroundColor: colors.lavender }]}>
                  <Ionicons name="calendar-outline" size={20} color={colors.lavenderInk} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.rowTitle, { color: colors.text }]}>Track your progress</Text>
                  <Text style={[styles.nudgeText, { color: colors.textMuted }]}>
                    Scan again in a week to see if your risk goes down. Your scores will show here as a chart.
                  </Text>
                  <Pressable onPress={() => navigation.navigate('Scan')} hitSlop={6} accessibilityRole="button" style={{ alignSelf: 'flex-start', marginTop: 6 }}>
                    <Text style={[styles.nudgeLink, { color: colors.primary }]}>Scan again</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </>
        )}
      </View>

      <ConfirmDialog
        visible={!!toDelete}
        title="Delete this scan?"
        message={toDelete ? `The scan of ${toDelete.identifier} from ${formatDate(toDelete.created_at)} will be removed. This can’t be undone.` : ''}
        confirmLabel="Delete scan"
        destructive
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          const id = toDelete.scan_id;
          setToDelete(null);
          setDeleteError('');
          deleteScan(id).catch((e) => setDeleteError(`Couldn’t delete that scan: ${e.message}`));
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.md, paddingTop: space.lg, gap: space.md },
  overline: { fontFamily: font.bold, fontSize: 12, letterSpacing: 1 },
  trendHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, flexWrap: 'wrap' },
  change: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  changeText: { fontFamily: font.semibold, fontSize: 12 },
  trend: { flexDirection: 'row', gap: 10, height: 110, alignItems: 'flex-end' },
  barCol: { flex: 1, alignItems: 'center', gap: 6, height: '100%' },
  barTrack: { flex: 1, width: '100%', maxWidth: 28, borderRadius: 8, justifyContent: 'flex-end', overflow: 'hidden' },
  bar: { width: '100%', borderRadius: 8 },
  barLabel: { fontFamily: font.semibold, fontSize: 11 },
  sectionTitle: { fontFamily: font.extrabold, fontSize: 17, marginTop: space.xs },
  card: { borderRadius: radius.card, paddingHorizontal: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 14 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  score: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  scoreText: { fontFamily: font.extrabold, fontSize: 18 },
  rowTitle: { fontFamily: font.bold, fontSize: 15 },
  rowSub: { fontFamily: font.regular, fontSize: 13, marginTop: 2 },
  rowRisk: { fontFamily: font.bold, fontSize: 12, marginTop: 3 },
  stats: { flexDirection: 'row', marginTop: space.md, paddingVertical: 12, borderRadius: radius.tile },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontFamily: font.extrabold, fontSize: 20 },
  statLabel: { fontFamily: font.medium, fontSize: 12, marginTop: 2 },
  fixRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  fixTrack: { width: 56, height: 6, borderRadius: 3, overflow: 'hidden' },
  fixFill: { height: 6, borderRadius: 3 },
  fixText: { fontFamily: font.medium, fontSize: 12 },
  nudge: { flexDirection: 'row', gap: 12, borderRadius: radius.card, padding: space.md },
  nudgeIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  nudgeText: { fontFamily: font.regular, fontSize: 13, lineHeight: 18 },
  nudgeLink: { fontFamily: font.bold, fontSize: 14 },
  action: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
