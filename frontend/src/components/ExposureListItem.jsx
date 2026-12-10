// One exposure finding as a white card: what was found, where, how serious,
// and which details were exposed.
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { font, radius, space, useTheme } from '../theme/theme';
import { CATEGORY_COPY } from '../utils/riskScoring';

const SEVERITY_LABEL = { HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };

export default function ExposureListItem({ finding }) {
  const { colors } = useTheme();
  const cat = CATEGORY_COPY[finding.category];
  const risk = colors.risk[finding.severity];
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.top}>
        <View style={[styles.icon, { backgroundColor: colors[cat.tone] }]}>
          <Ionicons name={cat.icon} size={19} color={colors[`${cat.tone}Ink`]} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>{finding.title}</Text>
          <Text style={[styles.source, { color: colors.textMuted }]}>{finding.source}</Text>
        </View>
        <View style={[styles.sev, { backgroundColor: risk.bg }]}>
          <Text style={[styles.sevText, { color: risk.fg }]}>{SEVERITY_LABEL[finding.severity]}</Text>
        </View>
      </View>
      {finding.exposed.length ? (
        <View style={styles.tags}>
          <Text style={[styles.tagsLabel, { color: colors.textMuted }]}>Exposed:</Text>
          {finding.exposed.map((e) => (
            <View key={e} style={[styles.tag, { backgroundColor: colors.bg }]}>
              <Text style={[styles.tagText, { color: colors.text }]}>{e}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, padding: space.md, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: font.bold, fontSize: 15, lineHeight: 20 },
  source: { fontFamily: font.regular, fontSize: 13, marginTop: 1 },
  sev: { borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 },
  sevText: { fontFamily: font.bold, fontSize: 12 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  tagsLabel: { fontFamily: font.semibold, fontSize: 12, marginRight: 2 },
  tag: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  tagText: { fontFamily: font.medium, fontSize: 12 },
});
