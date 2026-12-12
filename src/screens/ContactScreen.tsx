import React, { useMemo, useState, useCallback, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  KeyboardAvoidingView,
  LayoutAnimation,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  UIManager,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import MobileHeader from '../components/MobileHeader';
import { apiRequest } from '../lib/api';
import { useResponsive } from '../hooks/useResponsive';

// Enable LayoutAnimation for Android
if (
  Platform.OS === 'android' &&
  typeof (UIManager as any).setLayoutAnimationEnabledExperimental === 'function'
) {
  (UIManager as any).setLayoutAnimationEnabledExperimental(true);
}

type Errors = Record<string, string>;

type ConfigResponse = {
  googleMapsApiKey?: string;
};

// Country options
const COUNTRIES = [
  'India', 'United States', 'United Kingdom', 'Canada', 'Australia',
  'UAE', 'Singapore', 'Germany', 'France', 'Japan', 'Other'
];

// Contact methods data with modern styling
const CONTACT_METHODS = [
  {
    id: 'call',
    icon: 'call' as const,
    title: 'Call Us',
    value: '1800-123-2031',
    description: 'Toll-free, 24/7 support',
    action: 'tel:18001232031',
    gradient: ['#ad3132', '#c44040'],
    available: true,
  },
  {
    id: 'whatsapp',
    icon: 'logo-whatsapp' as const,
    title: 'WhatsApp',
    value: '+91 80012 32031',
    description: 'Quick responses',
    action: 'https://wa.me/918001232031',
    gradient: ['#25D366', '#128C7E'],
    available: true,
  },
  {
    id: 'email',
    icon: 'mail' as const,
    title: 'Email Us',
    value: 'care@kamaayurveda.in',
    description: 'Reply within 24hrs',
    action: 'mailto:care@kamaayurveda.in',
    gradient: ['#3b82f6', '#2563eb'],
    available: true,
  },
  {
    id: 'chat',
    icon: 'chatbubbles' as const,
    title: 'Live Chat',
    value: '10AM - 7PM IST',
    description: 'Instant support',
    action: 'livechat',
    gradient: ['#8b5cf6', '#7c3aed'],
    available: true,
  },
];

// FAQ Section
const FAQ_ITEMS = [
  {
    question: 'What are your business hours?',
    answer: 'We are available Monday through Sunday, from 10:00 AM to 7:00 PM IST. Our toll-free helpline operates 24/7 for urgent queries.',
  },
  {
    question: 'How can I track my order?',
    answer: 'You can track your order through the "My Orders" section in your account. Order confirmation emails also contain tracking links.',
  },
  {
    question: 'Do you offer international shipping?',
    answer: 'Yes! We ship to over 50 countries worldwide. Shipping costs and delivery times vary by location.',
  },
  {
    question: 'What is your return policy?',
    answer: 'We offer a 30-day return policy for unopened products. Returns are free within India. International returns may incur shipping costs.',
  },
];

export default function ContactScreen() {
  const navigation = useNavigation<any>();
  const { isTablet, formWidth } = useResponsive();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('');
  const [mobile, setMobile] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null);

  // Fetch config for Google Maps API key
  const {
    data: config,
    isLoading: configLoading,
    error: configError,
  } = useQuery<ConfigResponse>({
    queryKey: ['config'],
    queryFn: async () => apiRequest<ConfigResponse>('GET', '/api/config', undefined, { auth: false }),
    staleTime: 10 * 60 * 1000,
  });

  useEffect(() => {
    console.log('[ContactScreen] mounted');
    return () => console.log('[ContactScreen] unmounted');
  }, []);

  useEffect(() => {
    if (configLoading) {
      console.log('[ContactScreen] config loading');
      return;
    }
    if (configError) {
      console.log('[ContactScreen] config error:', configError);
      return;
    }
    console.log('[ContactScreen] config loaded:', config);
  }, [config, configLoading, configError]);

  const googleMapsApiKey = config?.googleMapsApiKey;

  const trimmed = useMemo(
    () => ({
      name: name.trim(),
      email: email.trim(),
      country: country.trim(),
      mobile: mobile.trim(),
      message: message.trim(),
    }),
    [name, email, country, mobile, message]
  );

  const validate = () => {
    const next: Errors = {};

    if (!trimmed.name) next.name = 'Name must be at least 2 characters';
    else if (trimmed.name.length < 2) next.name = 'Name must be at least 2 characters';

    if (!trimmed.email) next.email = 'Please enter a valid email address';
    else {
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed.email);
      if (!emailOk) next.email = 'Please enter a valid email address';
    }

    if (!trimmed.country) next.country = 'Please select a country';

    if (!trimmed.mobile) next.mobile = 'Please enter a valid mobile number';
    else {
      const digits = trimmed.mobile.replace(/\D/g, '');
      if (digits.length < 8 || digits.length > 15) next.mobile = 'Please enter a valid mobile number';
    }

    if (!trimmed.message) next.message = 'Message must be at least 10 characters';
    else if (trimmed.message.length < 10) next.message = 'Message must be at least 10 characters';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (isSubmitting) return;

    if (!validate()) {
      if (Toast && typeof (Toast as any).show === 'function') {
        (Toast as any).show({
          type: 'error',
          text1: 'Please fix the errors',
          text2: 'Some fields are missing or invalid.',
          position: 'bottom',
          visibilityTime: 2500,
          autoHide: true,
          bottomOffset: 100,
        });
      }
      return;
    }

    try {
      setIsSubmitting(true);
      const withTimeout = <T,>(p: Promise<T>, ms: number) => {
        let timer: ReturnType<typeof setTimeout> | null = null;
        const timeout = new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Request timed out. Please try again.')), ms);
        });
        return Promise.race([p, timeout]).finally(() => {
          if (timer) clearTimeout(timer);
        });
      };

      await withTimeout(
        apiRequest(
          'POST',
          '/api/contacts',
          {
            name: trimmed.name,
            email: trimmed.email,
            country: trimmed.country,
            phone: trimmed.mobile,
            comments: trimmed.message,
          },
          { auth: false }
        ),
        12000
      );

      if (Toast && typeof (Toast as any).show === 'function') {
        (Toast as any).show({
          type: 'success',
          text1: 'Message Sent Successfully!',
          text2: 'Thank you for contacting us. We will respond within 48 hours.',
          position: 'bottom',
          visibilityTime: 3500,
          autoHide: true,
          bottomOffset: 100,
        });
      }

      setName('');
      setEmail('');
      setCountry('');
      setMobile('');
      setMessage('');
      setErrors({});
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Submission failed. Please try again later.';
      Alert.alert('Submission Failed', msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const openUrl = async (url: string) => {
    try {
      const can = await Linking.canOpenURL(url);
      if (!can) {
        Alert.alert('Not supported', 'This action is not supported on your device.');
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert('Failed', 'Unable to open link.');
    }
  };

  const handleContactMethod = (method: typeof CONTACT_METHODS[0]) => {
    if (method.action === 'livechat') {
      navigation.navigate('LiveChat');
    } else if (method.action) {
      openUrl(method.action);
    } else {
      if (Toast && typeof (Toast as any).show === 'function') {
        (Toast as any).show({
          type: 'info',
          text1: 'Chat not available',
          text2: 'Please use WhatsApp or Email for support.',
          position: 'bottom',
          visibilityTime: 2500,
          autoHide: true,
          bottomOffset: 100,
        });
      }
    }
  };

  const toggleFaq = (question: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedFaq((prev) => (prev === question ? null : question));
  };

  const SectionHeader = useCallback(
    ({
      icon,
      iconBg,
      iconColor,
      title,
      subtitle,
    }: {
      icon: any;
      iconBg: string;
      iconColor: string;
      title: string;
      subtitle?: string;
    }) => (
      <View className="flex-row items-center mb-4">
        <View className={`w-11 h-11 ${iconBg} rounded-2xl items-center justify-center`}>
          <Ionicons name={icon} size={22} color={iconColor} />
        </View>
        <View className="ml-3 flex-1">
          <Text className="text-zinc-900 font-extrabold text-xl">{title}</Text>
          {subtitle ? (
            <Text className="text-zinc-500 text-xs mt-1" numberOfLines={2}>{subtitle}</Text>
          ) : null}
        </View>
      </View>
    ),
    []
  );

  const InputField = ({
    label,
    value,
    onChangeText,
    placeholder,
    keyboardType,
    multiline,
    error,
    required,
    containerClassName,
  }: {
    label: string;
    value: string;
    onChangeText: (t: string) => void;
    placeholder?: string;
    keyboardType?: any;
    multiline?: boolean;
    error?: string;
    required?: boolean;
    containerClassName?: string;
  }) => {
    const [isFocused, setIsFocused] = useState(false);
    const floatAnim = useRef(new Animated.Value(value ? 1 : 0)).current;

    useEffect(() => {
      Animated.timing(floatAnim, {
        toValue: isFocused || value ? 1 : 0,
        duration: 180,
        useNativeDriver: true,
      }).start();
    }, [floatAnim, isFocused, value]);

    const labelTranslateY = floatAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [multiline ? 20 : 16, -8],
    });

    const labelScale = floatAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 0.78],
    });

    const isActive = isFocused || value;
    const labelColor = error ? '#ef4444' : isFocused ? '#ad3132' : '#94a3b8';
    const borderColor = error ? '#f87171' : isFocused ? '#ad3132' : '#e2e8f0';
    const bgColor = error ? '#fef2f2' : isFocused ? '#fef2f2' : '#f8fafc';

    return (
      <View className={containerClassName ? `mb-5 ${containerClassName}` : 'mb-5'}>
        <View style={{ position: 'relative' }}>
          <Animated.Text
            style={{
              position: 'absolute',
              left: 16,
              top: isActive ? -8 : (multiline ? 20 : 16),
              color: labelColor,
              fontWeight: '700',
              fontSize: isActive ? 11 : 14,
              backgroundColor: '#ffffff',
              paddingHorizontal: 4,
              zIndex: 10,
              transform: [{ translateY: 0 }, { scale: 1 }],
              letterSpacing: 0.3,
            }}
            pointerEvents="none"
          >
            {label}{required ? ' *' : ''}
          </Animated.Text>

          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={isActive ? placeholder : undefined}
            placeholderTextColor="#a1a1aa"
            keyboardType={keyboardType}
            multiline={multiline}
            textAlignVertical={multiline ? 'top' : 'center'}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            style={[
              contactFormUi.inputBase,
              multiline ? contactFormUi.textarea : contactFormUi.inputSingle,
              {
                borderColor,
                backgroundColor: bgColor,
                paddingTop: multiline ? 28 : 24,
                paddingBottom: multiline ? 14 : 8,
              },
              error ? contactFormUi.inputError : null,
            ]}
            autoCapitalize={label.toLowerCase().includes('email') ? 'none' : 'words'}
          />
        </View>
        {error ? (
          <View className="flex-row items-center mt-1.5 ml-1">
            <Ionicons name="alert-circle" size={12} color="#ef4444" />
            <Text className="text-red-500 text-xs ml-1 font-medium">{error}</Text>
          </View>
        ) : null}
      </View>
    );
  };

  const renderContactMethod = (method: typeof CONTACT_METHODS[0]) => (
    <Pressable
      key={method.id}
      onPress={() => handleContactMethod(method)}
      style={{ width: '48%', marginBottom: 12 }}
    >
      <LinearGradient
        colors={method.gradient as any}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: 20,
          padding: 16,
          minHeight: 170,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.15,
          shadowRadius: 12,
          elevation: 4,
        }}
      >
        <View className="w-12 h-12 bg-white/20 rounded-xl items-center justify-center mb-3">
          <Ionicons name={method.icon} size={24} color="#fff" />
        </View>
        <Text className="text-white font-bold text-base" numberOfLines={1}>
          {method.title}
        </Text>
        <Text className="text-white/90 text-sm mt-0.5" numberOfLines={1}>
          {method.value}
        </Text>
        <Text className="text-white/70 text-xs mt-1" numberOfLines={2}>
          {method.description}
        </Text>
      </LinearGradient>
    </Pressable>
  );

  const renderFaqItem = (item: typeof FAQ_ITEMS[0]) => {
    const isExpanded = expandedFaq === item.question;
    
    return (
      <Pressable
        key={item.question}
        onPress={() => toggleFaq(item.question)}
        className="bg-white rounded-2xl mb-3 overflow-hidden border border-zinc-100"
        style={{
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.05,
          shadowRadius: 8,
          elevation: 2,
        }}
      >
        <View className="flex-row items-start justify-between p-4">
          <Text className="text-zinc-800 font-semibold text-sm flex-1 pr-2 leading-5" numberOfLines={3}>{item.question}</Text>
          <View className={`w-6 h-6 rounded-full items-center justify-center ${isExpanded ? 'bg-red-700' : 'bg-zinc-100'} mt-1`}>
            <Ionicons 
              name={isExpanded ? "remove" : "add"} 
              size={16} 
              color={isExpanded ? "#fff" : "#71717a"} 
            />
          </View>
        </View>
        {isExpanded && (
          <View className="px-4 pb-4 pt-0">
            <Text className="text-zinc-600 text-sm leading-5" numberOfLines={10}>{item.answer}</Text>
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <SafeAreaView edges={['bottom']} className="flex-1" style={{ flex: 1, backgroundColor: '#fafaf9' }}>
      <MobileHeader title="Contact Us" showBack />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
        style={{ flex: 1 }}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            paddingBottom: 28,
            ...(isTablet ? { maxWidth: formWidth, alignSelf: 'center', width: '100%' } : {}),
          }}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Section with Gradient */}
          <LinearGradient
            colors={['#ad3132', '#8b2222', '#6b1a1a']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ paddingHorizontal: 16, paddingVertical: 32, paddingBottom: 50 }}
          >
            <View className="items-center">
              <View className="bg-white/20 rounded-full px-4 py-1.5 flex-row items-center mb-3">
                <Ionicons name="chatbubbles" size={14} color="#fff" />
                <Text className="text-white text-xs font-semibold ml-1">We're Here to Help</Text>
              </View>
              <Text className="text-white font-bold text-3xl text-center">Get in Touch</Text>
              <Text className="text-white/80 text-sm text-center mt-2">
                Have questions? We'd love to hear from you.
              </Text>
            </View>
            <View className="flex-row justify-center mt-4">
              <Pressable 
                className="flex-row items-center bg-white/10 rounded-full px-3 py-1.5 mr-3"
                onPress={() => {
                  const mapUrl = googleMapsApiKey
                    ? `https://www.google.com/maps/search/?api=1&query=Kama+Ayurveda+New+Delhi+India&key=${googleMapsApiKey}`
                    : 'https://www.google.com/maps/search/?api=1&query=Kama+Ayurveda+New+Delhi+India';
                  openUrl(mapUrl);
                }}
              >
                <Ionicons name="location" size={12} color="#fff" />
                <Text className="text-white/90 text-xs ml-1">New Delhi, India</Text>
              </Pressable>
              <View className="flex-row items-center bg-white/10 rounded-full px-3 py-1.5">
                <Ionicons name="time" size={12} color="#fff" />
                <Text className="text-white/90 text-xs ml-1">Mon-Sun: 10AM - 7PM</Text>
              </View>
            </View>
          </LinearGradient>

          {/* Contact Methods Grid */}
          <View className="px-4 -mt-8 z-10">
            <View className="flex-row flex-wrap justify-between">
              {CONTACT_METHODS.map(renderContactMethod)}
            </View>
          </View>

          {/* Contact Form */}
          <View className="px-4 mt-6 items-center">
            <View
              className="bg-white rounded-3xl w-full"
              style={{
                maxWidth: 560,
                padding: 24,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.08,
                shadowRadius: 16,
                elevation: 4,
              }}
            >
              <SectionHeader
                icon="mail"
                iconBg="bg-red-100"
                iconColor="#ad3132"
                title="Send a Message"
                subtitle="We'll respond within 48 hours"
              />

              <InputField
                label="Full Name"
                value={name}
                onChangeText={setName}
                placeholder="Your name"
                error={errors.name}
                required
              />

              <InputField
                label="Email"
                value={email}
                onChangeText={setEmail}
                placeholder="your@email.com"
                keyboardType="email-address"
                error={errors.email}
                required
              />

              <InputField
                label="Country"
                value={country}
                onChangeText={setCountry}
                placeholder="e.g., India"
                error={errors.country}
                required
              />

              <InputField
                label="Mobile Number"
                value={mobile}
                onChangeText={setMobile}
                placeholder="9876543210"
                keyboardType="phone-pad"
                error={errors.mobile}
                required
              />

              <InputField
                label="Message"
                value={message}
                onChangeText={setMessage}
                placeholder="Tell us more about your query..."
                multiline
                error={errors.message}
                required
              />

              <Pressable
                onPress={submit}
                disabled={isSubmitting}
                className="rounded-2xl py-4 items-center flex-row justify-center overflow-hidden mt-2"
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <LinearGradient
                  colors={isSubmitting ? ['#a1a1aa', '#71717a'] : ['#ad3132', '#8b2222']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: 0,
                    bottom: 0,
                  }}
                />
                {isSubmitting ? (
                  <>
                    <ActivityIndicator size="small" color="#fff" />
                    <Text className="text-white font-bold text-base ml-2">Sending...</Text>
                  </>
                ) : (
                  <>
                    <Ionicons name="send" size={18} color="#fff" />
                    <Text className="text-white font-bold text-base ml-2">Send Message</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>

          {/* FAQ Section */}
          <View className="mx-4 mt-6">
            <SectionHeader
              icon="help-circle"
              iconBg="bg-violet-100"
              iconColor="#7c3aed"
              title="Frequently Asked"
              subtitle="Quick answers to common questions"
            />
            {FAQ_ITEMS.map(renderFaqItem)}
          </View>

          {/* Company Info Card */}
          <View 
            className="mx-4 mt-6 bg-white rounded-3xl p-5"
            style={{
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.05,
              shadowRadius: 8,
              elevation: 2,
            }}
          >
            <Text className="text-zinc-900 font-extrabold text-xl mb-4">Company Information</Text>
            
            <View className="flex-row items-start mb-4">
              <View className="w-10 h-10 bg-red-50 rounded-xl items-center justify-center">
                <Ionicons name="location" size={18} color="#ad3132" />
              </View>
              <View className="ml-3 flex-1">
                <Text className="text-zinc-800 font-semibold text-sm">Registered Office</Text>
                <Text className="text-zinc-500 text-sm mt-0.5">3K, Jangpura Extension{'\n'}New Delhi 110014, India</Text>
              </View>
            </View>

            <View className="flex-row items-start mb-4">
              <View className="w-10 h-10 bg-amber-50 rounded-xl items-center justify-center">
                <Ionicons name="time" size={18} color="#d97706" />
              </View>
              <View className="ml-3 flex-1">
                <Text className="text-zinc-800 font-semibold text-sm">Business Hours</Text>
                <Text className="text-zinc-500 text-sm mt-0.5">Monday - Sunday{'\n'}10:00 AM - 7:00 PM IST</Text>
              </View>
            </View>

            <View className="flex-row items-start">
              <View className="w-10 h-10 bg-blue-50 rounded-xl items-center justify-center">
                <Ionicons name="document-text" size={18} color="#2563eb" />
              </View>
              <View className="ml-3 flex-1">
                <Text className="text-zinc-800 font-semibold text-sm">For Grievances</Text>
                <Text className="text-zinc-500 text-sm mt-0.5">Contact Mr. Rajat Anand{'\n'}CIN: U24233DL2001PTC112006</Text>
              </View>
            </View>
          </View>

          {/* Map Preview Card */}
          <Pressable
            className="mx-4 mt-6 bg-white rounded-3xl overflow-hidden"
            onPress={() => {
              const mapUrl = googleMapsApiKey
                ? `https://www.google.com/maps/search/?api=1&query=3K+Jangpura+Extension+New+Delhi+110014+India&key=${googleMapsApiKey}`
                : 'https://www.google.com/maps/search/?api=1&query=3K+Jangpura+Extension+New+Delhi+110014+India';
              openUrl(mapUrl);
            }}
            style={{
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.05,
              shadowRadius: 8,
              elevation: 2,
            }}
          >
            <View className="h-40 bg-zinc-100 items-center justify-center">
              <Ionicons name="map" size={44} color="#71717a" />
              <Text className="text-zinc-600 font-semibold mt-2">View Location on Map</Text>
              <Text className="text-zinc-500 text-xs mt-0.5">3K, Jangpura Extension, New Delhi</Text>
            </View>
            <View className="px-5 py-4 flex-row items-center justify-between bg-white">
              <View>
                <Text className="text-zinc-900 font-bold">Registered Office</Text>
                <Text className="text-zinc-500 text-sm mt-0.5">New Delhi 110014, India</Text>
              </View>
              <View className="w-10 h-10 bg-red-50 rounded-xl items-center justify-center">
                <Ionicons name="navigate" size={18} color="#ad3132" />
              </View>
            </View>
          </Pressable>

          {/* Social Links */}
          <View className="mx-4 mt-6">
            <Text className="text-zinc-900 font-extrabold text-xl mb-4">Follow Us</Text>
            <View className="flex-row">
              <Pressable
                onPress={() => openUrl('https://instagram.com/kamaayurveda')}
                className="flex-1 bg-white rounded-2xl py-3 flex-row items-center justify-center mr-2"
                style={{
                  shadowColor: '#E1306C',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.2,
                  shadowRadius: 8,
                  elevation: 3,
                }}
              >
                <Ionicons name="logo-instagram" size={20} color="#E1306C" />
                <Text className="text-zinc-700 font-semibold text-sm ml-2">Instagram</Text>
              </Pressable>
              <Pressable
                onPress={() => openUrl('https://facebook.com/kamaayurveda')}
                className="flex-1 bg-white rounded-2xl py-3 flex-row items-center justify-center mr-2"
                style={{
                  shadowColor: '#1877F2',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.2,
                  shadowRadius: 8,
                  elevation: 3,
                }}
              >
                <Ionicons name="logo-facebook" size={20} color="#1877F2" />
                <Text className="text-zinc-700 font-semibold text-sm ml-2">Facebook</Text>
              </Pressable>
              <Pressable
                onPress={() => openUrl('https://twitter.com/kamaayurveda')}
                className="flex-1 bg-white rounded-2xl py-3 flex-row items-center justify-center"
                style={{
                  shadowColor: '#1DA1F2',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.2,
                  shadowRadius: 8,
                  elevation: 3,
                }}
              >
                <Ionicons name="logo-twitter" size={20} color="#1DA1F2" />
                <Text className="text-zinc-700 font-semibold text-sm ml-2">Twitter</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const contactFormUi = StyleSheet.create({
  inputBase: {
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingHorizontal: 16,
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '500',
  },
  inputSingle: {
    height: 56,
  },
  textarea: {
    minHeight: 120,
    paddingTop: 28,
  },
  inputError: {
    borderColor: '#f87171',
    backgroundColor: '#fef2f2',
  },
});
