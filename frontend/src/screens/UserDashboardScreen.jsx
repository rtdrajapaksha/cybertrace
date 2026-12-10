// Home ("Slate and sand"): a slate header with a greeting, the latest risk
// score (animated ring) and how things are going, then what details were
// exposed, the next fixes to do, a "run a new scan" card and recent scans.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { HeroScoreRing as ScoreRing } from '../components/RiskScoreCard';
import { DemoBadge, Screen, timeAgo } from '../components/ui';
import { brand, font, radius, space, useTheme } from '../theme/theme';
import { useAuth } from '../state/authStore';
import { useScans } from '../state/scanStore';
import { RISK_COPY } from '../utils/riskScoring';

// Details that are riskier to have leaked get the warm (peach) chip.
const SENSITIVE = ['Password', 'Phone number', 'Postal address', 'Location tags', 'Full name'];

// Which details were exposed in a scan and in how many findings, most first.
// "Password (hashed)" counts as "Password".
function exposedSummary(scan) {
  const counts = {};
  scan.results.forEach((r) => {
    new Set((r.exposed || []).map((e) => e.replace(/\s*\(.*\)$/, ''))).forEach((e) => { counts[e] = (counts[e] || 0) + 1; });
  });
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([label, n]) => ({ label, n }));
}

const PRIORITY_LABEL = { HIGH: 'Urgent', MEDIUM: 'Recommended', LOW: 'Optional' };

function firstName(profile, user) {
  const raw = profile?.first_name || user?.email?.split('@')[0] || '';
  return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : 'there';
}


// Small pills under the score: how many fixes are left, and how the score
// moved since the scan before (only once there are two scans).
function ProgressPills({ openTips, change }) {
  const urgent = openTips.filter((t) => t.priority === 'HIGH').length;
  const pills = [];
  if (change !== null) {
    pills.push({
      key: 'change',
      icon: change < 0 ? 'trending-down' : change > 0 ? 'trending-up' : 'remove',
      text: change === 0 ? 'Same as last scan' : `${change < 0 ? '↓' : '↑'} ${Math.abs(change)} since last scan`,
    });
  }
  if (urgent) pills.push({ key: 'fix', icon: 'flash', text: `${urgent} urgent ${urgent === 1 ? 'fix' : 'fixes'} left` });
  else if (openTips.length) pills.push({ key: 'fix', icon: 'list', text: `${openTips.length} ${openTips.length === 1 ? 'fix' : 'fixes'} left` });
  else pills.push({ key: 'fix', icon: 'checkmark-circle', text: 'All fixes done' });
  return (
    <View style={styles.pills}>
      {pills.map((p) => (
        <View key={p.key} style={[styles.pill, { backgroundColor: brand.heroField }]}>
          <Ionicons name={p.icon} size={13} color={brand.accent} />
          <Text style={[styles.pillText, { color: brand.heroText }]}>{p.text}</Text>
        </View>
      ))}
    </View>
  );
}

