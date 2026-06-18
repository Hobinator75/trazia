import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View } from 'react-native';

import { colors } from '@/theme/colors';

export interface TagInputProps {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
  maxLength?: number;
}

export function TagInput({
  value,
  onChange,
  placeholder,
  suggestions = [],
  maxLength = 32,
}: TagInputProps) {
  const [draft, setDraft] = useState('');
  const { t } = useTranslation();
  const effectivePlaceholder = placeholder ?? t('form.tag_placeholder');

  const commit = (raw: string) => {
    const tag = raw.trim();
    if (!tag) return;
    if (value.includes(tag)) {
      setDraft('');
      return;
    }
    onChange([...value, tag]);
    setDraft('');
  };

  const remove = (tag: string) => onChange(value.filter((t) => t !== tag));

  const visibleSuggestions = suggestions.filter((s) => !value.includes(s));

  return (
    <View>
      <View className="rounded-xl border border-border-light bg-surface-light px-2 py-2 dark:border-border-dark dark:bg-surface-dark">
        <View className="flex-row flex-wrap items-center gap-2">
          {value.map((tag) => (
            <Pressable
              key={tag}
              onPress={() => remove(tag)}
              accessibilityRole="button"
              accessibilityLabel={t('a11y.remove_tag', { tag })}
              className="flex-row items-center gap-1 rounded-full bg-primary/20 px-3 py-1"
            >
              <Text className="text-sm text-primary">{tag}</Text>
              <Ionicons name="close" size={14} color={colors.primary} />
            </Pressable>
          ))}
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={() => commit(draft)}
            placeholder={effectivePlaceholder}
            placeholderTextColor={colors.text.muted}
            maxLength={maxLength}
            returnKeyType="done"
            className="min-w-[100] flex-1 px-1 py-1 text-base text-text-dark dark:text-text-light"
            blurOnSubmit={false}
          />
        </View>
      </View>
      {visibleSuggestions.length > 0 ? (
        <View className="mt-2 flex-row flex-wrap gap-2">
          {visibleSuggestions.map((s) => (
            <Pressable
              key={s}
              onPress={() => commit(s)}
              className="rounded-full border border-border-light px-3 py-1 dark:border-border-dark"
            >
              <Text className="text-xs text-text-muted-light dark:text-text-muted">+ {s}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
