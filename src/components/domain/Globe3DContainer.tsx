import { Component, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { JourneyWithRefs } from '@/db/repositories/journey.repository';

import { Globe3D } from './Globe3D';
import { MapView2D } from './MapView2D';

interface State {
  failed: boolean;
  errorMessage: string | null;
  dismissed: boolean;
}

// Wraps Globe3D so a three.js / expo-gl bring-up crash falls back to the
// 2D map instead of bubbling up to the root ErrorBoundary. In the rare
// event that the WebGL renderer / EXGL bridge / texture upload throws,
// the user sees the 2D fallback plus a small toast-style banner with
// the underlying error message so we can iterate on the polyfill /
// loader without a round-trip through TestFlight logs.
export class Globe3DContainer extends Component<
  { journeys: JourneyWithRefs[]; active?: boolean },
  State
> {
  override state: State = { failed: false, errorMessage: null, dismissed: false };

  static getDerivedStateFromError(error: Error): State {
    return { failed: true, errorMessage: error.message, dismissed: false };
  }

  override componentDidCatch(error: Error, info: { componentStack?: string }): void {
    // Hermes Release builds drop the stack property name; keep both so dev
    // logging stays useful even when the error is a plain string.
    console.error(
      '[Globe3D] crashed, falling back to 2D map:',
      error.message,
      info?.componentStack ?? error.stack,
    );
  }

  override render(): ReactNode {
    if (this.state.failed) {
      return (
        <View style={{ flex: 1 }}>
          <MapView2D journeys={this.props.journeys} />
          {!this.state.dismissed && this.state.errorMessage ? (
            <Pressable
              onPress={() => this.setState({ dismissed: true })}
              style={{
                position: 'absolute',
                left: 16,
                right: 16,
                bottom: 32,
                backgroundColor: 'rgba(220, 38, 38, 0.92)',
                borderRadius: 12,
                padding: 12,
              }}
            >
              <Text style={{ color: 'white', fontSize: 11, fontWeight: '600' }}>
                3D-Globe-Fehler (tippen, um zu schließen)
              </Text>
              <Text style={{ color: 'white', fontSize: 11, marginTop: 4 }} numberOfLines={4}>
                {this.state.errorMessage}
              </Text>
            </Pressable>
          ) : null}
        </View>
      );
    }
    return <Globe3D journeys={this.props.journeys} active={this.props.active ?? true} />;
  }
}
