import { Redirect, useLocalSearchParams } from 'expo-router';

export default function MapJourneyDetailRedirect() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Empty/missing id used to render a permanent blank screen (audit 3.3);
  // fall back to the map tab instead.
  if (!id) return <Redirect href="/map" />;
  return <Redirect href={{ pathname: '/journeys/[id]', params: { id } }} />;
}
