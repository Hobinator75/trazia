import { describe, expect, it } from 'vitest';

import {
  IMPRINT_DE,
  IMPRINT_EN,
  PRIVACY_POLICY_DE,
  PRIVACY_POLICY_EN,
  TERMS_DE,
  resolveImprint,
  resolvePrivacyPolicy,
} from '../content';

describe('legal content (DE)', () => {
  it('privacy policy mentions every embedded SDK by name', () => {
    // Sentry is intentionally absent at launch — crash reporting is
    // deferred to post-launch (see docs/post-launch-roadmap.md).
    expect(PRIVACY_POLICY_DE).not.toContain('Sentry');
    expect(PRIVACY_POLICY_DE).toContain('PostHog');
    expect(PRIVACY_POLICY_DE).toContain('AdMob');
    // IAP runs on pure Apple StoreKit now — no RevenueCat / third-party backend.
    expect(PRIVACY_POLICY_DE).not.toContain('RevenueCat');
    expect(PRIVACY_POLICY_DE).toContain('StoreKit');
    // Boarding-pass scan camera disclosure.
    expect(PRIVACY_POLICY_DE).toContain('Boardingpass');
    expect(PRIVACY_POLICY_DE).toContain('Kamera');
  });

  it('privacy policy promises a 14-day pre-announcement before crash reporting goes live', () => {
    expect(PRIVACY_POLICY_DE).toMatch(/14\s*Tage/);
  });

  it('privacy policy explains where to opt out of crash reports + analytics', () => {
    // The settings path matters — users have to find the toggles. Keep
    // these strings in sync with the actual menu labels in
    // app/(tabs)/profile/index.tsx.
    expect(PRIVACY_POLICY_DE).toContain('Crash-Reports senden');
    expect(PRIVACY_POLICY_DE).toContain('Anonyme Nutzungsstatistiken');
  });

  it('privacy policy describes the export + delete paths', () => {
    // Whitespace can wrap inside the markdown source — normalize before
    // matching so the assertion isn't tied to the line-break position.
    const normalized = PRIVACY_POLICY_DE.replace(/\s+/g, ' ');
    expect(normalized).toContain('Daten exportieren');
    expect(normalized).toContain('Alle Daten löschen');
  });

  it('privacy policy clarifies the ATT/IDFA stance', () => {
    expect(PRIVACY_POLICY_DE).toContain('ATT');
    expect(PRIVACY_POLICY_DE).toContain('IDFA');
  });

  it('imprint and terms are non-empty', () => {
    expect(IMPRINT_DE.length).toBeGreaterThan(50);
    expect(TERMS_DE.length).toBeGreaterThan(50);
  });

  it('imprint carries the full HVS contact block § 5 TMG requires', () => {
    expect(IMPRINT_DE).toContain('HVS - Hobrlant Vertrieb & Service');
    expect(IMPRINT_DE).toContain('Tim Hobrlant');
    expect(IMPRINT_DE).toContain('Döllstädtstraße 5');
    expect(IMPRINT_DE).toContain('99423 Weimar');
    expect(IMPRINT_DE).toContain('Deutschland');
  });

  it('legal documents route contact through info@trazia.app, not the private gmail', () => {
    for (const doc of [IMPRINT_DE, IMPRINT_EN, PRIVACY_POLICY_DE]) {
      expect(doc).toContain('info@trazia.app');
      expect(doc).not.toContain('tim.hobrlant@gmail.com');
    }
  });

  it('English imprint carries the translated HVS block', () => {
    expect(IMPRINT_EN).toContain('HVS - Hobrlant Vertrieb & Service');
    expect(IMPRINT_EN).toContain('represented by Tim Hobrlant');
    expect(IMPRINT_EN).toContain('Döllstädtstraße 5');
    expect(IMPRINT_EN).toContain('99423 Weimar');
    expect(IMPRINT_EN).toContain('Germany');
  });

  it('resolveImprint returns DE for de* locales and EN otherwise', () => {
    expect(resolveImprint('de')).toBe(IMPRINT_DE);
    expect(resolveImprint('de-DE')).toBe(IMPRINT_DE);
    expect(resolveImprint('de-AT')).toBe(IMPRINT_DE);
    expect(resolveImprint('en')).toBe(IMPRINT_EN);
    expect(resolveImprint('en-US')).toBe(IMPRINT_EN);
    expect(resolveImprint('fr-FR')).toBe(IMPRINT_EN);
    expect(resolveImprint(null)).toBe(IMPRINT_EN);
    expect(resolveImprint(undefined)).toBe(IMPRINT_EN);
  });
});

describe('legal content (EN privacy policy)', () => {
  it('mentions every embedded SDK / data stream by name', () => {
    expect(PRIVACY_POLICY_EN).not.toContain('Sentry');
    expect(PRIVACY_POLICY_EN).toContain('PostHog');
    expect(PRIVACY_POLICY_EN).toContain('AdMob');
    // IAP runs on pure Apple StoreKit now — no RevenueCat / third-party backend.
    expect(PRIVACY_POLICY_EN).not.toContain('RevenueCat');
    expect(PRIVACY_POLICY_EN).toContain('StoreKit');
    expect(PRIVACY_POLICY_EN).toContain('Photon');
    expect(PRIVACY_POLICY_EN).toContain('OpenStreetMap');
    // Boarding-pass scan camera disclosure.
    expect(PRIVACY_POLICY_EN).toContain('boarding pass');
    expect(PRIVACY_POLICY_EN).toContain('camera');
  });

  it('clarifies the ATT/IDFA stance like the DE version', () => {
    expect(PRIVACY_POLICY_EN).toContain('ATT');
    expect(PRIVACY_POLICY_EN).toContain('IDFA');
  });

  it('routes contact through info@trazia.app', () => {
    expect(PRIVACY_POLICY_EN).toContain('info@trazia.app');
    expect(PRIVACY_POLICY_EN).not.toContain('tim.hobrlant@gmail.com');
  });

  it('both policies disclose the Photon autocomplete stream', () => {
    expect(PRIVACY_POLICY_DE).toContain('Photon');
    expect(PRIVACY_POLICY_DE).toContain('photon.komoot.io');
    expect(PRIVACY_POLICY_EN).toContain('photon.komoot.io');
  });

  it('resolvePrivacyPolicy returns DE for de* locales and EN otherwise', () => {
    expect(resolvePrivacyPolicy('de')).toBe(PRIVACY_POLICY_DE);
    expect(resolvePrivacyPolicy('de-AT')).toBe(PRIVACY_POLICY_DE);
    expect(resolvePrivacyPolicy('en-US')).toBe(PRIVACY_POLICY_EN);
    expect(resolvePrivacyPolicy('fr-FR')).toBe(PRIVACY_POLICY_EN);
    expect(resolvePrivacyPolicy(null)).toBe(PRIVACY_POLICY_EN);
  });
});
