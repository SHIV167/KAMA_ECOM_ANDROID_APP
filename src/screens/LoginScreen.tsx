import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '../store';
import {
  clearError,
  googleLoginUser,
  facebookLoginUser,
  loginUser,
  registerUser,
  resendEmailOtp,
  verifyEmailOtp,
  sendLoginOtp,
  verifyLoginOtp,
} from '../store/slices/authSlice';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import { fetchSettings } from '../lib/settings';

const { width } = Dimensions.get('window');

// Configure Google Sign-In (lazy loaded)
let GoogleSignin: any = null;
let statusCodes: any = null;
let googleConfigured = false;

const loadGoogleSignIn = async () => {
  if (!GoogleSignin) {
    const module = await import('@react-native-google-signin/google-signin');
    GoogleSignin = module.GoogleSignin;
    statusCodes = module.statusCodes;
  }
  return { GoogleSignin, statusCodes };
};

// Configure Google with settings from API
const configureGoogleSignIn = async () => {
  if (googleConfigured) return;
  
  try {
    const settings = await fetchSettings();
    const webClientId = settings.nativeGoogleWebClientId || process.env.EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID;
    
    await loadGoogleSignIn();
    
    // For native Android Google Sign-In, we only need webClientId
    // The SHA-1 fingerprint of the app's signing certificate must be registered in Google Cloud Console
    GoogleSignin.configure({
      webClientId,
      offlineAccess: true,
      scopes: ['email', 'profile'],
    });
    
    googleConfigured = true;
    console.log('[Google] Configured with webClientId from settings API');
  } catch (error) {
    console.error('[Google] Failed to configure:', error);
    // Fallback to env only
    await loadGoogleSignIn();
    GoogleSignin.configure({
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_EXPO_CLIENT_ID,
      offlineAccess: true,
      scopes: ['email', 'profile'],
    });
  }
};

