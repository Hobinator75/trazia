import { describe, expect, it } from 'vitest';

import { decideAdConsent } from '../consent';

describe('decideAdConsent', () => {
  it('OBTAINED + personalization granted → personalized ads', () => {
    expect(decideAdConsent({ status: 'OBTAINED', selectPersonalisedAds: true })).toEqual({
      canRequestAds: true,
      personalizedAds: true,
    });
  });

  it('OBTAINED + personalization denied → ads, but non-personalized', () => {
    expect(decideAdConsent({ status: 'OBTAINED', selectPersonalisedAds: false })).toEqual({
      canRequestAds: true,
      personalizedAds: false,
    });
  });

  it('OBTAINED with unknown personalization choice → non-personalized (defensive)', () => {
    expect(decideAdConsent({ status: 'OBTAINED' })).toEqual({
      canRequestAds: true,
      personalizedAds: false,
    });
  });

  it('NOT_REQUIRED (outside EEA) → personalized ads allowed', () => {
    expect(decideAdConsent({ status: 'NOT_REQUIRED' })).toEqual({
      canRequestAds: true,
      personalizedAds: true,
    });
  });

  it('REQUIRED (not yet consented) → no ads', () => {
    expect(decideAdConsent({ status: 'REQUIRED' })).toEqual({
      canRequestAds: false,
      personalizedAds: false,
    });
  });

  it('UNKNOWN → no ads (defensive default)', () => {
    expect(decideAdConsent({ status: 'UNKNOWN' })).toEqual({
      canRequestAds: false,
      personalizedAds: false,
    });
  });

  it('never personalizes when ads are denied, even if a stray choice says true', () => {
    expect(decideAdConsent({ status: 'REQUIRED', selectPersonalisedAds: true })).toEqual({
      canRequestAds: false,
      personalizedAds: false,
    });
  });
});