// "What's exposed": one chip per leaked detail, with how many findings had it.
function ExposedCard({ scan }) {
  const { colors } = useTheme();
  const items = exposedSummary(scan).slice(0, 6);
  if (!items.length) return null;
  const n = scan.results.length;
  return (
    <View style={[styles.card, styles.exposedCard, { backgroundColor: colors.card }]}>
      <Text style={[styles.rowSub, { color: colors.textMuted, marginTop: 0 }]}>
        Found in {n} {n === 1 ? 'place' : 'places'}
      </Text>
      <View style={styles.chips}>
        {items.map((e) => {
          const hot = SENSITIVE.includes(e.label);
          return (
            <View
              key={e.label}
              style={[styles.chip, { backgroundColor: hot ? colors.peach : colors.bg }]}
              accessibilityLabel={`${e.label}, in ${e.n} ${e.n === 1 ? 'finding' : 'findings'}`}
            >
              {hot ? <Ionicons name="alert-circle" size={13} color={colors.peachInk} /> : null}
              <Text style={[styles.chipText, { color: hot ? colors.peachInk : colors.text }]}>{e.label}</Text>
              {e.n > 1 ? <Text style={[styles.chipCount, { color: hot ? colors.peachInk : colors.textMuted }]}>×{e.n}</Text> : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

function Hero({ name, latest, openTips, change, onProfile, onScan, onResults }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.hero, { paddingTop: insets.top + space.lg }]}>
      <View style={styles.heroTop}>
        <View style={styles.brandRow}>
          <Ionicons name="shield-checkmark-outline" size={20} color={brand.accent} />
          <Text style={[styles.brandText, { color: brand.heroText }]}>CyberTrace</Text>
        </View>
        <Pressable onPress={onProfile} hitSlop={8} accessibilityRole="button" accessibilityLabel="Open profile" style={[styles.avatar, { backgroundColor: brand.accent }]}>
          <Text style={[styles.avatarText, { color: brand.hero }]}>{name.charAt(0)}</Text>
        </Pressable>
      </View>

      <Text style={[styles.hello, { color: brand.heroMuted }]}>Hello, {name}</Text>

      {latest ? (
        <Pressable onPress={onResults} accessibilityRole="button" accessibilityLabel={`Latest risk score ${latest.risk_score} out of 100, ${RISK_COPY[latest.risk_level].label}. Open results`} style={styles.scoreRow}>
          <ScoreRing score={latest.risk_score} animate />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.overline, { color: brand.accent }]}>RISK SCORE</Text>
            <Text style={[styles.heroTitle, { color: brand.heroText }]}>{RISK_COPY[latest.risk_level].label}</Text>
            <Text style={[styles.heroSub, { color: brand.heroMuted }]}>Scanned {timeAgo(latest.created_at)}</Text>
            {latest.demo ? <View style={{ alignSelf: 'flex-start', marginTop: 4 }}><DemoBadge /></View> : null}
          </View>
        </Pressable>
      ) : null}
      {latest ? <ProgressPills openTips={openTips} change={change} /> : (
        <View style={{ gap: space.md, marginTop: space.sm }}>
          <Text style={[styles.heroTitleLarge, { color: brand.heroText }]}>Let’s see what’s out there about you</Text>
          <Pressable onPress={onScan} accessibilityRole="button" style={({ pressed }) => [styles.heroButton, { backgroundColor: brand.accent }, pressed && { opacity: 0.85 }]}>
            <Text style={[styles.heroButtonText, { color: brand.hero }]}>Start your first scan</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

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

function TipRow({ tip, last, onPress }) {
  const { colors } = useTheme();
  const tone = colors.risk[tip.priority] || colors.risk.LOW;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }, pressed && { opacity: 0.7 }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: tone.bg }]}>
        <Ionicons name={tip.icon || 'bulb'} size={19} color={tone.fg} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>{tip.title}</Text>
        <Text style={[styles.rowSub, { color: colors.textMuted }]}>{PRIORITY_LABEL[tip.priority] || 'Tip'}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

export function ScanRow({ scan, onPress, last }) {
  const { colors } = useTheme();
  const risk = colors.risk[scan.risk_level];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }, pressed && { opacity: 0.7 }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={1}>{scan.identifier}</Text>
        <Text style={[styles.rowSub, { color: colors.textMuted }]}>
          {timeAgo(scan.created_at)} · {scan.results.length} {scan.results.length === 1 ? 'finding' : 'findings'}
        </Text>
      </View>
      <View style={[styles.scorePill, { backgroundColor: risk.bg }]}>
        <Text style={[styles.scorePillText, { color: risk.fg }]}>{scan.risk_score}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

export default function UserDashboardScreen({ navigation }) {
  const { colors } = useTheme();
  const { profile, user } = useAuth();
  const { scans, latest } = useScans();
  const name = firstName(profile, user);
  const openTips = latest ? latest.recommendations.filter((t) => !latest.completedTips.includes(t.key)) : [];
  // Score change vs the previous scan of the same email or username.
  const previous = latest ? scans.slice(1).find((s) => s.identifier === latest.identifier) : null;
  const change = previous ? latest.risk_score - previous.risk_score : null;
  const openResults = (id) => navigation.navigate('AnalysisResults', { scanId: id });

  return (
    <Screen padded={false} edges={[]}>
      <Hero
        name={name}
        latest={latest}
        openTips={openTips}
        change={change}
        onProfile={() => navigation.navigate('Profile')}
        onScan={() => navigation.navigate('Scan')}
        onResults={() => latest && openResults(latest.scan_id)}
      />

      <View style={styles.body}>
        {latest ? (
          <>
            <SectionTitle title="What's exposed" action="Details" onAction={() => openResults(latest.scan_id)} />
            <ExposedCard scan={latest} />

            <SectionTitle title="Next steps" action={openTips.length ? 'See all' : undefined} onAction={() => navigation.navigate('Tips')} />
            {openTips.length ? (
              <View style={[styles.card, { backgroundColor: colors.card }]}>
                {openTips.slice(0, 3).map((t, i, arr) => (
                  <TipRow key={t.key} tip={t} last={i === arr.length - 1} onPress={() => navigation.navigate('Tips')} />
                ))}
              </View>
            ) : (
              <View style={[styles.card, styles.doneCard, { backgroundColor: colors.card }]}>
                <View style={[styles.rowIcon, { backgroundColor: colors.risk.LOW.bg }]}>
                  <Ionicons name="checkmark" size={20} color={colors.risk.LOW.fg} />
                </View>
                <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]}>All fixes done for this scan. Nice work.</Text>
              </View>
            )}
          </>
        ) : null}

        <Pressable
          onPress={() => navigation.navigate('Scan')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.scanCard, { backgroundColor: brand.accent }, pressed && { opacity: 0.9 }]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.scanTitle, { color: brand.hero }]}>Run a new scan</Text>
            <Text style={[styles.scanSub, { color: brand.hero }]}>Check your email or a username</Text>
          </View>
          <View style={[styles.scanArrow, { backgroundColor: brand.hero }]}>
            <Ionicons name="arrow-forward" size={18} color={brand.heroText} />
          </View>
        </Pressable>

        {scans.length ? (
          <>
            <SectionTitle title="Recent scans" action={scans.length > 3 ? 'See all' : undefined} onAction={() => navigation.navigate('History')} />
            <View style={[styles.card, { backgroundColor: colors.card }]}>
              {scans.slice(0, 3).map((s, i, arr) => (
                <ScanRow key={s.scan_id} scan={s} last={i === arr.length - 1} onPress={() => openResults(s.scan_id)} />
              ))}
            </View>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: brand.hero,
    paddingHorizontal: space.lg,
    paddingBottom: space.lg + 4,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: { fontFamily: font.extrabold, fontSize: 16 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: font.extrabold, fontSize: 15 },
  hello: { fontFamily: font.medium, fontSize: 15, marginTop: space.lg },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: space.md },
  ringNumber: { fontFamily: font.extrabold, fontSize: 28 },
  overline: { fontFamily: font.bold, fontSize: 12, letterSpacing: 1 },
  heroTitle: { fontFamily: font.extrabold, fontSize: 22, lineHeight: 28 },
  heroTitleLarge: { fontFamily: font.extrabold, fontSize: 26, lineHeight: 32 },
  heroSub: { fontFamily: font.regular, fontSize: 13 },
  heroButton: { alignItems: 'center', justifyContent: 'center', minHeight: 52, borderRadius: radius.button },
  heroButtonText: { fontFamily: font.extrabold, fontSize: 16 },
  body: { padding: space.md, paddingTop: space.lg, gap: space.md },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xs },
  sectionTitle: { fontFamily: font.extrabold, fontSize: 17 },
  sectionAction: { fontFamily: font.bold, fontSize: 14 },
  card: { borderRadius: radius.card, paddingHorizontal: space.md },
  exposedCard: { paddingVertical: 14, gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7 },
  chipText: { fontFamily: font.semibold, fontSize: 13 },
  chipCount: { fontFamily: font.bold, fontSize: 12 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: space.md },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 6 },
  pillText: { fontFamily: font.semibold, fontSize: 13 },
  doneCard: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, minHeight: 44 },
  rowIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: font.bold, fontSize: 15 },
  rowSub: { fontFamily: font.regular, fontSize: 13, marginTop: 2 },
  scorePill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  scorePillText: { fontFamily: font.extrabold, fontSize: 14 },
  scanCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.card, padding: space.md + 2 },
  scanTitle: { fontFamily: font.extrabold, fontSize: 16 },
  scanSub: { fontFamily: font.medium, fontSize: 13, marginTop: 2 },
  scanArrow: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
