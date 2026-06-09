import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { TextField } from '@/components/ui/FormField';
import {
  MIN_QUERY_LENGTH,
  searchPlaces,
  type PlaceSuggestion,
} from '@/lib/geocode/photon';
import { debounce } from '@/lib/util/debounce';
import { colors } from '@/theme/colors';

const DEBOUNCE_MS = 300;

export interface PlaceAutocompleteFieldProps {
  value: string;
  // Free-text edit by the user (no coordinates known).
  onChangeText: (text: string) => void;
  // A suggestion was picked: fill the readable label and capture coordinates.
  onSelectSuggestion: (suggestion: PlaceSuggestion) => void;
  placeholder?: string;
  invalid?: boolean;
}

// Text field with OSM/Photon-backed place suggestions. Offline-first: any
// lookup failure simply yields no suggestions; the user can always keep their
// free text, and nothing here can block saving. Stale responses are dropped
// via a request counter, and the loading flag always clears (no endless
// spinner).
export function PlaceAutocompleteField({
  value,
  onChangeText,
  onSelectSuggestion,
  placeholder,
  invalid,
}: PlaceAutocompleteFieldProps) {
  const { t, i18n } = useTranslation();
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const reqId = useRef(0);

  const lang = i18n.language?.startsWith('de') ? 'de' : 'en';

  const runSearch = useCallback(
    async (query: string) => {
      const id = ++reqId.current;
      if (query.trim().length < MIN_QUERY_LENGTH) {
        setSuggestions([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      const results = await searchPlaces(query, { lang });
      if (id !== reqId.current) return; // a newer keystroke superseded this one
      setSuggestions(results);
      setLoading(false);
    },
    [lang],
  );

  const debouncedSearch = useMemo(
    () => debounce((query: string) => void runSearch(query), DEBOUNCE_MS),
    [runSearch],
  );

  useEffect(() => () => debouncedSearch.cancel(), [debouncedSearch]);

  const handleChange = (text: string) => {
    onChangeText(text);
    setOpen(true);
    if (text.trim().length < MIN_QUERY_LENGTH) {
      reqId.current += 1; // invalidate any in-flight request
      setSuggestions([]);
      setLoading(false);
      debouncedSearch.cancel();
      return;
    }
    debouncedSearch(text);
  };

  const handleSelect = (suggestion: PlaceSuggestion) => {
    debouncedSearch.cancel();
    reqId.current += 1;
    onSelectSuggestion(suggestion);
    setSuggestions([]);
    setLoading(false);
    setOpen(false);
  };

  const showDropdown = open && (loading || suggestions.length > 0);

  return (
    <View>
      <TextField
        value={value}
        onChangeText={handleChange}
        placeholder={placeholder}
        invalid={invalid}
        autoCorrect={false}
      />

      {showDropdown ? (
        <View className="mt-1 overflow-hidden rounded-xl border border-border-light dark:border-border-dark bg-surface-light dark:bg-surface-dark">
          {loading && suggestions.length === 0 ? (
            <View className="flex-row items-center gap-2 px-3 py-3">
              <ActivityIndicator size="small" color={colors.primary} />
              <Text className="text-sm text-text-muted-light dark:text-text-muted">
                {t('add_journey.place_searching')}
              </Text>
            </View>
          ) : (
            suggestions.map((s, idx) => (
              <Pressable
                key={s.id}
                onPress={() => handleSelect(s)}
                className={`px-3 py-3 active:bg-background-light dark:active:bg-background-dark ${
                  idx > 0 ? 'border-t border-border-light dark:border-border-dark' : ''
                }`}
              >
                <Text className="text-base text-text-dark dark:text-text-light" numberOfLines={1}>
                  {s.name}
                </Text>
                {s.label !== s.name ? (
                  <Text
                    className="text-xs text-text-muted-light dark:text-text-muted"
                    numberOfLines={1}
                  >
                    {s.label}
                  </Text>
                ) : null}
              </Pressable>
            ))
          )}

          {suggestions.length > 0 ? (
            <View className="border-t border-border-light dark:border-border-dark px-3 py-2">
              <Text className="text-[10px] text-text-muted-light dark:text-text-muted">
                {t('add_journey.place_attribution')}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
