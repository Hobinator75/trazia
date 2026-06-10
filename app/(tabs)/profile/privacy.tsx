import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Markdown } from '@/components/ui/Markdown';
import { resolvePrivacyPolicy } from '@/lib/legal/content';

// Locale-aware: German users get the canonical DE policy, everyone else the
// EN version. Both are maintained in lib/legal/content.ts and mirrored in
// docs/privacy-policy-{de,en}.md — keep them in sync.
export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  const { i18n } = useTranslation();
  return (
    <ScrollView
      className="flex-1 bg-background-light dark:bg-background-dark"
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: insets.bottom + 32,
      }}
    >
      <Markdown source={resolvePrivacyPolicy(i18n.language)} />
    </ScrollView>
  );
}
