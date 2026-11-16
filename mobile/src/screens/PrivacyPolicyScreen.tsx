import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { colors } from '../theme';

const EFFECTIVE_DATE = '16 November 2026';
const CONTACT_EMAIL = 'briankagisokingsley@gmail.com';

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: 'Who we are',
    body: [
      'SuperApp is a community app that lets a brand share posts, reels, statuses and events with its fans, chat with them, and sell merchandise. It is operated by Brian Kagiso Kingsley Sekgobela in Limpopo, South Africa. In this policy, "we" means the operator of SuperApp, and "the brand" means the organisation whose community you join inside the app.',
    ],
  },
  {
    title: 'What we collect',
    body: [
      'Account details: your email address, your chosen username and your password. Passwords are handled by our authentication provider and are never stored by us in readable form.',
      'Profile: an optional profile photo you choose to upload.',
      'Content you create: comments, reactions, reports, chat messages, and any photos, videos, voice notes or PDF files you send in chat.',
      'Shop activity: if you buy merchandise, the items you order, your delivery area, and the order and payment status. Card payments are processed by Paystack; we do not see or store your card number.',
      'Notifications: if you allow notifications, a push token for your device so we can send you replies and updates.',
      'Technical data: basic server logs such as request times and error details, used to keep the service running and fix problems.',
    ],
  },
  {
    title: 'How we use it',
    body: [
      'To create and secure your account, show your comments and messages, deliver chat and notifications, process and fulfil shop orders and refunds, handle reports of harmful content, and keep the app working and safe.',
      'We do not sell your personal information, and we do not use it for advertising.',
    ],
  },
  {
    title: 'Who can see your information',
    body: [
      'Your username, profile photo, comments and reactions are visible to other users of the brand community. Your chat messages are visible to you and to the brand administrators. Statuses disappear after 24 hours.',
      'Content you post can be downloaded or shared by others, because sharing is part of how the app works.',
    ],
  },
  {
    title: 'Service providers',
    body: [
      'We rely on trusted providers to run SuperApp: Supabase (accounts, database and file storage), Render (hosting of our server), Expo and Google Firebase (push notifications), and Paystack (payments for shop orders). They process data only to provide their service to us. Some of them store data outside South Africa.',
    ],
  },
  {
    title: 'Keeping data safe',
    body: [
      'Data travels over encrypted connections, and access to our database is restricted. No system is perfectly secure, so please use a strong password that you do not use anywhere else.',
    ],
  },
  {
    title: 'Your choices and your rights',
    body: [
      'You can change or remove your profile photo and delete your own messages inside the app. You can delete your account from the Profile screen. Deleting your account removes your login and personal information; your past comments and messages may remain visible to others but will show as "deleted_user".',
      'Under the Protection of Personal Information Act (POPIA) you may ask to see the personal information we hold about you, ask us to correct it, or object to how we use it. Contact us using the details below.',
    ],
  },
  {
    title: 'How long we keep data',
    body: [
      'We keep your information while your account is active. Order records may be kept for as long as needed for refunds, accounting and legal reasons. Technical logs are kept only for a short period.',
    ],
  },
  {
    title: 'Children',
    body: [
      'SuperApp is not intended for children under 13, and we do not knowingly collect their personal information. If you believe a child has given us personal information, contact us and we will remove it.',
    ],
  },
  {
    title: 'Changes to this policy',
    body: [
      'We may update this policy as the app changes. The effective date at the top shows when it was last updated.',
    ],
  },
  {
    title: 'Contact us',
    body: ['Questions, requests or complaints about your privacy: ' + CONTACT_EMAIL],
  },
];

export default function PrivacyPolicyScreen({ standalone = false }: { standalone?: boolean }) {
  const openApp = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.assign('/');
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.column}>
        {standalone && (
          <TouchableOpacity onPress={openApp}>
            <Text style={styles.openApp}>Open SuperApp</Text>
          </TouchableOpacity>
        )}
        <Text style={styles.title}>Privacy Policy</Text>
        <Text style={styles.date}>Effective {EFFECTIVE_DATE}</Text>
        {SECTIONS.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.heading}>{section.title}</Text>
            {section.body.map((paragraph, i) => (
              <Text key={i} style={styles.paragraph}>
                {paragraph}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { padding: 20, paddingBottom: 48, alignItems: 'center' },
  column: { width: '100%', maxWidth: 720 },
  openApp: { color: colors.accent, fontSize: 15, fontWeight: '600', marginBottom: 16 },
  title: { color: colors.white, fontSize: 26, fontWeight: '700' },
  date: { color: colors.textSecondary, fontSize: 13, marginTop: 4, marginBottom: 12 },
  section: { marginTop: 20 },
  heading: { color: colors.white, fontSize: 17, fontWeight: '600', marginBottom: 8 },
  paragraph: { color: colors.textPrimary, fontSize: 15, lineHeight: 22, marginBottom: 10 },
});

export function PrivacyPolicyRoute() {
  return <PrivacyPolicyScreen />;
}
