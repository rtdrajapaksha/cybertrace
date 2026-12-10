// Scan results: slate header with the score ring and what it means, then
// the findings grouped by severity, the top tips and the report button.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { HeroScoreRing } from '../components/RiskScoreCard';
import ExposureListItem from '../components/ExposureListItem';
import { TipCard } from './AIRecommendationsScreen';
import {
  Banner, Button, ConfirmDialog, DemoBadge, DemoNotice, EmptyState, IconButton, PageHero, Screen, formatDate,
} from '../components/ui';
import { brand, font, radius, space, useTheme } from '../theme/theme';
import { useScans } from '../state/scanStore';
import { CATEGORY_COPY, RISK_COPY, SEVERITY_ORDER } from '../utils/riskScoring';

const GROUP_TITLE = { HIGH: 'High risk', MEDIUM: 'Medium risk', LOW: 'Low risk' };

function SectionTitle({ title, action, onAction }) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionRow}>
      <Text role="heading" style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button">
          <Text style={[styles.sectionAction, { color: colors.primary }]}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function AnalysisResultsScreen({ route, navigation }) {
  const { colors } = useTheme();
  const { scanId, justFinished } = route.params;
  const { getScan, deleteScan, toggleTip } = useScans();
  const scan = getScan(scanId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saveError, setSaveError] = useState('');
  const onToggle = (tipKey) => { setSaveError(''); toggleTip(scanId, tipKey).catch((e) => setSaveError(e.message)); };
  const onBack = () => navigation.goBack();

  if (!scan) {
    return (
      <Screen padded={false} edges={[]}>
        <PageHero title="Scan results" onBack={onBack} />
        <View style={styles.body}>
          <EmptyState icon="search" title="Scan not found" text="It may have been deleted." actionLabel="New scan" onAction={() => navigation.navigate('Tabs', { screen: 'Scan' })} />
        </View>
      </Screen>
    );
  }

  const copy = RISK_COPY[scan.risk_level];
  const groups = SEVERITY_ORDER
    .map((sev) => ({ sev, items: scan.results.filter((r) => r.severity === sev) }))
    .filter((g) => g.items.length);
  // Only the kinds of finding this scan actually has (no row of zeros).
  const cats = Object.entries(CATEGORY_COPY)
    .map(([key, c]) => ({ key, ...c, n: scan.results.filter((r) => r.category === key).length }))
    .filter((c) => c.n);

  return (
    <Screen padded={false} edges={[]}>
      <PageHero
        title="Scan results"
        subtitle={`${scan.identifier} · ${formatDate(scan.created_at, true)}`}
        onBack={onBack}
        right={<IconButton icon="trash-outline" color={brand.heroText} onPress={() => setConfirmDelete(true)} label="Delete scan" />}
      >
        {justFinished ? (
          <View style={[styles.done, { backgroundColor: brand.heroField }]}>
            <Ionicons name="checkmark-circle" size={15} color={brand.accent} />
            <Text style={[styles.doneText, { color: brand.heroText }]}>Scan complete. Here’s what we found.</Text>
          </View>
        ) : null}

        <View style={styles.scoreRow} accessible accessibilityLabel={`Risk score ${scan.risk_score} out of 100, ${copy.label}`}>
          <HeroScoreRing score={scan.risk_score} size={104} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.overline, { color: brand.accent }]}>RISK SCORE</Text>
            <Text style={[styles.heroTitle, { color: brand.heroText }]}>{copy.label}</Text>
            <Text style={[styles.heroSub, { color: brand.heroMuted }]}>out of 100</Text>
            {scan.demo ? <View style={{ alignSelf: 'flex-start', marginTop: 2 }}><DemoBadge /></View> : null}
          </View>
        </View>
        <Text style={[styles.summary, { color: brand.heroText }]}>{copy.summary}</Text>

        {cats.length ? (
          <View style={styles.cats}>
            {cats.map((c) => (
              <View key={c.key} style={[styles.cat, { backgroundColor: brand.heroField }]}>
                <Ionicons name={c.icon} size={14} color={brand.accent} />
                <Text style={[styles.catText, { color: brand.heroText }]}>{c.n} {c.n === 1 ? c.label.toLowerCase().replace(/s$/, '') : c.label.toLowerCase()}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </PageHero>

      <View style={styles.body}>
        {scan.demo ? <DemoNotice style={{ marginBottom: 0 }} /> : null}

        {groups.length === 0 ? (
          <View style={[styles.clear, { backgroundColor: colors.card }]}>
            <View style={[styles.clearIcon, { backgroundColor: colors.risk.LOW.bg }]}>
              <Ionicons name="shield-checkmark" size={20} color={colors.risk.LOW.fg} />
            </View>
            <Text style={[styles.clearText, { color: colors.text }]}>Nothing found. Your details didn’t show up anywhere we checked.</Text>
          </View>
        ) : groups.map((g) => (
          <View key={g.sev} style={{ gap: 10 }}>
            <SectionTitle title={`${GROUP_TITLE[g.sev]} · ${g.items.length}`} />
            {g.items.map((f) => <ExposureListItem key={f.result_id} finding={f} />)}
          </View>
        ))}

        {scan.recommendations.length ? (
          <View style={{ gap: 10 }}>
            <SectionTitle
              title="What to do next"
              action={scan.recommendations.length > 2 ? `See all ${scan.recommendations.length}` : undefined}
              onAction={() => navigation.navigate('Recommendations', { scanId: scan.scan_id })}
            />
            {scan.recommendations.slice(0, 2).map((tip) => (
              <TipCard
                key={tip.key}
                tip={tip}
                done={scan.completedTips.includes(tip.key)}
                onToggle={() => onToggle(tip.key)}
              />
            ))}
          </View>
        ) : null}
        {saveError ? <Banner tone="danger" icon="alert-circle" text={saveError} /> : null}

        <View style={{ gap: 10, marginTop: space.sm }}>
          <Button label="View full report" icon="document-text-outline" onPress={() => navigation.navigate('ReportPreview', { scanId: scan.scan_id })} />
          <Button label="Back to home" variant="secondary" onPress={() => navigation.navigate('Tabs', { screen: 'Home' })} />
        </View>
      </View>

      <ConfirmDialog
        visible={confirmDelete}
        title="Delete this scan?"
        message="Its results and tips will be removed from your history. This can’t be undone."
        confirmLabel="Delete scan"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false);
          try {
            await deleteScan(scan.scan_id);
            navigation.goBack();
          } catch (e) {
            setSaveError(`Couldn’t delete this scan: ${e.message}`);
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  done: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
    borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6, marginTop: space.md,
  },
  doneText: { fontFamily: font.semibold, fontSize: 13 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: space.md },
  overline: { fontFamily: font.bold, fontSize: 12, letterSpacing: 1 },
  heroTitle: { fontFamily: font.extrabold, fontSize: 24, lineHeight: 30 },
  heroSub: { fontFamily: font.regular, fontSize: 13 },
  summary: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, marginTop: space.md },
  cats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: space.md },
  cat: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  catText: { fontFamily: font.semibold, fontSize: 13 },
  body: { padding: space.md, paddingTop: space.lg, gap: space.md },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xs },
  sectionTitle: { fontFamily: font.extrabold, fontSize: 17 },
  sectionAction: { fontFamily: font.bold, fontSize: 14 },
  clear: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.card, padding: space.md },
  clearIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  clearText: { flex: 1, fontFamily: font.semibold, fontSize: 14, lineHeight: 20 },
});
