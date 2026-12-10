// Shared UI kit. Screens build from these instead of styling locally
// (report 3.4.4: "components are drawn from a shared library").
import { useState } from 'react';
import {
  ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { brand, contentColumn, font, mono, radius, space, type, useTheme } from '../theme/theme';

// ---------- layout ----------

export function Screen({ children, scroll = true, padded = true, edges = ['top'], contentStyle }) {
  const { colors } = useTheme();
  const inner = [contentColumn, padded ? { padding: space.md, paddingBottom: 120 } : { paddingBottom: 120 }];
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: colors.bg }}>
      {scroll ? (
        <ScrollView contentContainerStyle={[inner, contentStyle]} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

// Deep-teal header block used at the top of auth and scan screens.
export function HeroHeader({ title, subtitle, prompt, onBack, right, children }) {
  return (
    <View style={styles.hero}>
      <View style={styles.heroTop}>
        {onBack ? (
          <IconButton icon="arrow-back" onPress={onBack} color={brand.heroText} label="Go back" />
        ) : <View />}
        {right}
      </View>
      {/* Decorative "$ command" line: the title below says the same in plain words. */}
      {prompt ? (
        <Text aria-hidden style={{ fontFamily: mono, fontSize: 13, color: brand.accent, marginTop: space.sm }}>$ {prompt}</Text>
      ) : null}
      {title ? <Text style={[type.h1, { color: brand.heroText, marginTop: space.sm }]}>{title}</Text> : null}
      {subtitle ? <Text style={[type.small, { color: brand.heroMuted, marginTop: 6 }]}>{subtitle}</Text> : null}
      {children}
    </View>
  );
}

// Slate page header with rounded bottom corners, as on Home. Use inside
// <Screen padded={false} edges={[]}>; it handles the top safe area itself.
export function PageHero({ title, subtitle, onBack, right, children }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.pageHero, { paddingTop: insets.top + (onBack || right ? space.md : space.xl) }]}>
      {onBack || right ? (
        <View style={styles.heroTop}>
          {onBack ? <IconButton icon="arrow-back" onPress={onBack} color={brand.heroText} label="Go back" /> : <View />}
          {right}
        </View>
      ) : null}
      <Text role="heading" style={[styles.pageHeroTitle, { color: brand.heroText }]}>{title}</Text>
      {subtitle ? <Text style={[styles.pageHeroSub, { color: brand.heroMuted }]} numberOfLines={2}>{subtitle}</Text> : null}
      {children}
    </View>
  );
}

// White sheet with rounded top corners that overlaps a HeroHeader.
export function Sheet({ children, style }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.sheet, { backgroundColor: colors.bg }, style]}>{children}</View>
  );
}

// highlight = neon outline, used for the one card that needs attention.
export function Card({ children, style, onPress, tone, highlight }) {
  const { colors } = useTheme();
  const bg = tone ? colors[tone] : colors.card;
  const border = highlight ? colors.primary : colors.border;
  const content = (
    <View style={[styles.card, { backgroundColor: bg, borderColor: border, borderWidth: highlight ? 1.5 : 1 }, style]}>
      {children}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }}>
      {content}
    </Pressable>
  );
}

