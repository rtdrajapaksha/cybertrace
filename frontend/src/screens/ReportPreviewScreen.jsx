// Printable-style report for one scan. Real scans can be downloaded as a PDF
// made by the backend (PDFKit); demo scans can't.
// Look: slate header with the score, then white cards for the details,
// findings and recommended actions.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Banner, Button, DemoBadge, DemoNotice, EmptyState, PageHero, Screen, formatDate,
} from '../components/ui';
import { HeroScoreRing } from '../components/RiskScoreCard';
import { brand, font, radius, space, useTheme } from '../theme/theme';
import { useAuth } from '../state/authStore';
import { useScans } from '../state/scanStore';
import { CATEGORY_COPY, RISK_COPY, SEVERITY_POINTS } from '../utils/riskScoring';
import { CAN_DOWNLOAD_PDF, downloadReportPdf } from '../services/scanService';

const SEVERITY_LABEL = { HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };

function SectionTitle({ title }) {
  const { colors } = useTheme();
  return <Text role="heading" style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>;
}

function Row({ label, value, last }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.kv, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
      <Text style={[styles.kvLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.kvValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

export default function ReportPreviewScreen({ route, navigation }) {
  const { colors } = useTheme();
  const { profile, user } = useAuth();
  const { getScan } = useScans();
  const scan = getScan(route.params.scanId);
  const [downloading, setDownloading] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const onBack = () => navigation.goBack();

  if (!scan) {
    return (
      <Screen padded={false} edges={[]}>
        <PageHero title="Privacy report" onBack={onBack} />
        <View style={styles.body}>
          <EmptyState icon="document-text" title="Report not found" text="This scan may have been deleted." />
        </View>
      </Screen>
    );
  }

  const owner = profile ? `${profile.first_name} ${profile.last_name}`.trim() : user?.email;
  const copy = RISK_COPY[scan.risk_level];
  const pdfNote = scan.demo
    ? 'PDF download is available for real scans, not sample data.'
    : !CAN_DOWNLOAD_PDF ? 'PDF download works in the web version for now.' : '';

  return (
    <Screen padded={false} edges={[]}>
      <PageHero title="Privacy report" subtitle={`Generated ${formatDate(scan.completed_at, true)}`} onBack={onBack}>
        <View style={styles.scoreRow} accessible accessibilityLabel={`Risk score ${scan.risk_score} out of 100, ${copy.label}`}>
          <HeroScoreRing score={scan.risk_score} size={96} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.overline, { color: brand.accent }]}>RISK SCORE</Text>
            <Text style={[styles.heroTitle, { color: brand.heroText }]}>{copy.label}</Text>
            <Text style={[styles.heroSub, { color: brand.heroMuted }]}>out of 100</Text>
            {scan.demo ? <View style={{ alignSelf: 'flex-start', marginTop: 2 }}><DemoBadge /></View> : null}
          </View>
        </View>
        <Text style={[styles.summary, { color: brand.heroText }]}>{copy.summary}</Text>
      </PageHero>

      <View style={styles.body}>
        {scan.demo ? <DemoNotice style={{ marginBottom: 0 }} /> : null}

        <SectionTitle title="Report details" />
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <Row label="Prepared for" value={owner || '—'} />
          <Row label="Scanned" value={`${scan.identifier} (${scan.identifier_type.toLowerCase()})`} />
          <Row label="Findings" value={String(scan.results.length)} />
          <Row label="Tips done" value={`${scan.completedTips.length} of ${scan.recommendations.length}`} last />
        </View>

        <SectionTitle title="Findings" />
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          {scan.results.length === 0 ? (
            <Text style={[styles.empty, { color: colors.textMuted }]}>Nothing found in this scan.</Text>
          ) : scan.results.map((r, i) => {
            const risk = colors.risk[r.severity];
            const cat = CATEGORY_COPY[r.category];
            return (
              <View key={r.result_id} style={[styles.finding, i < scan.results.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
                <View style={[styles.icon, { backgroundColor: colors[cat.tone] }]}>
                  <Ionicons name={cat.icon} size={17} color={colors[`${cat.tone}Ink`]} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: colors.text }]}>{r.title}</Text>
                  <Text style={[styles.rowSub, { color: colors.textMuted }]}>{cat.label} · {r.source}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <View style={[styles.sev, { backgroundColor: risk.bg }]}>
                    <Text style={[styles.sevText, { color: risk.fg }]}>{SEVERITY_LABEL[r.severity]}</Text>
                  </View>
                  <Text style={[styles.points, { color: colors.textMuted }]}>+{SEVERITY_POINTS[r.severity]} pts</Text>
                </View>
              </View>
            );
          })}
        </View>

        {scan.recommendations.length ? (
          <>
            <SectionTitle title="Recommended actions" />
            <View style={[styles.card, { backgroundColor: colors.card }]}>
              {scan.recommendations.map((t, i) => {
                const done = scan.completedTips.includes(t.key);
                return (
                  <View key={t.key} style={[styles.tipRow, i < scan.recommendations.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
                    <View style={[styles.num, { backgroundColor: done ? colors.mint : colors.lime }]}>
                      {done
                        ? <Ionicons name="checkmark" size={14} color={colors.mintInk} />
                        : <Text style={[styles.numText, { color: colors.onLime }]}>{i + 1}</Text>}
                    </View>
                    <Text style={[styles.tipText, { color: colors.text }, done && { textDecorationLine: 'line-through', color: colors.textMuted }]}>{t.title}</Text>
                    {done ? <Text style={[styles.doneText, { color: colors.mintInk }]}>Done</Text> : null}
                  </View>
                );
              })}
            </View>
          </>
        ) : null}

        <View style={[styles.method, { backgroundColor: colors.cardAlt }]}>
          <Ionicons name="information-circle-outline" size={18} color={colors.textMuted} />
          <Text style={[styles.methodText, { color: colors.textMuted }]}>
            How the score works: each high finding adds 25 points, medium 10 and low 5, up to 100. 75+ is Critical, 50+ High, 25+ Medium, otherwise Low.
          </Text>
        </View>

        <View style={{ gap: 8 }}>
          <Button
            label="Download PDF"
            icon="download-outline"
            loading={downloading}
            disabled={scan.demo || !CAN_DOWNLOAD_PDF}
            onPress={async () => {
              setPdfError(''); setDownloading(true);
              try { await downloadReportPdf(scan); } catch (e) { setPdfError(e.message); }
              setDownloading(false);
            }}
          />
          {pdfNote ? <Text style={[styles.pdfNote, { color: colors.textMuted }]}>{pdfNote}</Text> : null}
          {pdfError ? <Banner tone="danger" icon="alert-circle" text={pdfError} /> : null}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: space.md },
  overline: { fontFamily: font.bold, fontSize: 12, letterSpacing: 1 },
  heroTitle: { fontFamily: font.extrabold, fontSize: 24, lineHeight: 30 },
  heroSub: { fontFamily: font.regular, fontSize: 13 },
  summary: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, marginTop: space.md },
  body: { padding: space.md, paddingTop: space.lg, gap: space.md },
  sectionTitle: { fontFamily: font.extrabold, fontSize: 17, marginTop: space.xs },
  card: { borderRadius: radius.card, paddingHorizontal: space.md },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md, paddingVertical: 12 },
  kvLabel: { fontFamily: font.regular, fontSize: 14 },
  kvValue: { fontFamily: font.semibold, fontSize: 14, flexShrink: 1, textAlign: 'right' },
  empty: { fontFamily: font.regular, fontSize: 14, paddingVertical: 14 },
  finding: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  icon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: font.bold, fontSize: 14, lineHeight: 19 },
  rowSub: { fontFamily: font.regular, fontSize: 12, marginTop: 2 },
  sev: { borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 },
  sevText: { fontFamily: font.bold, fontSize: 12 },
  points: { fontFamily: font.medium, fontSize: 11 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  num: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: font.bold, fontSize: 13 },
  tipText: { flex: 1, fontFamily: font.semibold, fontSize: 14, lineHeight: 19 },
  doneText: { fontFamily: font.bold, fontSize: 12 },
  method: { flexDirection: 'row', gap: 10, borderRadius: radius.tile, padding: 14 },
  methodText: { flex: 1, fontFamily: font.regular, fontSize: 13, lineHeight: 18 },
  pdfNote: { fontFamily: font.regular, fontSize: 13, textAlign: 'center' },
});
