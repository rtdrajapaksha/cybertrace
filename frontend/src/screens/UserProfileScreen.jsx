// Profile: slate header with your avatar, name and activity, then account
// actions (edit name, change password, settings, log out).
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Banner, ConfirmDialog, Field, IconButton, ListRow, PageHero, PasswordStrength, Screen, formatDate,
} from '../components/ui';
import { brand, font, radius, space, useTheme } from '../theme/theme';
import { useAuth } from '../state/authStore';
import { useScans } from '../state/scanStore';
import {
  PASSWORD_RULES, changePassword, passwordStrength, signOut, updateProfile,
} from '../services/authService';

export default function UserProfileScreen({ navigation }) {
  const { colors } = useTheme();
  const { user, profile, setProfile } = useAuth();
  const { scans } = useScans();
  const [dialog, setDialog] = useState(null); // 'name' | 'password' | 'logout'
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const fullName = profile ? `${profile.first_name} ${profile.last_name}`.trim() : '';
  const name = fullName || user?.email?.split('@')[0] || 'You';
  const initials = name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  const findings = scans.reduce((n, s) => n + s.results.length, 0);
  const tipsDone = scans.reduce((n, s) => n + s.completedTips.length, 0);

  const open = (which) => {
    setError(''); setToast('');
    if (which === 'name') { setFirst(profile?.first_name || ''); setLast(profile?.last_name || ''); }
    if (which === 'password') setPassword('');
    setDialog(which);
  };

  const saveName = async () => {
    if (!first.trim() || !last.trim()) return setError('Please enter your first and last name.');
    try {
      const updated = await updateProfile(user.id, { first_name: first.trim(), last_name: last.trim() });
      setProfile(updated); setDialog(null); setToast('Your name was updated.');
    } catch (e) { setError(e.message); }
  };

  const savePassword = async () => {
    try {
      await changePassword(password);
      setDialog(null); setToast('Your password was changed.');
    } catch (e) { setError(e.message); }
  };

  return (
    <Screen padded={false} edges={[]}>
      <PageHero
        title="Profile"
        right={<IconButton icon="settings-outline" color={brand.heroText} onPress={() => navigation.navigate('Settings')} label="Open settings" />}
      >
        <View style={styles.idRow}>
          <View style={[styles.avatar, { backgroundColor: brand.accent }]}>
            <Text style={[styles.initials, { color: brand.hero }]}>{initials}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.name, { color: brand.heroText }]} numberOfLines={1}>{name}</Text>
            <Text style={[styles.email, { color: brand.heroMuted }]} numberOfLines={1}>{user?.email}</Text>
            <View style={styles.pills}>
              <View style={[styles.pill, { backgroundColor: brand.heroField }]}>
                <Ionicons name="checkmark-circle" size={13} color={brand.accent} />
                <Text style={[styles.pillText, { color: brand.heroText }]}>Verified email</Text>
              </View>
              {profile?.created_at ? (
                <View style={[styles.pill, { backgroundColor: brand.heroField }]}>
                  <Text style={[styles.pillText, { color: brand.heroText }]}>Since {formatDate(profile.created_at)}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        <View style={[styles.stats, { backgroundColor: brand.heroField }]}>
          {[
            { label: 'Scans', value: scans.length },
            { label: 'Findings', value: findings },
            { label: 'Tips done', value: tipsDone },
          ].map((s, i) => (
            <View key={s.label} style={[styles.stat, i > 0 && { borderLeftWidth: 1, borderLeftColor: brand.hero }]}>
              <Text style={[styles.statValue, { color: brand.accent }]}>{s.value}</Text>
              <Text style={[styles.statLabel, { color: brand.heroMuted }]}>{s.label}</Text>
            </View>
          ))}
        </View>
      </PageHero>

      <View style={styles.body}>
        {toast ? <Banner tone="mint" icon="checkmark-circle" text={toast} /> : null}

        <Text role="heading" style={[styles.groupTitle, { color: colors.text }]}>Account</Text>
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <ListRow icon="person-outline" tone="lavender" title="Edit name" subtitle="Update how your name appears" onPress={() => open('name')} />
          <ListRow icon="key-outline" tone="peach" title="Change password" subtitle="Set a new password for your account" onPress={() => open('password')} />
          <ListRow icon="settings-outline" tone="sky" title="Settings" subtitle="Appearance, notifications and data" onPress={() => navigation.navigate('Settings')} last={profile?.role !== 'admin'} />
          {profile?.role === 'admin' ? (
            <ListRow icon="shield-checkmark-outline" tone="peach" title="Admin dashboard" subtitle="Users, sign-ups and activity" onPress={() => navigation.navigate('Admin')} last />
          ) : null}
        </View>

        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <ListRow icon="log-out-outline" title="Log out" subtitle="End your session on this device" danger onPress={() => open('logout')} last />
        </View>
      </View>

      <ConfirmDialog
        visible={dialog === 'name'}
        title="Edit name"
        confirmLabel="Save"
        onCancel={() => setDialog(null)}
        onConfirm={saveName}
      >
        <View style={{ gap: space.md, marginTop: space.md }}>
          <Field label="First name" value={first} onChangeText={setFirst} />
          <Field label="Last name" value={last} onChangeText={setLast} />
          {error ? <Banner tone="danger" icon="alert-circle" text={error} /> : null}
        </View>
      </ConfirmDialog>

      <ConfirmDialog
        visible={dialog === 'password'}
        title="Change password"
        message="Use 8+ characters with at least 3 of: lowercase, uppercase, number, symbol. A password you don’t use anywhere else is best."
        confirmLabel="Change password"
        onCancel={() => setDialog(null)}
        onConfirm={savePassword}
      >
        <View style={{ gap: space.md, marginTop: space.md }}>
          <Field label="New password" icon="lock-closed-outline" value={password} onChangeText={setPassword} secure autoComplete="new-password" />
          <PasswordStrength password={password} strength={passwordStrength(password)} rules={PASSWORD_RULES} />
          {error ? <Banner tone="danger" icon="alert-circle" text={error} /> : null}
        </View>
      </ConfirmDialog>

      <ConfirmDialog
        visible={dialog === 'logout'}
        title="Log out?"
        message="You’ll need your email and password to log back in."
        confirmLabel="Log out"
        destructive
        onCancel={() => setDialog(null)}
        onConfirm={() => { setDialog(null); signOut().catch(() => {}); }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  idRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: space.md },
  avatar: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  initials: { fontFamily: font.extrabold, fontSize: 26 },
  name: { fontFamily: font.extrabold, fontSize: 20, lineHeight: 26 },
  email: { fontFamily: font.regular, fontSize: 14 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 },
  pillText: { fontFamily: font.semibold, fontSize: 12 },
  stats: { flexDirection: 'row', marginTop: space.lg, paddingVertical: 14, borderRadius: radius.tile },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontFamily: font.extrabold, fontSize: 24 },
  statLabel: { fontFamily: font.medium, fontSize: 12, marginTop: 2 },
  body: { padding: space.md, paddingTop: space.lg, gap: space.md },
  groupTitle: { fontFamily: font.extrabold, fontSize: 17, marginTop: space.xs },
  card: { borderRadius: radius.card, paddingHorizontal: space.md, paddingVertical: 4 },
});