// Terminal-style section title: "> Recent scans". The ">" is decorative and
// hidden from screen readers; titles and links keep normal capitalisation.
export function SectionHeader({ title, actionLabel, onAction, style }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.sectionHeader, style]}>
      <Text role="heading" style={{ fontFamily: mono, fontSize: 14, color: colors.text }}>
        <Text aria-hidden style={{ color: colors.primary }}>&gt; </Text>{title}
      </Text>
      {actionLabel ? (
        <Pressable onPress={onAction} hitSlop={8} style={styles.row} accessibilityRole="button">
          <Text style={{ fontFamily: mono, fontSize: 12, color: colors.textMuted }}>{actionLabel}</Text>
          <Ionicons name="chevron-forward" size={13} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

// Page title with a small "$ command" line above it.
export function PageTitle({ prompt, title, subtitle, right, style }) {
  const { colors } = useTheme();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, marginTop: space.sm, marginBottom: space.md }, style]}>
      <View style={{ flex: 1 }}>
        {prompt ? <Text aria-hidden style={{ fontFamily: mono, fontSize: 12, color: colors.primary, marginBottom: 2 }}>$ {prompt}</Text> : null}
        <Text style={[type.h1, { color: colors.text }]}>{title}</Text>
        {subtitle ? <Text style={[type.small, { color: colors.textMuted }]} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

// Monospace text, for terminal-style labels and values.
export function Mono({ children, color, size = 13, style, ...rest }) {
  const { colors } = useTheme();
  return (
    <Text style={[{ fontFamily: mono, fontSize: size, lineHeight: size * 1.6, color: color || colors.text }, style]} {...rest}>
      {children}
    </Text>
  );
}

// Segmented bar like ▮▮▮▮▮▯▯▯▯▯ — `value` out of `max`.
export function BlockBar({ value, max = 100, segments = 20, color, height = 8 }) {
  const { colors } = useTheme();
  const filled = Math.round((Math.min(value, max) / max) * segments);
  return (
    <View style={{ flexDirection: 'row', gap: 2 }} accessibilityLabel={`${value} out of ${max}`}>
      {Array.from({ length: segments }, (_, i) => (
        <View key={i} style={{ flex: 1, height, borderRadius: 2, backgroundColor: i < filled ? (color || colors.primary) : colors.cardAlt }} />
      ))}
    </View>
  );
}

// ---------- text & badges ----------

export function T({ variant = 'body', color, style, children, ...rest }) {
  const { colors } = useTheme();
  return <Text style={[type[variant], { color: color || colors.text }, style]} {...rest}>{children}</Text>;
}

export function Muted({ variant = 'small', style, children }) {
  const { colors } = useTheme();
  return <Text style={[type[variant], { color: colors.textMuted }, style]}>{children}</Text>;
}

export function Pill({ label, icon, fg, bg, style }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }, style]}>
      {icon ? <Ionicons name={icon} size={13} color={fg} /> : null}
      <Text style={[type.label, { color: fg, fontSize: 12 }]}>{label}</Text>
    </View>
  );
}

// Risk is shown with colour + icon + text together (report: never colour alone).
export function RiskBadge({ level, label, style }) {
  const { colors } = useTheme();
  const r = colors.risk[level];
  return <Pill label={label || level} icon={r.icon} fg={r.fg} bg={r.bg} style={style} />;
}

export function DemoBadge() {
  const { colors } = useTheme();
  return <Pill label="Demo data" icon="flask" fg={colors.skyInk} bg={colors.sky} />;
}

// Clear warning shown above demo scan results, so sample findings are never
// mistaken for real ones (demo mode = no backend connected).
export function DemoNotice({ style }) {
  return (
    <View style={[{ marginBottom: space.md }, style]}>
      <Banner
        tone="peach"
        icon="flask"
        text="Sample data: this isn’t a real scan. These findings are made up to show how CyberTrace works, so don’t act on them."
      />
    </View>
  );
}

// Pastel circle with an icon in it.
export function IconBubble({ icon, tone = 'mint', size = 44 }) {
  const { colors } = useTheme();
  return (
    <View style={{
      width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center',
      backgroundColor: colors[tone],
    }}
    >
      <Ionicons name={icon} size={size * 0.45} color={colors[`${tone}Ink`]} />
    </View>
  );
}

// ---------- buttons ----------

export function Button({ label, onPress, variant = 'primary', icon, loading, disabled, style }) {
  const { colors } = useTheme();
  const v = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
    lime: { bg: colors.lime, fg: colors.onLime, border: colors.lime },
    secondary: { bg: 'transparent', fg: colors.text, border: colors.border },
    danger: { bg: 'transparent', fg: colors.danger, border: colors.danger },
    hero: { bg: brand.heroText, fg: brand.hero, border: brand.heroText },
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: v.bg, borderColor: v.border, opacity: off ? 0.55 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={v.fg} /> : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={v.fg} /> : null}
          <Text style={[type.bodyMedium, { color: v.fg, fontFamily: font.semibold }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, onPress, color, label, style }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityLabel={label} style={[styles.iconButton, style]}>
      <Ionicons name={icon} size={22} color={color || colors.text} />
    </Pressable>
  );
}

