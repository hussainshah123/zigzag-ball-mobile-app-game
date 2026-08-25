/**
 * Home-screen banner.
 *
 * Renders nothing unless a real banner unit is configured for this platform, so
 * a half-configured build can never hand the SDK an empty unit id (which throws
 * "BannerAd: 'unitId' expected a valid string unit ID").
 *
 * It also removes itself if the ad fails to load, so an unfilled banner leaves
 * no empty gap in the layout.
 */
import React, { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';

import { bannerUnitId } from './units';

export function AdBanner({ style }: { style?: StyleProp<ViewStyle> }) {
  const [failed, setFailed] = useState(false);
  const unitId = bannerUnitId();

  if (!unitId || failed) return null;

  return (
    <View style={style}>
      <BannerAd
        unitId={unitId}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
}
