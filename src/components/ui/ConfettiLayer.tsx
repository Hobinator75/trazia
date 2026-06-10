import { useEffect, useRef, useState } from 'react';
import { Dimensions, View } from 'react-native';
import ConfettiCannon from 'react-native-confetti-cannon';

import { loadAchievements } from '@/lib/achievements/engine';
import { tierStyle } from '@/lib/achievements/tier';
import { useAchievementStore } from '@/stores/achievementStore';

interface Burst {
  id: number;
  particleCount: number;
  colors: string[];
}

const BURST_LIFETIME_MS = 2200;

export function ConfettiLayer() {
  const [bursts, setBursts] = useState<Burst[]>([]);
  const nextId = useRef(1);
  // Burst-expiry timers are tracked so unmount can clear them — otherwise
  // the 2.2s timeout fires setState on an unmounted component (audit B-2).
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    const pending = timers.current;
    const unsubscribe = useAchievementStore.getState().addListener((unlock) => {
      const achievement = loadAchievements().find((a) => a.id === unlock.achievementId);
      const tier = tierStyle(achievement?.tier);
      const burst: Burst = {
        id: nextId.current++,
        particleCount: tier.particles,
        colors: tier.palette,
      };
      setBursts((prev) => [...prev, burst]);
      const timer = setTimeout(() => {
        pending.delete(timer);
        setBursts((prev) => prev.filter((b) => b.id !== burst.id));
      }, BURST_LIFETIME_MS);
      pending.add(timer);
    });
    return () => {
      unsubscribe();
      pending.forEach((timer) => clearTimeout(timer));
      pending.clear();
    };
  }, []);

  if (bursts.length === 0) return null;

  const { width } = Dimensions.get('window');

  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
    >
      {bursts.map((burst) => (
        <ConfettiCannon
          key={burst.id}
          count={burst.particleCount}
          origin={{ x: width / 2, y: -10 }}
          fallSpeed={2800}
          fadeOut
          autoStart
          colors={burst.colors}
        />
      ))}
    </View>
  );
}
