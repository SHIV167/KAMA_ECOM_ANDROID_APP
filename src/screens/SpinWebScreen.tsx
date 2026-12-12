import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Animated, Dimensions, Easing, Pressable, Text, View, StyleSheet, StatusBar } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import Svg, { Circle, G, Path, Polygon, Text as SvgText, TSpan } from 'react-native-svg';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiRequest } from '../lib/api';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';

type RouteParams = {
  campaignId: string;
};

type Prize = {
  title: string;
  description?: string;
  imageUrl?: string;
  weight?: number;
  prizeType?: 'coupon' | 'product' | 'credit';
  payload?: string | number;
  quantity?: number;
};

type SpinCampaign = {
  _id: string;
  name: string;
  description?: string;
  maxSpinsPerUser?: number;
  prizes: Prize[];
};

const PRIZE_COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F', '#BB8FCE', '#82E0AA'];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const angleRad = ((angleDeg - 90) * Math.PI) / 180.0;
  return {
    x: cx + r * Math.cos(angleRad),
    y: cy + r * Math.sin(angleRad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
}

export default function SpinWebScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { campaignId } = (route.params || {}) as RouteParams;

  const { isAuthenticated } = useSelector((s: RootState) => s.auth);

  const { data: campaign, isLoading, error } = useQuery<SpinCampaign>({
    queryKey: [`/api/spin-campaigns/${campaignId}`],
    queryFn: async () => apiRequest<SpinCampaign>('GET', `/api/spin-campaigns/${campaignId}`, undefined, { auth: false }),
    enabled: Boolean(campaignId),
  });

  const spinMutation = useMutation({
    mutationFn: async () => apiRequest<Prize>('POST', `/api/spin-campaigns/${campaignId}/spin`),
  });

  const { width, height } = Dimensions.get('window');
  // Calculate wheel size based on available space
  // Header: ~56px, Button area: ~100px, Padding: 32px
  const headerHeight = 56;
  const buttonAreaHeight = 100;
  const padding = 32;
  const availableHeight = height - headerHeight - buttonAreaHeight - padding;
  const availableWidth = width - 32;
  const wheelSize = Math.min(availableWidth, availableHeight, 300);
  const wheelRadius = wheelSize / 2;

  const rotation = useRef(new Animated.Value(0)).current;
  const [isSpinning, setIsSpinning] = useState(false);
  const [winnerPrize, setWinnerPrize] = useState<Prize | null>(null);
  const [showWinDialog, setShowWinDialog] = useState(false);
  const rotationAccum = useRef(0);

  useEffect(() => {
    const sub = rotation.addListener(() => {
      // no-op; keep listener so Animated doesn't warn on some RN versions
    });
    return () => {
      rotation.removeListener(sub);
    };
  }, [rotation]);

  const prizes = campaign?.prizes || [];
  const sectorAngle = prizes.length > 0 ? 360 / prizes.length : 0;

  const getLabelLines = (label: string): [string, string?] => {
    const clean = String(label || '').trim();
    if (!clean) return [''];
    const words = clean.split(/\s+/g);
    if (words.length === 1) {
      const one = words[0];
      return one.length > 12 ? [`${one.slice(0, 12)}…`] : [one];
    }

    const line1: string[] = [];
    const line2: string[] = [];
    for (const w of words) {
      const target = line1.join(' ').length < 12 ? line1 : line2;
      target.push(w);
    }

    const l1 = line1.join(' ').trim();
    const l2 = line2.join(' ').trim();
    const capped2 = l2.length > 12 ? `${l2.slice(0, 12)}…` : l2;
    return capped2 ? [l1, capped2] : [l1];
  };

  const wheelRotate = rotation.interpolate({
    inputRange: [0, 360],
    outputRange: ['0deg', '360deg'],
  });

  const onSpinPress = async () => {
    if (!campaign || prizes.length === 0) return;
    if (!isAuthenticated) {
      navigation.navigate('Login');
      return;
    }
    if (isSpinning || spinMutation.isPending) return;

    try {
      setIsSpinning(true);
      setShowWinDialog(false);
      setWinnerPrize(null);

      const prize = await spinMutation.mutateAsync();
      setWinnerPrize(prize);

      const prizeIndex = prizes.findIndex((p) => p.title === prize.title);
      const safeIndex = prizeIndex >= 0 ? prizeIndex : 0;

      const extraRotations = 5 + Math.random() * 5;
      const targetRotation = 360 - safeIndex * sectorAngle + 360 * extraRotations;

      rotationAccum.current += targetRotation;
      rotation.setValue(rotationAccum.current % 360);

      Animated.timing(rotation, {
        toValue: rotationAccum.current,
        duration: 5000,
        easing: Easing.bezier(0.45, 0.05, 0.55, 0.95),
        useNativeDriver: true,
      }).start(({ finished }) => {
        setIsSpinning(false);
        if (finished) setShowWinDialog(true);
      });
    } catch {
      setIsSpinning(false);
    }
  };

  const wheelSegments = useMemo(() => {
    if (!prizes.length) return [] as Array<{ d: string; color: string; label: string; labelAngle: number }>;
    return prizes.map((p, i) => {
      const start = i * sectorAngle;
      const end = start + sectorAngle;
      return {
        d: describeArc(wheelRadius, wheelRadius, wheelRadius - 8, start, end),
        color: PRIZE_COLORS[i % PRIZE_COLORS.length],
        label: String(p.title || ''),
        labelAngle: start + sectorAngle / 2,
      };
    });
  }, [prizes, sectorAngle, wheelRadius]);

  return (
    <View style={styles.fullScreen}>
      <StatusBar barStyle="light-content" backgroundColor="rgba(0,0,0,0.85)" />
      
      {/* Header - Fixed at top */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          {campaign && !isLoading && (
            <Text style={styles.headerTitle} numberOfLines={1}>
              {campaign.name}
            </Text>
          )}
        </View>
        <Pressable
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.closeButton}
        >
          <Ionicons name="close" size={22} color="#111827" />
        </Pressable>
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        {isLoading ? (
          <View style={styles.centerContent}>
            <ActivityIndicator size="large" color="#fbbf24" />
            <Text style={styles.loadingText}>Loading...</Text>
          </View>
        ) : error ? (
          <View style={styles.centerContent}>
            <View style={styles.errorIcon}>
              <Ionicons name="alert-circle-outline" size={32} color="#dc2626" />
            </View>
            <Text style={styles.errorTitle}>Unable to load</Text>
            <Text style={styles.errorText}>{error instanceof Error ? error.message : 'Please try again.'}</Text>
          </View>
        ) : !campaign ? (
          <View style={styles.centerContent}>
            <View style={styles.errorIcon}>
              <Ionicons name="help-circle-outline" size={32} color="#6b7280" />
            </View>
            <Text style={styles.errorTitle}>Campaign not found</Text>
          </View>
        ) : (
          <View style={styles.gameContainer}>
            {/* Campaign Description */}
            {!!campaign.description && (
              <Text style={styles.description} numberOfLines={2}>
                {campaign.description}
              </Text>
            )}

            {!isAuthenticated ? (
              <View style={styles.centerContent}>
                <View style={styles.loginIconBg}>
                  <Ionicons name="log-in-outline" size={36} color="#fbbf24" />
                </View>
                <Text style={styles.loginTitle}>Login Required</Text>
                <Text style={styles.loginText}>
                  Please login to spin the wheel and win exciting prizes!
                </Text>
                <Pressable
                  onPress={() => navigation.navigate('Login')}
                  style={styles.loginButton}
                >
                  <Ionicons name="log-in-outline" size={20} color="#1e1b4b" />
                  <Text style={styles.loginButtonText}>Login / Register</Text>
                </Pressable>
              </View>
            ) : (
              <>
                {/* Spin Wheel - Centered in available space */}
                <View style={styles.wheelContainer}>
                  <View style={[styles.wheelWrapper, { width: wheelSize, height: wheelSize + 20 }]}>
                    {/* Pointer */}
                    <View style={styles.pointer}>
                      <Svg width={28} height={32}>
                        <Polygon points="14,32 0,0 28,0" fill="#fbbf24" />
                      </Svg>
                    </View>

                    {/* Wheel SVG */}
                    <Animated.View style={[styles.wheelSvg, { transform: [{ rotate: wheelRotate }] }]}>
                      <Svg width={wheelSize} height={wheelSize}>
                        <G>
                          {wheelSegments.map((seg, idx) => {
                            const labelLines = getLabelLines(seg.label);
                            const pos = polarToCartesian(wheelRadius, wheelRadius, wheelRadius - 78, seg.labelAngle);
                            const rotate = seg.labelAngle;
                            return (
                              <G key={idx}>
                                <Path d={seg.d} fill={seg.color} stroke="#ffffff44" strokeWidth={2} />
                                <SvgText
                                  x={pos.x}
                                  y={pos.y}
                                  fill="#ffffff"
                                  fontSize={12}
                                  fontWeight="bold"
                                  textAnchor="middle"
                                  alignmentBaseline="middle"
                                  transform={`rotate(${rotate} ${pos.x} ${pos.y})`}
                                >
                                  <TSpan x={pos.x} dy={labelLines.length > 1 ? -5 : 0}>
                                    {labelLines[0]}
                                  </TSpan>
                                  {labelLines[1] ? (
                                    <TSpan x={pos.x} dy={14}>
                                      {labelLines[1]}
                                    </TSpan>
                                  ) : null}
                                </SvgText>
                              </G>
                            );
                          })}
                          <Circle cx={wheelRadius} cy={wheelRadius} r={wheelRadius - 4} stroke="#fbbf24" strokeWidth={8} fill="transparent" />
                          <Circle cx={wheelRadius} cy={wheelRadius} r={40} fill="#ffffff" />
                          <Circle cx={wheelRadius} cy={wheelRadius} r={32} fill="#fbbf24" />
                        </G>
                      </Svg>
                    </Animated.View>

                    {/* Center icon */}
                    <View style={styles.centerIcon} pointerEvents="none">
                      <View style={styles.centerIconBg}>
                        <Ionicons name="star" size={26} color="#fbbf24" />
                      </View>
                    </View>
                  </View>
                </View>

                {/* Spin Button */}
                <View style={styles.buttonContainer}>
                  {!!spinMutation.error && (
                    <Text style={styles.errorMsg}>
                      {spinMutation.error instanceof Error ? spinMutation.error.message : 'Spin failed'}
                    </Text>
                  )}

                  <Pressable
                    onPress={onSpinPress}
                    disabled={isSpinning || spinMutation.isPending || prizes.length === 0}
                    style={[
                      styles.spinButton,
                      { backgroundColor: isSpinning || spinMutation.isPending || prizes.length === 0 ? '#6b7280' : '#fbbf24' }
                    ]}
                  >
                    <Ionicons 
                      name={isSpinning || spinMutation.isPending ? 'sync' : 'refresh'} 
                      size={22} 
                      color="#1e1b4b" 
                      style={{ marginRight: 8 }}
                    />
                    <Text style={styles.spinButtonText}>
                      {isSpinning || spinMutation.isPending ? 'SPINNING...' : 'SPIN NOW'}
                    </Text>
                  </Pressable>
                  <Text style={styles.maxSpins}>
                    *Max {campaign.maxSpinsPerUser ?? 1} spins per user
                  </Text>
                </View>
              </>
            )}
          </View>
        )}
      </View>

      {/* Win Dialog - Full screen overlay */}
      {showWinDialog && winnerPrize ? (
        <View style={styles.winDialogOverlay}>
          {/* Decorative elements */}
          <View style={[styles.decorIcon, { top: 60, left: 30 }]}>
            <Ionicons name="sparkles" size={48} color="#fff" />
          </View>
          <View style={[styles.decorIcon, { bottom: 100, right: 40 }]}>
            <Ionicons name="gift" size={64} color="#fff" />
          </View>
          <View style={[styles.decorIcon, { top: 150, right: 60 }]}>
            <Ionicons name="flash" size={32} color="#fff" />
          </View>

          {/* Close button */}
          <Pressable
            onPress={() => {
              setShowWinDialog(false);
              setWinnerPrize(null);
              navigation.goBack();
            }}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={styles.winCloseButton}
          >
            <View style={styles.winCloseInner}>
              <Ionicons name="close" size={22} color="#1f2937" />
            </View>
          </Pressable>

          {/* Prize Card */}
          <View style={styles.prizeCard}>
            <View style={styles.giftIconBg}>
              <Ionicons name="gift" size={50} color="#fff" />
            </View>

            <Text style={styles.youWonText}>YOU WON!</Text>

            <View style={styles.prizeTitleBg}>
              <Text style={styles.prizeTitle}>
                {winnerPrize.title}
              </Text>
            </View>

            {(winnerPrize.prizeType || winnerPrize.payload) && (
              <View style={styles.prizeDetails}>
                {!!winnerPrize.prizeType && (
                  <Text style={styles.prizeDetailText}>
                    <Text style={{ fontWeight: 'bold' }}>Type: </Text>{String(winnerPrize.prizeType)}
                  </Text>
                )}
                {winnerPrize.payload !== undefined && (
                  <Text style={[styles.prizeDetailText, { marginTop: 8 }]}>
                    <Text style={{ fontWeight: 'bold' }}>Details: </Text>{String(winnerPrize.payload)}
                  </Text>
                )}
              </View>
            )}

            <Pressable
              onPress={() => {
                setShowWinDialog(false);
                setWinnerPrize(null);
                navigation.goBack();
              }}
              style={styles.awesomeButton}
            >
              <Text style={styles.awesomeButtonText}>Awesome!</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fullScreen: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    height: 56,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#fff',
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#fff',
    marginTop: 12,
    fontSize: 16,
  },
  errorIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#fef2f2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    textAlign: 'center',
    marginTop: 16,
  },
  errorText: {
    fontSize: 14,
    color: '#d1d5db',
    textAlign: 'center',
    marginTop: 8,
  },
  gameContainer: {
    flex: 1,
  },
  description: {
    fontSize: 14,
    color: '#d1d5db',
    textAlign: 'center',
    marginBottom: 8,
  },
  loginIconBg: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(251,191,36,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
    marginTop: 16,
  },
  loginText: {
    fontSize: 14,
    color: '#d1d5db',
    textAlign: 'center',
    marginTop: 8,
  },
  loginButton: {
    marginTop: 24,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: '#fbbf24',
    flexDirection: 'row',
    alignItems: 'center',
  },
  loginButtonText: {
    color: '#1e1b4b',
    fontWeight: '700',
    marginLeft: 8,
  },
  wheelContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointer: {
    position: 'absolute',
    top: 0,
    zIndex: 20,
  },
  wheelSvg: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerIcon: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerIconBg: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonContainer: {
    alignItems: 'center',
    paddingBottom: 16,
  },
  errorMsg: {
    fontSize: 14,
    color: '#f87171',
    textAlign: 'center',
    marginBottom: 8,
  },
  spinButton: {
    borderRadius: 999,
    paddingHorizontal: 48,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#fbbf24',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 12,
  },
  spinButtonText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1e1b4b',
    letterSpacing: 2,
  },
  maxSpins: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 12,
    fontStyle: 'italic',
  },
  winDialogOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#be123c',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    zIndex: 200,
  },
  decorIcon: {
    position: 'absolute',
    opacity: 0.3,
  },
  winCloseButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 210,
  },
  winCloseInner: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  prizeCard: {
    backgroundColor: '#be123c',
    borderRadius: 32,
    padding: 32,
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#5b0a01',
  },
  giftIconBg: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(91, 10, 1, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  youWonText: {
    fontSize: 36,
    fontWeight: '900',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 16,
    letterSpacing: 2,
  },
  prizeTitleBg: {
    backgroundColor: 'rgba(91, 10, 1, 0.4)',
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 24,
    marginBottom: 20,
    width: '100%',
  },
  prizeTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#fbbf24',
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  prizeDetails: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    width: '100%',
  },
  prizeDetailText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
  },
  awesomeButton: {
    backgroundColor: '#1f2937',
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 48,
    width: '100%',
    alignItems: 'center',
  },
  awesomeButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 18,
    letterSpacing: 1,
  },
});
