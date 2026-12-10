// Privacy tips for a scan (latest scan by default), ordered by priority.
// Tips are rule-based (see utils/recommendations.js), no external AI.
// Look: slate header with your progress, then one card per tip.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Banner, DemoNotice, EmptyState, PageHero, Screen,
} from '../components/ui';
import { brand, font, radius, space, useTheme } from '../theme/theme';
import { useScans } from '../state/scanStore';

export const PRIORITY_LABEL = { HIGH: 'Urgent', MEDIUM: 'Recommended', LOW: 'Optional' };

export function TipCard({ tip, done, onToggle }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const tone = colors.risk[tip.priority] || colors.risk.LOW;
  return (
    <View style={[styles.tip, { backgroundColor: colors.card }, done && { opacity: 0.65 }]}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        style={styles.tipTop}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint="Shows why it matters and how to fix it"
      >
        <View style={[styles.tipIcon, { backgroundColor: tone.bg }]}>
          <Ionicons name={tip.icon || 'bulb'} size={20} color={tone.fg} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[styles.tipTitle, { color: colors.text }, done && { textDecorationLine: 'line-through' }]}>{tip.title}</Text>
          <View style={[styles.priority, { backgroundColor: tone.bg }]}>
            <Text style={[styles.priorityText, { color: tone.fg }]}>{PRIORITY_LABEL[tip.priority] || 'Tip'}</Text>
          </View>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
      </Pressable>

      {open ? (
        <View style={{ gap: space.sm }}>
          <View style={[styles.why, { backgroundColor: colors.bg }]}>
            <Text style={[styles.whyLabel, { color: colors.textMuted }]}>WHY IT MATTERS</Text>
            <Text style={[styles.bodyText, { color: colors.text }]}>{tip.rationale}</Text>
          </View>
          {tip.steps.map((s, i) => (
            <View key={s} style={styles.stepRow}>
              <View style={[styles.stepNum, { backgroundColor: colors.lime }]}>
                <Text style={[styles.stepNumText, { color: colors.onLime }]}>{i + 1}</Text>
              </View>
              <Text style={[styles.bodyText, { color: colors.text, flex: 1 }]}>{s}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <Pressable
        onPress={onToggle}
        style={({ pressed }) => [
          styles.doneBtn,
          done ? { backgroundColor: colors.mint } : { backgroundColor: colors.bg },
          pressed && { opacity: 0.8 },
        ]}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
      >
        <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={done ? colors.mintInk : colors.textMuted} />
        <Text style={[styles.doneText, { color: done ? colors.mintInk : colors.text }]}>
          {done ? 'Done' : 'Mark as done'}
        </Text>
      </Pressable>
    </View>
  );
}

// Sand progress bar on the slate header.
function Progress({ done, total }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <View style={{ marginTop: space.md, gap: 8 }} accessibilityLabel={`${done} of ${total} tips done`}>
      <View style={styles.progressTop}>
        <Text style={[styles.progressTitle, { color: brand.heroText }]}>{done} of {total} done</Text>
        <Text style={[styles.progressPct, { color: brand.accent }]}>{pct}%</Text>
      </View>
      <View style={[styles.track, { backgroundColor: brand.heroField }]}>
        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: brand.accent }]} />
      </View>
    </View>
  );
}

export default function AIRecommendationsScreen({ route, navigation }) {
  const { colors } = useTheme();
  const { latest, getScan, toggleTip } = useScans();
  const scanId = route.params?.scanId;
  const scan = scanId ? getScan(scanId) : latest;
  const onBack = scanId ? () => navigation.goBack() : undefined;
  const [saveError, setSaveError] = useState('');

  if (!scan) {
    return (
      <Screen padded={false} edges={[]}>
        <PageHero title="Privacy tips" subtitle="Simple steps to keep your information safe." onBack={onBack} />
        <View style={styles.body}>
          <EmptyState
            icon="bulb"
            title="No tips yet"
            text="Run a scan and we’ll give you simple steps to reduce your exposure."
            actionLabel="Start a scan"
            onAction={() => navigation.navigate('Tabs', { screen: 'Scan' })}
          />
        </View>
      </Screen>
    );
  }

  const total = scan.recommendations.length;
  const done = scan.completedTips.length;

  return (
    <Screen padded={false} edges={[]}>
      <PageHero title="Privacy tips" subtitle={`For ${scan.identifier}`} onBack={onBack}>
        <Progress done={done} total={total} />
      </PageHero>

      <View style={styles.body}>
        {scan.demo ? <DemoNotice style={{ marginBottom: 0 }} /> : null}
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Most urgent first. Tap a tip to see why it matters and how to fix it.
        </Text>
        {saveError ? <Banner tone="danger" icon="alert-circle" text={saveError} /> : null}
        {scan.recommendations.map((tip) => (
          <TipCard
            key={tip.key}
            tip={tip}
            done={scan.completedTips.includes(tip.key)}
            onToggle={() => { setSaveError(''); toggleTip(scan.scan_id, tip.key).catch((e) => setSaveError(e.message)); }}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.md, paddingTop: space.lg, gap: 12 },
  hint: { fontFamily: font.regular, fontSize: 13, lineHeight: 18 },
  tip: { borderRadius: radius.card, padding: space.md, gap: space.sm + 4 },
  tipTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tipIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tipTitle: { fontFamily: font.bold, fontSize: 15, lineHeight: 20 },
  priority: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  priorityText: { fontFamily: font.bold, fontSize: 12 },
  why: { borderRadius: radius.input, padding: 12, gap: 4 },
  whyLabel: { fontFamily: font.bold, fontSize: 11, letterSpacing: 0.8 },
  bodyText: { fontFamily: font.regular, fontSize: 14, lineHeight: 20 },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  stepNum: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepNumText: { fontFamily: font.bold, fontSize: 12 },
  doneBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderRadius: radius.button, minHeight: 44,
  },
  doneText: { fontFamily: font.semibold, fontSize: 14 },
  progressTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  progressTitle: { fontFamily: font.bold, fontSize: 17 },
  progressPct: { fontFamily: font.extrabold, fontSize: 22 },
  track: { height: 10, borderRadius: 5, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5 },
});