export function TextLink({ label, onPress, color, style }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={8}>
      <Text style={[type.label, { color: color || colors.primary }, style]}>{label}</Text>
    </Pressable>
  );
}

// ---------- forms ----------

export function Field({
  label, icon, value, onChangeText, placeholder, secure, error, onDark, style, ...rest
}) {
  const { colors } = useTheme();
  const [hidden, setHidden] = useState(!!secure);
  const [focused, setFocused] = useState(false);
  const c = onDark
    ? { label: brand.heroMuted, bg: brand.heroField, border: 'transparent', text: brand.heroText, ph: brand.heroMuted }
    : { label: colors.textMuted, bg: colors.card, border: colors.border, text: colors.text, ph: colors.textMuted };
  return (
    <View style={[{ gap: 6 }, style]}>
      {label ? <Text style={[type.label, { color: c.label }]}>{label}</Text> : null}
      <View style={[
        styles.field,
        { backgroundColor: c.bg, borderColor: error ? colors.danger : focused ? colors.primary : c.border },
      ]}
      >
        {icon ? <Ionicons name={icon} size={18} color={c.ph} /> : null}
        <TextInput
          style={[type.body, styles.input, { color: c.text }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={c.ph}
          secureTextEntry={hidden}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...rest}
        />
        {secure ? (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={8} accessibilityLabel="Show or hide password">
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={18} color={c.ph} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={[type.caption, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

// Two-option toggle, e.g. Email | Username.
export function Segmented({ options, value, onChange }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: colors.cardAlt }]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.segment, active && { backgroundColor: colors.card }]}
          >
            {o.icon ? <Ionicons name={o.icon} size={16} color={active ? colors.text : colors.textMuted} /> : null}
            <Text style={[type.label, { color: active ? colors.text : colors.textMuted }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Banner({ text, tone = 'sky', icon = 'information-circle' }) {
  const { colors } = useTheme();
  const fg = tone === 'danger' ? colors.danger : colors[`${tone}Ink`];
  const bg = tone === 'danger' ? colors.risk.HIGH.bg : colors[tone];
  return (
    <View style={[styles.banner, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={18} color={fg} />
      <Text style={[type.small, { color: fg, flex: 1 }]}>{text}</Text>
    </View>
  );
}

// Strength bar + checklist shown under a new-password field.
export function PasswordStrength({ password, strength, rules }) {
  const { colors } = useTheme();
  if (!password) return null;
  const tone = [colors.border, colors.risk.CRITICAL.fg, colors.risk.MEDIUM.fg, colors.risk.LOW.fg, colors.risk.LOW.fg][strength.score];
  return (
    <View style={{ gap: 8, marginTop: -4 }} accessibilityLabel={`Password strength: ${strength.label}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1, flexDirection: 'row', gap: 4 }}>
          {[1, 2, 3, 4].map((i) => (
            <View key={i} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= strength.score ? tone : colors.border }} />
          ))}
        </View>
        <Text style={[type.label, { color: tone, minWidth: 52, textAlign: 'right' }]}>{strength.label}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {rules.map((r) => {
          const ok = strength.passed.has(r.key);
          return (
            <View key={r.key} style={[styles.pill, { backgroundColor: ok ? colors.mint : colors.cardAlt }]}>
              <Ionicons name={ok ? 'checkmark' : 'ellipse-outline'} size={12} color={ok ? colors.mintInk : colors.textMuted} />
              <Text style={[type.caption, { color: ok ? colors.mintInk : colors.textMuted }]}>{r.label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ---------- lists ----------

export function ListRow({ icon, tone = 'mint', title, subtitle, onPress, right, danger, last }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress && !right}
      style={({ pressed }) => [
        styles.listRow,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
        pressed && onPress && { opacity: 0.7 },
      ]}
    >
      {icon ? <IconBubble icon={icon} tone={danger ? 'peach' : tone} size={38} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={[type.bodyMedium, { color: danger ? colors.danger : colors.text }]}>{title}</Text>
        {subtitle ? <Text style={[type.caption, { color: colors.textMuted }]}>{subtitle}</Text> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null)}
    </Pressable>
  );
}

export function Toggle({ value, onValueChange, disabled }) {
  const { colors } = useTheme();
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      trackColor={{ false: colors.border, true: colors.primary }}
      thumbColor={colors.card}
      activeThumbColor={colors.card}
    />
  );
}

export function EmptyState({ icon = 'scan', title, text, actionLabel, onAction }) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: space.xl, gap: space.sm }}>
      <IconBubble icon={icon} tone="lavender" size={64} />
      <T variant="h3" style={{ marginTop: space.sm, textAlign: 'center' }}>{title}</T>
      {text ? <Muted style={{ textAlign: 'center', maxWidth: 280 }}>{text}</Muted> : null}
      {actionLabel ? <Button label={actionLabel} onPress={onAction} icon="scan" style={{ marginTop: space.sm, alignSelf: 'stretch' }} /> : null}
    </Card>
  );
}

// ---------- dialogs ----------

// Confirmation dialog (works on web too, unlike Alert.alert with buttons).
export function ConfirmDialog({
  visible, title, message, confirmLabel = 'Confirm', destructive, onConfirm, onCancel, children,
}) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={[styles.overlay, { backgroundColor: colors.overlay }]} onPress={onCancel}>
        <Pressable style={[styles.dialog, { backgroundColor: colors.card }]} onPress={() => {}}>
          <T variant="h2">{title}</T>
          {message ? <Muted variant="body" style={{ marginTop: space.sm }}>{message}</Muted> : null}
          {children}
          <View style={{ gap: space.sm, marginTop: space.lg }}>
            {onConfirm ? (
              <Button label={confirmLabel} variant={destructive ? 'danger' : 'primary'} onPress={onConfirm} />
            ) : null}
            <Button label={onConfirm ? 'Cancel' : 'Close'} variant="secondary" onPress={onCancel} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function formatDate(iso, withTime = false) {
  const d = new Date(iso);
  const opts = { day: 'numeric', month: 'short', year: 'numeric' };
  if (withTime) Object.assign(opts, { hour: 'numeric', minute: '2-digit' });
  return d.toLocaleString('en-AU', opts);
}

export function timeAgo(iso) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days} d ago`;
  return formatDate(iso);
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  hero: {
    ...contentColumn,
    backgroundColor: brand.hero,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.xl + space.md,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 40 },
  pageHero: {
    ...contentColumn,
    backgroundColor: brand.hero,
    paddingHorizontal: space.lg,
    paddingBottom: space.lg + 4,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  pageHeroTitle: { fontFamily: font.extrabold, fontSize: 26, lineHeight: 32, marginTop: space.sm },
  pageHeroSub: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, marginTop: 4 },
  sheet: {
    ...contentColumn,
    marginTop: -space.lg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: space.lg,
    flexGrow: 1,
  },
  card: { borderRadius: radius.tile, padding: space.md + 2 },
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: space.lg, marginBottom: space.sm + 4,
  },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill,
  },
  button: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    minHeight: 52, paddingHorizontal: space.lg, borderRadius: radius.button, borderWidth: 1.5,
  },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderWidth: 1.5, borderRadius: radius.input, paddingHorizontal: 14, minHeight: 52,
  },
  input: { flex: 1, paddingVertical: 12, outlineStyle: 'none' },
  segmented: { flexDirection: 'row', padding: 4, borderRadius: radius.input + 2, gap: 4 },
  segment: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: radius.input - 2,
  },
  banner: {
    flexDirection: 'row', gap: 10, padding: 14, borderRadius: radius.tile, alignItems: 'flex-start',
  },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  overlay: { flex: 1, justifyContent: 'center', padding: space.lg },
  dialog: { borderRadius: radius.card, padding: space.lg, maxWidth: 420, width: '100%', alignSelf: 'center' },
});