export default function LoginScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useDispatch<AppDispatch>();
  const { isLoading, error, requiresOtp, pendingOtpEmail } = useSelector((s: RootState) => s.auth);

  const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL;
  const isExpoGo = Constants.appOwnership === 'expo';

  // Configure Google Sign-In on mount
  useEffect(() => {
    if (!isExpoGo) {
      configureGoogleSignIn().catch(() => {
        // Silent fail - will retry on button press
      });
    }
  }, [isExpoGo]);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [otpSubmitting, setOtpSubmitting] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [canResend, setCanResend] = useState(false);

  const [otpLoginMode, setOtpLoginMode] = useState(false);
  const [otpLoginContact, setOtpLoginContact] = useState('');
  const [otpLoginCode, setOtpLoginCode] = useState('');
  const [otpLoginSent, setOtpLoginSent] = useState(false);

  const otpInputRefs = useRef<(TextInput | null)[]>([]);

  const switchAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    switchAnim.setValue(0);
    Animated.timing(switchAnim, {
      toValue: 1,
      duration: 300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [mode, switchAnim]);

  useEffect(() => {
    if (!requiresOtp) return;
    setOtp('');
    setResendTimer(60);
    setCanResend(false);
  }, [requiresOtp]);

  // Timer countdown
  useEffect(() => {
    if (resendTimer <= 0) {
      setCanResend(true);
      return;
    }
    const interval = setInterval(() => {
      setResendTimer((t) => t - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [resendTimer]);

  useEffect(() => {
    const run = async () => {
      if (!requiresOtp) return;
      if (!pendingOtpEmail) return;
      if (otpSubmitting) return;
      if (otp.length !== 6) return;
      if (!/^\d{6}$/.test(otp)) return;

      setOtpSubmitting(true);
      try {
        await dispatch(verifyEmailOtp({ email: pendingOtpEmail, otp }) as any).unwrap();
      } catch (e) {
        Alert.alert('Invalid OTP', e instanceof Error ? e.message : 'Please try again');
      } finally {
        setOtpSubmitting(false);
      }
    };
    run();
  }, [dispatch, otp, otpSubmitting, pendingOtpEmail, requiresOtp]);

  const formOpacity = switchAnim;
  const formTranslateY = switchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [15, 0],
  });

  const isValidEmail = (value: string) => {
    const v = value.trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  };

  const isValidPhone = (value: string) => {
    const digits = value.replace(/\D/g, '');
    return /^\d{10}$/.test(digits);
  };

  const sendOtpForLogin = async () => {
    setFormError(null);
    const contact = otpLoginContact.trim();
    const isEmail = isValidEmail(contact);
    const isPhone = isValidPhone(contact);
    if (!isEmail && !isPhone) {
      setFormError('Enter a valid email or 10-digit mobile number');
      return;
    }
    try {
      await dispatch(sendLoginOtp({ contact: isPhone ? contact.replace(/\D/g, '') : contact.toLowerCase(), method: isEmail ? 'email' : 'phone' }) as any).unwrap();
      setOtpLoginSent(true);
      setOtpLoginCode('');
      Alert.alert('OTP sent', `Please check your ${isEmail ? 'email' : 'phone'} for the OTP.`);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Failed to send OTP');
    }
  };

  const verifyOtpForLogin = async () => {
    setFormError(null);
    const contact = otpLoginContact.trim();
    const otpValue = otpLoginCode.replace(/\D/g, '').slice(0, 6);
    if (!otpValue || otpValue.length !== 6) {
      setFormError('OTP must be 6 digits');
      return;
    }
    const isEmail = isValidEmail(contact);
    const isPhone = isValidPhone(contact);
    if (!isEmail && !isPhone) {
      setFormError('Enter a valid email or 10-digit mobile number');
      return;
    }
    try {
      await dispatch(verifyLoginOtp({ contact: isPhone ? contact.replace(/\D/g, '') : contact.toLowerCase(), otp: otpValue }) as any).unwrap();
      setOtpLoginMode(false);
      setOtpLoginSent(false);
      setOtpLoginCode('');
      setOtpLoginContact('');
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Invalid OTP');
    }
  };

  const onSubmit = () => {
    setFormError(null);

    if (mode === 'login' && otpLoginMode) {
      if (otpLoginSent) {
        verifyOtpForLogin();
      } else {
        sendOtpForLogin();
      }
      return;
    }

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();

    if (!trimmedEmail) {
      setFormError('Email is required');
      return;
    }

    if (!isValidEmail(trimmedEmail)) {
      setFormError('Please enter a valid email');
      return;
    }

    if (!password.trim()) {
      setFormError('Password is required');
      return;
    }

    if (password.trim().length < 6) {
      setFormError('Password must be at least 6 characters');
      return;
    }

    if (mode === 'register') {
      if (!trimmedName) {
        setFormError('Full Name is required');
        return;
      }

      if (!confirmPassword.trim()) {
        setFormError('Confirm Password is required');
        return;
      }

      if (password !== confirmPassword) {
        setFormError('Passwords do not match');
        return;
      }

      const digits = phone.replace(/\D/g, '');
      if (digits.length !== 10) {
        setFormError('Enter a valid 10-digit mobile number');
        return;
      }
      dispatch(registerUser({ name: trimmedName, email: trimmedEmail, password, phone: digits } as any));
      return;
    }

    dispatch(loginUser({ email: trimmedEmail, password }));
  };

  const toggleMode = () => {
    dispatch(clearError());
    setFormError(null);
    setMode((m) => (m === 'login' ? 'register' : 'login'));
    setPassword('');
    setConfirmPassword('');
    setPhone('');
    setOtpLoginMode(false);
    setOtpLoginSent(false);
    setOtpLoginCode('');
    setOtpLoginContact('');
  };

  // Handle native Google Sign-In
  const handleGoogleSignIn = async () => {
    try {
      if (!apiBaseUrl) {
        Alert.alert('Configuration Error', 'EXPO_PUBLIC_API_URL is not set in native/.env');
        return;
      }

      if (isExpoGo) {
        Alert.alert('Not Available', 'Google Sign-In requires a standalone app build. Please use email/password login in Expo Go.');
        return;
      }

      // Ensure Google is configured with settings from API
      await configureGoogleSignIn();
      
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const userInfo = await GoogleSignin.signIn();
      const idToken = (userInfo as any).idToken || (userInfo as any).data?.idToken;
      
      if (!idToken) {
        Alert.alert('Google login failed', 'Could not get ID token from Google');
        return;
      }
      
      dispatch(googleLoginUser({ idToken }) as any);
    } catch (error: any) {
      if (error.code === statusCodes?.SIGN_IN_CANCELLED) {
        // User cancelled, do nothing
      } else if (error.code === statusCodes?.IN_PROGRESS) {
        Alert.alert('Sign in in progress', 'Google sign in is already in progress');
      } else if (error.code === statusCodes?.PLAY_SERVICES_NOT_AVAILABLE) {
        Alert.alert('Google Play Services', 'Google Play Services are not available on this device');
      } else {
        Alert.alert('Google login failed', error.message || 'Unable to login with Google');
      }
    }
  };

  // Handle Facebook Login via WebView OAuth
  const handleFacebookLogin = () => {
    if (!apiBaseUrl) {
      Alert.alert('Configuration Error', 'EXPO_PUBLIC_API_URL is not set in native/.env');
      return;
    }
    
    // Navigate to Facebook OAuth screen (WebView-based)
    navigation.navigate('FacebookAuth');
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header with gradient */}
          <LinearGradient
            colors={['#b91c1c', '#991b1b', '#7f1d1d']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              paddingTop: 60,
              paddingBottom: 50,
              paddingHorizontal: 24,
              borderBottomLeftRadius: 32,
              borderBottomRightRadius: 32,
            }}
          >
            {/* Logo */}
            <View style={{ alignItems: 'center', marginBottom: 24 }}>
              <View style={{
                backgroundColor: 'rgba(255,255,255,0.2)',
                paddingHorizontal: 20,
                paddingVertical: 12,
                borderRadius: 16,
              }}>
                <Text style={{ color: '#fff', fontSize: 32, fontWeight: '900', letterSpacing: 4 }}>
                  SHIV
                </Text>
                <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '600', letterSpacing: 6, textAlign: 'center', marginTop: 2 }}>
                  AYURVEDA
                </Text>
              </View>
            </View>

            {/* Tab Switcher */}
            <View style={{
              flexDirection: 'row',
              backgroundColor: 'rgba(255,255,255,0.15)',
              borderRadius: 16,
              padding: 4,
            }}>
              <Pressable
                onPress={() => mode !== 'login' && toggleMode()}
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  borderRadius: 12,
                  backgroundColor: mode === 'login' ? '#fff' : 'transparent',
                }}
              >
                <Text style={{
                  textAlign: 'center',
                  fontWeight: '700',
                  fontSize: 15,
                  color: mode === 'login' ? '#b91c1c' : 'rgba(255,255,255,0.9)',
                }}>
                  Login
                </Text>
              </Pressable>
              <Pressable
                onPress={() => mode !== 'register' && toggleMode()}
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  borderRadius: 12,
                  backgroundColor: mode === 'register' ? '#fff' : 'transparent',
                }}
              >
                <Text style={{
                  textAlign: 'center',
                  fontWeight: '700',
                  fontSize: 15,
                  color: mode === 'register' ? '#b91c1c' : 'rgba(255,255,255,0.9)',
                }}>
                  Register
                </Text>
              </Pressable>
            </View>
          </LinearGradient>

          {/* Form Content */}
          <Animated.View style={{
            marginTop: -20,
            marginHorizontal: 20,
            paddingHorizontal: 24,
            paddingTop: 28,
            paddingBottom: 24,
            backgroundColor: '#fff',
            borderRadius: 24,
            opacity: formOpacity,
            transform: [{ translateY: formTranslateY }],
            shadowColor: '#000',
            shadowOpacity: 0.1,
            shadowRadius: 20,
            shadowOffset: { width: 0, height: 8 },
            elevation: 8,
          }}>
            {requiresOtp ? (
              <View>
                <Text style={{ fontSize: 20, fontWeight: '800', color: '#111827', textAlign: 'center', marginBottom: 6 }}>
                  Verify Your Email
                </Text>
                <Text style={{ fontSize: 13, color: '#6b7280', textAlign: 'center', marginBottom: 3 }}>
                  We sent a 6-digit code to
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#b91c1c', textAlign: 'center', marginBottom: 20 }}>
                  {pendingOtpEmail || ''}
                </Text>

                {/* OTP Input Boxes - Compact Design */}
                <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 20 }}>
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <TextInput
                      key={index}
                      ref={(ref) => { otpInputRefs.current[index] = ref; }}
                      value={otp[index] || ''}
                      onChangeText={(t) => {
                        const digit = t.replace(/\D/g, '').slice(0, 1);
                        const newOtp = otp.split('');
                        newOtp[index] = digit;
                        setOtp(newOtp.join(''));

                        // Auto-focus to next input
                        if (digit && index < 5) {
                          otpInputRefs.current[index + 1]?.focus();
                        }
                      }}
                      onKeyPress={({ nativeEvent }) => {
                        // Handle backspace - go to previous input
                        if (nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
                          otpInputRefs.current[index - 1]?.focus();
                        }
                      }}
                      keyboardType="number-pad"
                      maxLength={1}
                      selectTextOnFocus
                      style={{
                        width: 40,
                        height: 48,
                        borderRadius: 10,
                        borderWidth: 1.5,
                        borderColor: otp[index] ? '#b91c1c' : '#e5e7eb',
                        backgroundColor: '#f9fafb',
                        textAlign: 'center',
                        fontSize: 20,
                        fontWeight: '700',
                        color: '#111827',
                      }}
                      editable={!otpSubmitting && !isLoading}
                    />
                  ))}
                </View>

                {/* Resend Timer */}
                <View style={{ alignItems: 'center', marginBottom: 16 }}>
                  {canResend ? (
                    <Pressable
                      onPress={async () => {
                        try {
                          if (!pendingOtpEmail) return;
                          await dispatch(resendEmailOtp({ email: pendingOtpEmail }) as any).unwrap();
                          setResendTimer(60);
                          setCanResend(false);
                          Alert.alert('OTP Sent', 'Please check your email for the new code.');
                        } catch (e) {
                          Alert.alert('Resend Failed', e instanceof Error ? e.message : 'Unable to resend OTP');
                        }
                      }}
                    >
                      <Text style={{ color: '#b91c1c', fontWeight: '600', fontSize: 14 }}>
                        Resend Code
                      </Text>
                    </Pressable>
                  ) : (
                    <Text style={{ color: '#9ca3af', fontSize: 13 }}>
                      Resend code in {resendTimer}s
                    </Text>
                  )}
                </View>

                <Pressable
                  onPress={async () => {
                    if (!pendingOtpEmail) return;
                    if (!/^\d{6}$/.test(otp)) {
                      Alert.alert('Invalid OTP', 'OTP must be 6 digits.');
                      return;
                    }
                    setOtpSubmitting(true);
                    try {
                      await dispatch(verifyEmailOtp({ email: pendingOtpEmail, otp }) as any).unwrap();
                    } catch (e) {
                      Alert.alert('Invalid OTP', e instanceof Error ? e.message : 'Please try again');
                    } finally {
                      setOtpSubmitting(false);
                    }
                  }}
                  disabled={otpSubmitting || isLoading}
                  style={{
                    backgroundColor: '#b91c1c',
                    borderRadius: 14,
                    paddingVertical: 14,
                    alignItems: 'center',
                  }}
                >
                  {otpSubmitting || isLoading ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Verify & Continue</Text>
                  )}
                </Pressable>
              </View>
            ) : (
              <View>
                {/* Name Field - Only for Register */}
                {mode === 'register' && (
                  <View style={{ marginBottom: 20 }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 }}>Full Name</Text>
                    <View style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: '#f9fafb',
                      borderRadius: 14,
                      borderWidth: 1.5,
                      borderColor: '#e5e7eb',
                      paddingHorizontal: 16,
                    }}>
                      <Ionicons name="person" size={20} color="#9ca3af" />
                      <TextInput
                        value={name}
                        onChangeText={(t) => {
                          setFormError(null);
                          setName(t);
                        }}
                        placeholder="Enter your full name"
                        placeholderTextColor="#9ca3af"
                        style={{ flex: 1, paddingVertical: 16, paddingLeft: 12, fontSize: 15, color: '#111827' }}
                      />
                    </View>
                  </View>
                )}

                {/* Email Field */}
                <View style={{ marginBottom: 20 }}>
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 }}>
                    {mode === 'login' && otpLoginMode ? 'Email or Mobile Number' : 'Email'}
                  </Text>
                  <View style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: '#f9fafb',
                    borderWidth: 1.5,
                    borderColor: '#e5e7eb',
                    paddingHorizontal: 16,
                  }}>
                    <Ionicons name={mode === 'login' && otpLoginMode ? 'person' : 'mail'} size={20} color="#9ca3af" />
                    <TextInput
                      value={mode === 'login' && otpLoginMode ? otpLoginContact : email}
                      onChangeText={(t) => {
                        setFormError(null);
                        if (mode === 'login' && otpLoginMode) setOtpLoginContact(t);
                        else setEmail(t);
                      }}
                      autoCapitalize="none"
                      keyboardType={mode === 'login' && otpLoginMode ? 'default' : 'email-address'}
                      placeholder={mode === 'login' && otpLoginMode ? 'Email or mobile number' : 'Enter your email'}
                      placeholderTextColor="#9ca3af"
                      style={{ flex: 1, paddingVertical: 16, paddingLeft: 12, fontSize: 15, color: '#111827' }}
                    />
                  </View>
                </View>

                {/* Mobile Number - Only for Register */}
                {mode === 'register' && (
                  <View style={{ marginBottom: 20 }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 }}>Mobile Number</Text>
                    <View style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: '#f9fafb',
                      borderWidth: 1.5,
                      borderColor: '#e5e7eb',
                      paddingHorizontal: 16,
                    }}>
                      <Ionicons name="call" size={20} color="#9ca3af" />
                      <TextInput
                        value={phone}
                        onChangeText={(t) => {
                          setFormError(null);
                          setPhone(t.replace(/\D/g, '').slice(0, 10));
                        }}
                        keyboardType="number-pad"
                        placeholder="10-digit mobile number"
                        placeholderTextColor="#9ca3af"
                        maxLength={10}
                        style={{ flex: 1, paddingVertical: 16, paddingLeft: 12, fontSize: 15, color: '#111827' }}
                      />
                    </View>
                  </View>
                )}

                {/* Password Field (hidden in OTP login mode) */}
                {!(mode === 'login' && otpLoginMode) && (
                  <View style={{ marginBottom: mode === 'login' ? 12 : 20 }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 }}>Password</Text>
                    <View style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: '#f9fafb',
                      borderRadius: 14,
                      borderWidth: 1.5,
                      borderColor: '#e5e7eb',
                      paddingHorizontal: 16,
                    }}>
                      <Ionicons name="lock-closed" size={20} color="#9ca3af" />
                      <TextInput
                        value={password}
                        onChangeText={(t) => {
                          setFormError(null);
                          setPassword(t);
                        }}
                        placeholder="Enter your password"
                        placeholderTextColor="#9ca3af"
                        secureTextEntry={!showPassword}
                        style={{ flex: 1, paddingVertical: 16, paddingLeft: 12, fontSize: 15, color: '#111827' }}
                      />
                      <Pressable onPress={() => setShowPassword((p) => !p)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                        <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={20} color="#9ca3af" />
                      </Pressable>
                    </View>
                  </View>
                )}

                {/* OTP Field (only in OTP login mode after sending) */}
                {mode === 'login' && otpLoginMode && otpLoginSent && (
                  <View style={{ marginBottom: 20 }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 }}>OTP</Text>
                    <View style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: '#f9fafb',
                      borderRadius: 14,
                      borderWidth: 1.5,
                      borderColor: '#e5e7eb',
                      paddingHorizontal: 16,
                    }}>
                      <Ionicons name="keypad" size={20} color="#9ca3af" />
                      <TextInput
                        value={otpLoginCode}
                        onChangeText={(t) => {
                          setFormError(null);
                          setOtpLoginCode(t.replace(/\D/g, '').slice(0, 6));
                        }}
                        placeholder="Enter 6-digit OTP"
                        placeholderTextColor="#9ca3af"
                        keyboardType="number-pad"
                        maxLength={6}
                        style={{ flex: 1, paddingVertical: 16, paddingLeft: 12, fontSize: 16, color: '#111827', letterSpacing: 3 }}
                      />
                      <Pressable
                        onPress={() => {
                          setOtpLoginSent(false);
                          setOtpLoginCode('');
                        }}
                        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      >
                        <Ionicons name="arrow-back" size={20} color="#6b7280" />
                      </Pressable>
                    </View>
                  </View>
                )}

                {/* Forgot Password - Only for Password Login */}
                {mode === 'login' && !otpLoginMode && (
                  <Pressable
                    onPress={() => navigation.navigate('ForgotPassword')}
                    style={{ alignSelf: 'flex-end', marginBottom: 20 }}
                  >
                    <Text style={{ color: '#b91c1c', fontWeight: '600', fontSize: 14 }}>Forgot Password?</Text>
                  </Pressable>
                )}

                {/* OTP login toggle - Only for Login */}
                {mode === 'login' && (
                  <Pressable
                    onPress={() => {
                      setFormError(null);
                      setOtpLoginMode((p) => !p);
                      setOtpLoginSent(false);
                      setOtpLoginCode('');
                      setOtpLoginContact('');
                    }}
                    style={{ alignSelf: 'flex-start', marginBottom: 20 }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Text style={{ color: '#b91c1c', fontWeight: '700', fontSize: 14 }}>
                      {otpLoginMode ? 'Login with Password' : 'Login with OTP'}
                    </Text>
                  </Pressable>
                )}

                {/* Confirm Password - Only for Register */}
                {mode === 'register' && (
                  <View style={{ marginBottom: 20 }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 }}>Confirm Password</Text>
                    <View style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: '#f9fafb',
                      borderRadius: 14,
                      borderWidth: 1.5,
                      borderColor: '#e5e7eb',
                      paddingHorizontal: 16,
                    }}>
                      <Ionicons name="lock-closed" size={20} color="#9ca3af" />
                      <TextInput
                        value={confirmPassword}
                        onChangeText={(t) => {
                          setFormError(null);
                          setConfirmPassword(t);
                        }}
                        placeholder="Confirm your password"
                        placeholderTextColor="#9ca3af"
                        secureTextEntry={!showConfirmPassword}
                        style={{ flex: 1, paddingVertical: 16, paddingLeft: 12, fontSize: 15, color: '#111827' }}
                      />
                      <Pressable onPress={() => setShowConfirmPassword((p) => !p)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                        <Ionicons name={showConfirmPassword ? 'eye-off' : 'eye'} size={20} color="#9ca3af" />
                      </Pressable>
                    </View>
                  </View>
                )}

                {/* Error Messages */}
                {(formError || error) && (
                  <View style={{
                    backgroundColor: '#fef2f2',
                    borderRadius: 12,
                    paddingHorizontal: 16,
                    paddingVertical: 12,
                    marginBottom: 20,
                    flexDirection: 'row',
                    alignItems: 'center',
                  }}>
                    <Ionicons name="alert-circle" size={20} color="#dc2626" />
                    <Text style={{ color: '#dc2626', fontSize: 14, fontWeight: '600', marginLeft: 10, flex: 1 }}>
                      {formError || error}
                    </Text>
                  </View>
                )}

                {/* Submit Button */}
                <Pressable
                  onPress={onSubmit}
                  disabled={isLoading}
                  style={{
                    backgroundColor: '#b91c1c',
                    borderRadius: 16,
                    paddingVertical: 18,
                    alignItems: 'center',
                    flexDirection: 'row',
                    justifyContent: 'center',
                  }}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <Ionicons name={mode === 'login' ? (otpLoginMode ? 'chatbox-ellipses' : 'log-in') : 'person-add'} size={20} color="#fff" style={{ marginRight: 8 }} />
                      <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>
                        {mode === 'login'
                          ? otpLoginMode
                            ? otpLoginSent
                              ? 'Verify OTP & Login'
                              : 'Send OTP'
                            : 'Sign In'
                          : 'Create Account'}
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
            )}
          </Animated.View>

          {/* Social Login Section */}
          {!requiresOtp && (
            <View style={{ paddingHorizontal: 20, paddingTop: 28, paddingBottom: 40 }}>
              {/* Divider */}
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 24 }}>
                <View style={{ height: 1, flex: 1, backgroundColor: '#e5e7eb' }} />
                <Text style={{ fontSize: 14, color: '#9ca3af', fontWeight: '600', marginHorizontal: 16 }}>or continue with</Text>
                <View style={{ height: 1, flex: 1, backgroundColor: '#e5e7eb' }} />
              </View>

              {/* Social Buttons */}
              <View style={{ gap: 14 }}>
                {/* Google Button */}
                <Pressable
                  onPress={handleGoogleSignIn}
                  disabled={isLoading}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#fff',
                    borderRadius: 16,
                    paddingVertical: 16,
                    borderWidth: 1.5,
                    borderColor: '#e5e7eb',
                  }}
                >
                  <View style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    backgroundColor: '#fff',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginRight: 12,
                  }}>
                    <Ionicons name="logo-google" size={22} color="#4285f4" />
                  </View>
                  <Text style={{ color: '#374151', fontWeight: '600', fontSize: 15 }}>Continue with Google</Text>
                </Pressable>

                {/* Facebook Button */}
                <Pressable
                  onPress={handleFacebookLogin}
                  disabled={isLoading}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#1877f2',
                    borderRadius: 16,
                    paddingVertical: 16,
                  }}
                >
                  <Ionicons name="logo-facebook" size={24} color="#fff" style={{ marginRight: 12 }} />
                  <Text style={{ color: '#fff', fontWeight: '600', fontSize: 15 }}>Continue with Facebook</Text>
                </Pressable>

                {/* Apple Button (placeholder for future) */}
                <Pressable
                  onPress={() => Alert.alert('Coming Soon', 'Apple Sign-In will be available soon.')}
                  disabled={isLoading}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#000',
                    borderRadius: 16,
                    paddingVertical: 16,
                  }}
                >
                  <Ionicons name="logo-apple" size={24} color="#fff" style={{ marginRight: 12 }} />
                  <Text style={{ color: '#fff', fontWeight: '600', fontSize: 15 }}>Continue with Apple</Text>
                </Pressable>
              </View>

              {isExpoGo && (
                <Text style={{ marginTop: 16, fontSize: 12, color: '#9ca3af', textAlign: 'center' }}>
                  Google & Apple Sign-In require a standalone app build.
                </Text>
              )}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
