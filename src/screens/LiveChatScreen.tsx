import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Animated,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import { apiRequest, getBaseUrl } from '../lib/api';
import { ScrollView as UniversalScrollView } from '../components/UniversalScrollView';

/* ─── Types ─── */
interface ChatMessage {
  id: string;
  sessionId: string;
  senderType: 'guest' | 'agent' | 'system' | 'bot';
  senderName: string;
  content: string;
  messageType: string;
  createdAt: string;
  isRead: boolean;
}

interface ChatSession {
  sessionId: string;
  guestId: string;
  guestName: string;
  status: 'waiting' | 'active' | 'closed' | 'resolved';
  assignedToName?: string;
}

interface FAQItem {
  id: string;
  label: string;
  icon: string;
  answer: string;
}

interface BusinessHours {
  start: string;
  end: string;
  days: number[];
  enabled: boolean;
  offlineMessage: string;
}

interface BotConfig {
  enabled: boolean;
  welcomeTitle: string;
  welcomeSubtitle: string;
  agentButtonLabel: string;
  agentButtonSubtext: string;
  quickInputPlaceholder: string;
  topics: FAQItem[];
  businessHours: BusinessHours;
}

const DEFAULT_BOT_CONFIG: BotConfig = {
  enabled: true,
  welcomeTitle: 'Hi there!',
  welcomeSubtitle: 'Choose a topic or type your question below.',
  agentButtonLabel: 'Talk to an Agent',
  agentButtonSubtext: 'We typically reply within a few minutes',
  quickInputPlaceholder: 'Type your question...',
  topics: [
    { id: 'order', label: 'Track My Order', icon: 'cube-outline', answer: 'You can track your order in your account under "My Orders". Orders typically ship within 1-2 business days.' },
    { id: 'shipping', label: 'Shipping Info', icon: 'boat-outline', answer: 'We offer free shipping on orders over $50. Standard delivery takes 3-5 business days.' },
    { id: 'returns', label: 'Returns & Refunds', icon: 'refresh-outline', answer: 'We accept returns within 14 days of delivery. Items must be unused and in original packaging.' },
    { id: 'payment', label: 'Payment Help', icon: 'card-outline', answer: 'We accept UPI, Credit/Debit Cards, and NetBanking via Razorpay.' },
    { id: 'products', label: 'Product Questions', icon: 'help-circle-outline', answer: 'Browse our Collections page or use the search bar. Need personalized advice? Chat with us!' },
  ],
  businessHours: {
    enabled: true,
    start: '10:00',
    end: '18:00',
    days: [1, 2, 3, 4, 5],
    offlineMessage: 'We are currently offline. Our team is available from 10 AM to 6 PM, Monday to Friday.',
  },
};

/* ─── Helpers ─── */
function getWsUrl(): string {
  const base = getBaseUrl();
  const url = new URL(base);
  const protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${url.host}/ws/chat`;
}

function isWithinBusinessHours(bh: BusinessHours): boolean {
  if (!bh || !bh.enabled) return true;
  const now = new Date();
  const day = now.getDay();
  if (!bh.days.includes(day)) return false;
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return currentTime >= bh.start && currentTime <= bh.end;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
}

/* ─── Component ─── */
export default function LiveChatScreen() {
  const navigation = useNavigation<any>();
  const user = useSelector((s: RootState) => s.auth.user);
  const isAuthenticated = useSelector((s: RootState) => s.auth.isAuthenticated);

  const [view, setView] = useState<'faq-menu' | 'faq-answer' | 'form' | 'chat' | 'ticket' | 'ticket-success'>('faq-menu');
  const [selectedFaq, setSelectedFaq] = useState<FAQItem | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [session, setSession] = useState<ChatSession | null>(null);
  const [botConfig, setBotConfig] = useState<BotConfig>(DEFAULT_BOT_CONFIG);
  const [botConfigLoading, setBotConfigLoading] = useState(true);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [sending, setSending] = useState(false);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] = useState('');
  const [ticketDescription, setTicketDescription] = useState('');
  const [ticketOrderId, setTicketOrderId] = useState('');
  const [ticketSubmitted, setTicketSubmitted] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const flatListRef = useRef<FlatList<ChatMessage>>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastTypingSentRef = useRef<number>(0);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reconnectAttemptsRef = useRef(0);
  const shouldReconnectRef = useRef(true);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());

  /* Connecting animation refs */
  const bounceAnim1 = useRef(new Animated.Value(0)).current;
  const bounceAnim2 = useRef(new Animated.Value(0)).current;
  const bounceAnim3 = useRef(new Animated.Value(0)).current;
  const pulseScale = useRef(new Animated.Value(1)).current;
  const pulseOpacity = useRef(new Animated.Value(0.6)).current;

  /* Guest ID */
  const getGuestId = useCallback(() => {
    if (isAuthenticated && user?.id) return `user_${user.id}`;
    // Simple guest id - not persisted across app restarts but good enough for a session
    return `guest_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }, [isAuthenticated, user]);

  /* Start connecting animation loops */
  useEffect(() => {
    const startBounce = (anim: Animated.Value, delay: number) => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(anim, { toValue: -6, duration: 350, delay, useNativeDriver: true }),
          Animated.timing(anim, { toValue: 0, duration: 350, useNativeDriver: true }),
          Animated.delay(400),
        ])
      ).start();
    };
    startBounce(bounceAnim1, 0);
    startBounce(bounceAnim2, 180);
    startBounce(bounceAnim3, 360);

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseScale, { toValue: 1.6, duration: 1200, useNativeDriver: true }),
        Animated.timing(pulseScale, { toValue: 1, duration: 1200, useNativeDriver: true }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseOpacity, { toValue: 0.2, duration: 1200, useNativeDriver: true }),
        Animated.timing(pulseOpacity, { toValue: 0.6, duration: 1200, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  /* Fetch bot config */
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const data = await apiRequest<any>('GET', '/api/chat/bot-config');
        if (data.success && data.config) {
          const config = { ...DEFAULT_BOT_CONFIG, ...data.config };
          setBotConfig(config);
          
          if (config.enabled === false) {
             Alert.alert(
               'Chat Disabled',
               'Live chat is currently unavailable. You can reach us via email or phone.',
               [{ text: 'Go Back', onPress: () => navigation.goBack() }]
             );
          }
        }
      } catch (err) {
        console.warn('[LiveChat] Bot config fetch failed:', err);
      } finally {
        setBotConfigLoading(false);
      }
    };
    fetchConfig();
  }, [navigation]);

  /* Restore active session */
  useEffect(() => {
    const restore = async () => {
      const guestId = getGuestId();
      try {
        const data = await apiRequest<any>('GET', `/api/chat/sessions/guest/${guestId}/active`);
        if (data.success && data.session) {
          setSession(data.session);
          // Deduplicate system messages with identical content (e.g. duplicate welcomes)
          const dedupedMessages = (data.messages || []).filter((msg: ChatMessage, idx: number, arr: ChatMessage[]) => {
            if (msg.senderType !== 'system') return true;
            const firstIdx = arr.findIndex(
              (m) => m.senderType === 'system' && m.content === msg.content
            );
            return idx === firstIdx;
          });
          setMessages(dedupedMessages);
          setView('chat');
        }
      } catch (err) {
        console.warn('[LiveChat] Session restore failed:', err);
      }
    };
    restore();
  }, [getGuestId]);

  /* Auto-fill from logged-in user */
  useEffect(() => {
    if (isAuthenticated && user) {
      setGuestName(user.name || '');
      setGuestEmail(user.email || '');
      setGuestPhone(user.phone || '');
    }
  }, [isAuthenticated, user]);

  /* Scroll to bottom on new messages */
  useEffect(() => {
    if (messages.length && flatListRef.current) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages, isTyping]);

  /* WebSocket */
  const connectWs = useCallback(() => {
    if (!session) return;
    if (wsRef.current?.readyState === WebSocket.OPEN || wsRef.current?.readyState === WebSocket.CONNECTING) return;
    if (reconnectAttemptsRef.current >= 10) return;

    reconnectAttemptsRef.current++;
    const guestId = getGuestId();
    const wsUrl = `${getWsUrl()}?type=guest&guestId=${encodeURIComponent(guestId)}&sessionId=${encodeURIComponent(session.sessionId)}`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      setIsConnected(true);
      reconnectAttemptsRef.current = 0;
      ws.send(JSON.stringify({ type: 'join_session', sessionId: session.sessionId }));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        switch (data.type) {
          case 'new_message':
            setMessages((prev) => {
              // Check for duplicate by ID or by content + senderType + sessionId
              const isDuplicate = prev.some((m) => 
                m.id === data.message.id || 
                (m.content === data.message.content && 
                 m.senderType === data.message.senderType && 
                 m.sessionId === data.message.sessionId &&
                 Math.abs(new Date(m.createdAt).getTime() - new Date(data.message.createdAt).getTime()) < 5000)
              );
              if (isDuplicate) return prev;
              // Remove any pending message with same content from guest
              const filtered = prev.filter(m => 
                !(m.id.startsWith('pending_') && m.content === data.message.content && m.senderType === 'guest')
              );
              return [...filtered, data.message];
            });
            break;
          case 'typing':
            if (data.senderType === 'agent') {
              setIsTyping(true);
              if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
              typingTimeoutRef.current = setTimeout(() => setIsTyping(false), 3000);
            }
            break;
          case 'status_changed':
            setSession((prev) => (prev ? { ...prev, status: data.status } : null));
            if (data.status === 'closed' || data.status === 'resolved') {
              // Show closure notice then reset frontend state after short delay
              setMessages((prev) => [
                ...prev,
                {
                  id: `close_${Date.now()}`,
                  sessionId: session?.sessionId || '',
                  senderType: 'system',
                  senderName: 'System',
                  content: 'This chat has been closed by the agent.',
                  messageType: 'text',
                  createdAt: new Date().toISOString(),
                  isRead: true,
                } as ChatMessage,
              ]);
              setTimeout(() => {
                resetChat();
              }, 2000);
            }
            break;
        }
      } catch {
        // ignore parse errors
      }
    };

    ws.onclose = () => {
      setIsConnected(false);
      wsRef.current = null;
      if (shouldReconnectRef.current) {
        const backoff = Math.min(3000 * Math.pow(2, reconnectAttemptsRef.current), 30000);
        reconnectTimeoutRef.current = setTimeout(() => connectWs(), backoff);
      }
    };

    ws.onerror = () => {
      // silent
    };

    wsRef.current = ws;
  }, [session, getGuestId]);

  useEffect(() => {
    shouldReconnectRef.current = true;
    if (session) connectWs();
    return () => {
      shouldReconnectRef.current = false;
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (wsRef.current) {
        const ws = wsRef.current;
        wsRef.current = null;
        ws.close();
      }
    };
  }, [session, connectWs]);

  /* Polling fallback */
  useEffect(() => {
    if (!session) return;
    const poll = async () => {
      try {
        const data = await apiRequest<any>('GET', `/api/chat/sessions/${session.sessionId}/messages`);
        if (data.success && data.messages) {
          setMessages((prev) => {
            const existing = new Set(prev.map((m) => m.id));
            const newOnes = (data.messages as ChatMessage[]).filter((m) => !existing.has(m.id));
            if (!newOnes.length) return prev;
            const merged = [...prev, ...newOnes].sort(
              (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
            );
            return merged;
          });
        }
      } catch {
        // silent
      }
    };
    poll();
    const interval = setInterval(poll, 3000);
    return () => clearInterval(interval);
  }, [session]);

  /* Start chat */
  const startChat = async (name: string, email: string, phone: string, initialMessage?: string) => {
    if (!name.trim()) return;
    const guestId = getGuestId();
    try {
      const data = await apiRequest<any>('POST', '/api/chat/sessions', {
        guestId,
        guestName: name.trim(),
        guestEmail: email.trim() || undefined,
        guestPhone: phone.trim() || undefined,
        pageUrl: 'native-app',
      });
      if (data.success) {
        setSession(data.session);
        setView('chat');
        // Always fetch messages from DB to avoid duplicate local + DB welcome messages
        const msgRes = await apiRequest<any>('GET', `/api/chat/sessions/${data.session.sessionId}/messages`);
        const newMessages: ChatMessage[] = msgRes.success ? msgRes.messages : [];
        if (initialMessage?.trim()) {
          newMessages.push({
            id: `guest_${Date.now()}`,
            sessionId: data.session.sessionId,
            senderType: 'guest',
            senderName: data.session.guestName,
            content: initialMessage.trim(),
            messageType: 'text',
            createdAt: new Date().toISOString(),
            isRead: true,
          });
        }
        setMessages(newMessages);
        if (initialMessage?.trim() && wsRef.current?.readyState === WebSocket.OPEN) {
          setTimeout(() => {
            wsRef.current?.send(JSON.stringify({
              type: 'message',
              sessionId: data.session.sessionId,
              content: initialMessage.trim(),
              senderType: 'guest',
              senderName: data.session.guestName,
            }));
          }, 300);
        }
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not start chat');
    }
  };

  const handleTalkToAgent = () => {
    if (isAuthenticated && user) {
      startChat(user.name || '', user.email || '', user.phone || '');
    } else {
      setView('form');
    }
  };

  const resetChat = () => {
    setSession(null);
    setMessages([]);
    setSelectedFaq(null);
    setInput('');
    setIsTyping(false);
    setView('faq-menu');
    seenMessageIdsRef.current.clear();
    if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      ws.close();
    }
    shouldReconnectRef.current = false;
  };

  const handleSend = () => {
    const text = input.trim();
    if (!text || !session) return;
    if (session.status === 'closed' || session.status === 'resolved') {
      Alert.alert('Chat Closed', 'This chat has been closed. Please start a new chat.');
      return;
    }
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'message',
        sessionId: session.sessionId,
        content: text,
        senderType: 'guest',
        senderName: session.guestName,
      }));
    }
    setMessages((prev) => [
      ...prev,
      {
        id: `pending_${Date.now()}`,
        sessionId: session.sessionId,
        senderType: 'guest',
        senderName: session.guestName,
        content: text,
        messageType: 'text',
        createdAt: new Date().toISOString(),
        isRead: true,
      },
    ]);
    setInput('');
  };

  const handleTyping = () => {
    if (!session || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    // Throttle typing events: send at most once every 1.5s while user is actively typing
    const now = Date.now();
    if (now - lastTypingSentRef.current < 1500) return;
    lastTypingSentRef.current = now;
    wsRef.current.send(JSON.stringify({ type: 'typing', sessionId: session.sessionId }));
  };

  const online = isWithinBusinessHours(botConfig.businessHours);

  /* ─── Render helpers ─── */
  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isGuest = item.senderType === 'guest';
    const isSystem = item.senderType === 'system';
    const isBot = item.senderType === 'bot';

    if (isSystem) {
      return (
        <View style={{ alignItems: 'center', marginVertical: 8 }}>
          <View style={styles.systemBubble}>
            <Text style={styles.systemText}>{item.content}</Text>
          </View>
        </View>
      );
    }

    return (
      <View style={[styles.msgRow, isGuest ? styles.msgRowRight : styles.msgRowLeft]}>
        <View style={[
          styles.bubble,
          isGuest ? styles.guestBubble : isBot ? styles.botBubble : styles.agentBubble,
        ]}>
          {isBot && <Text style={styles.botLabel}>Bot</Text>}
          <Text style={isGuest ? styles.guestText : isBot ? styles.botText : styles.agentText}>
            {item.content}
          </Text>
          <Text style={[styles.timeText, isGuest ? styles.guestTime : styles.agentTime]}>
            {formatTime(item.createdAt)}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.headerIcon}>
              <Ionicons name="chatbubbles" size={18} color="#fff" />
            </View>
            <View>
              <Text style={styles.headerTitle}>Live Support</Text>
              <View style={styles.statusRow}>
                <View style={[styles.statusDot, { backgroundColor: online ? '#34d399' : '#9ca3af' }]} />
                <Text style={styles.statusText}>
                  {!isConnected && session ? 'Reconnecting...' : online ? 'Online' : 'Offline'}
                </Text>
              </View>
            </View>
          </View>
          {view === 'chat' && (
            <Pressable
              onPress={() => {
                Alert.alert(
                  'End Chat',
                  'Are you sure you want to end this chat?',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'End Chat',
                      style: 'destructive',
                      onPress: () => {
                        resetChat();
                        navigation.goBack();
                      },
                    },
                  ]
                );
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={styles.headerCloseBtn}
            >
              <Ionicons name="close" size={22} color="#fff" />
            </Pressable>
          )}
        </View>

        {/* Offline banner */}
        {botConfig.businessHours?.enabled && !online && (
          <View style={styles.offlineBanner}>
            <Ionicons name="time-outline" size={16} color="#92400e" />
            <Text style={styles.offlineText}>{botConfig.businessHours.offlineMessage}</Text>
            <Pressable
              onPress={() => navigation.goBack()}
              style={styles.backButton}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="arrow-back" size={16} color="#92400e" />
              <Text style={styles.backButtonText}>Back</Text>
            </Pressable>
          </View>
        )}

        {/* Body */}
        {view === 'faq-menu' ? (
          <UniversalScrollView style={styles.body} contentContainerStyle={styles.faqContent}>
            {botConfigLoading ? (
              <ActivityIndicator color="#ad3132" style={{ marginTop: 40 }} />
            ) : (
              <View>
                <View style={styles.welcomeBox}>
                  <View style={styles.welcomeIcon}>
                    <Ionicons name="chatbubbles" size={28} color="#ad3132" />
                  </View>
                  <Text style={styles.welcomeTitle}>{botConfig.welcomeTitle}</Text>
                  <Text style={styles.welcomeSubtitle}>{botConfig.welcomeSubtitle}</Text>
                </View>

                {botConfig.topics.map((faq) => (
                  <Pressable
                    key={faq.id}
                    style={styles.topicBtn}
                    onPress={() => { setSelectedFaq(faq); setView('faq-answer'); }}
                  >
                    <View style={styles.topicIcon}>
                      <Ionicons name={faq.icon as any} size={20} color="#ad3132" />
                    </View>
                    <Text style={styles.topicLabel}>{faq.label}</Text>
                    <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
                  </Pressable>
                ))}

                <Pressable style={styles.agentBtn} onPress={handleTalkToAgent}>
                  <View style={[styles.topicIcon, { backgroundColor: 'rgba(173,49,50,0.15)' }]}>
                    <Ionicons name="chatbubbles" size={20} color="#ad3132" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.agentLabel}>{botConfig.agentButtonLabel}</Text>
                    <Text style={styles.agentSub}>{botConfig.agentButtonSubtext}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#ad3132" />
                </Pressable>

                <Pressable style={[styles.agentBtn, { marginTop: 10, borderColor: 'rgba(90,62,43,0.2)', backgroundColor: 'rgba(90,62,43,0.04)' }]} onPress={() => setView('ticket')}>
                  <View style={[styles.topicIcon, { backgroundColor: 'rgba(90,62,43,0.12)' }]}>
                    <Ionicons name="ticket-outline" size={20} color="#5a3e2b" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.agentLabel, { color: '#5a3e2b' }]}>Raise a Ticket</Text>
                    <Text style={styles.agentSub}>Submit a support request for later response</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#5a3e2b" />
                </Pressable>
              </View>
            )}
          </UniversalScrollView>
        ) : view === 'faq-answer' && selectedFaq ? (
          <UniversalScrollView style={styles.body} contentContainerStyle={styles.faqContent}>
            <Text style={styles.answerTitle}>{selectedFaq.label}</Text>
            <View style={styles.answerBox}>
              <Text style={styles.answerText}>{selectedFaq.answer}</Text>
            </View>
            <View style={styles.helpfulBox}>
              <Text style={styles.helpfulText}>Was this helpful?</Text>
              <View style={styles.helpfulRow}>
                <Pressable style={[styles.helpfulBtn, { marginRight: 10 }]} onPress={() => setView('faq-menu')}>
                  <Text style={styles.helpfulBtnText}>Yes, thanks!</Text>
                </Pressable>
                <Pressable style={styles.talkAgentBtn} onPress={handleTalkToAgent}>
                  <Text style={styles.talkAgentBtnText}>No, talk to agent</Text>
                </Pressable>
              </View>
            </View>
          </UniversalScrollView>
        ) : view === 'form' ? (
          <UniversalScrollView style={styles.body} contentContainerStyle={styles.formContent}>
            <View style={styles.welcomeBox}>
              <View style={styles.welcomeIcon}>
                <Ionicons name="chatbubbles" size={28} color="#ad3132" />
              </View>
              <Text style={styles.welcomeTitle}>{botConfig.welcomeTitle}</Text>
              <Text style={styles.welcomeSubtitle}>{botConfig.welcomeSubtitle}</Text>
            </View>
            <View style={styles.formBox}>
              <TextInput
                style={[styles.input, { marginBottom: 10 }]}
                placeholder="Your name *"
                value={guestName}
                onChangeText={setGuestName}
                placeholderTextColor="#9ca3af"
              />
              <TextInput
                style={[styles.input, { marginBottom: 10 }]}
                placeholder="Email (optional)"
                value={guestEmail}
                onChangeText={setGuestEmail}
                keyboardType="email-address"
                placeholderTextColor="#9ca3af"
              />
              <TextInput
                style={[styles.input, { marginBottom: 10 }]}
                placeholder="Phone (optional)"
                value={guestPhone}
                onChangeText={setGuestPhone}
                keyboardType="phone-pad"
                placeholderTextColor="#9ca3af"
              />
              <Pressable
                style={[styles.startChatBtn, (!guestName.trim()) && styles.startChatBtnDisabled]}
                onPress={() => startChat(guestName, guestEmail, guestPhone)}
                disabled={!guestName.trim()}
              >
                <Text style={styles.startChatBtnText}>Start Chat</Text>
              </Pressable>
              {botConfig.enabled && (
                <Pressable onPress={() => setView('faq-menu')}>
                  <Text style={styles.backToFaq}>← Back to FAQ</Text>
                </Pressable>
              )}
            </View>
          </UniversalScrollView>
        ) : view === 'ticket' ? (
          <UniversalScrollView style={styles.body} contentContainerStyle={styles.formContent}>
            <View style={styles.welcomeBox}>
              <View style={[styles.welcomeIcon, { backgroundColor: 'rgba(90,62,43,0.08)' }]}>
                <Ionicons name="ticket-outline" size={28} color="#5a3e2b" />
              </View>
              <Text style={styles.welcomeTitle}>Raise a Ticket</Text>
              <Text style={styles.welcomeSubtitle}>Describe your issue and we will get back to you via email.</Text>
            </View>
            <View style={styles.formBox}>
              <TextInput style={styles.input} placeholder="Your name *" value={guestName} onChangeText={setGuestName} placeholderTextColor="#9ca3af" />
              <TextInput style={styles.input} placeholder="Email *" value={guestEmail} onChangeText={setGuestEmail} keyboardType="email-address" placeholderTextColor="#9ca3af" />
              <TextInput style={styles.input} placeholder="Phone (optional)" value={guestPhone} onChangeText={setGuestPhone} keyboardType="phone-pad" placeholderTextColor="#9ca3af" />
              <TextInput style={styles.input} placeholder="Subject *" value={ticketSubject} onChangeText={setTicketSubject} placeholderTextColor="#9ca3af" />
              <View style={styles.categoryRow}>
                {['Order Issue', 'Product Query', 'Refund', 'Technical', 'Other'].map((cat) => (
                  <Pressable key={cat} style={[styles.categoryChip, ticketCategory === cat && styles.categoryChipActive]} onPress={() => setTicketCategory(cat)}>
                    <Text style={[styles.categoryChipText, ticketCategory === cat && styles.categoryChipTextActive]}>{cat}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                style={[styles.input, { height: 100, textAlignVertical: 'top', paddingTop: 12 }]}
                placeholder="Describe your issue in detail..."
                value={ticketDescription}
                onChangeText={setTicketDescription}
                multiline
                numberOfLines={4}
                placeholderTextColor="#9ca3af"
              />
              <TextInput style={styles.input} placeholder="Order ID (optional)" value={ticketOrderId} onChangeText={setTicketOrderId} placeholderTextColor="#9ca3af" />
              <Pressable
                style={[styles.startChatBtn, { backgroundColor: '#5a3e2b' }, (!guestName.trim() || !guestEmail.trim() || !ticketSubject.trim() || !ticketCategory || !ticketDescription.trim()) && styles.startChatBtnDisabled]}
                onPress={async () => {
                  if (!guestName.trim() || !guestEmail.trim() || !ticketSubject.trim() || !ticketCategory || !ticketDescription.trim()) return;
                  setSending(true);
                  try {
                    const data = await apiRequest<any>('POST', '/api/chat/tickets', {
                      name: guestName.trim(),
                      email: guestEmail.trim(),
                      phone: guestPhone.trim() || undefined,
                      subject: ticketSubject.trim(),
                      category: ticketCategory,
                      description: ticketDescription.trim(),
                      orderId: ticketOrderId.trim() || undefined,
                      guestId: getGuestId(),
                    }, { auth: false });
                    if (data.success) {
                      setTicketSubmitted(true);
                      setTicketSubject('');
                      setTicketCategory('');
                      setTicketDescription('');
                      setTicketOrderId('');
                      setView('ticket-success');
                    } else {
                      Alert.alert('Error', data.error || 'Failed to submit ticket');
                    }
                  } catch (err: any) {
                    Alert.alert('Error', err.message || 'Failed to submit ticket');
                  } finally {
                    setSending(false);
                  }
                }}
                disabled={!guestName.trim() || !guestEmail.trim() || !ticketSubject.trim() || !ticketCategory || !ticketDescription.trim()}
              >
                <Text style={styles.startChatBtnText}>{sending ? 'Submitting...' : 'Submit Ticket'}</Text>
              </Pressable>
              <Pressable onPress={() => setView('faq-menu')}>
                <Text style={styles.backToFaq}>← Back to FAQ</Text>
              </Pressable>
            </View>
          </UniversalScrollView>
        ) : view === 'ticket-success' ? (
          <View style={[styles.body, { justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
            <View style={[styles.welcomeIcon, { backgroundColor: 'rgba(52,211,153,0.1)', width: 64, height: 64 }]}>
              <Ionicons name="checkmark-circle" size={32} color="#10b981" />
            </View>
            <Text style={[styles.welcomeTitle, { marginTop: 16 }]}>Ticket Submitted!</Text>
            <Text style={[styles.welcomeSubtitle, { textAlign: 'center', marginTop: 6 }]}>
              Thank you for reaching out. Our support team will review your request and respond via email as soon as possible.
            </Text>
            <Pressable style={[styles.startChatBtn, { backgroundColor: '#5a3e2b', marginTop: 24, width: '100%' }]} onPress={() => { setTicketSubmitted(false); setView('faq-menu'); }}>
              <Text style={styles.startChatBtnText}>Back to Support</Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <FlatList
              ref={flatListRef}
              data={messages}
              keyExtractor={(item) => item.id}
              renderItem={renderMessage}
              contentContainerStyle={styles.chatContent}
              style={{ flex: 1 }}
              ListFooterComponent={
                <View style={{ alignItems: 'flex-start' }}>
                  {isTyping && (
                    <View style={{ alignItems: 'flex-start', marginTop: 4 }}>
                      <View style={styles.typingBubble}>
                        <View style={styles.typingDot} />
                        <View style={[styles.typingDot, { marginHorizontal: 4 }]} />
                        <View style={styles.typingDot} />
                      </View>
                      <Text style={styles.typingLabel}>Agent is typing...</Text>
                    </View>
                  )}
                  {session?.status === 'waiting' &&
                    !messages.some((m) => m.senderType === 'agent') &&
                    !messages.some(
                      (m) =>
                        m.senderType === 'system' &&
                        typeof m.content === 'string' &&
                        /assigned|joined/i.test(m.content)
                    ) && (
                    <View style={{ alignItems: 'center', alignSelf: 'stretch', gap: 10, paddingVertical: 24 }}>
                      <View style={{ position: 'relative' }}>
                        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(173,49,50,0.12)', alignItems: 'center', justifyContent: 'center' }}>
                          <Ionicons name="person" size={20} color="#ad3132" />
                        </View>
                        <View style={{ position: 'absolute', bottom: -2, right: -2 }}>
                          <Animated.View style={{ transform: [{ scale: pulseScale }], opacity: pulseOpacity, position: 'absolute', width: 14, height: 14, borderRadius: 7, backgroundColor: '#10b981' }} />
                          <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: '#10b981', borderWidth: 2, borderColor: '#fff' }} />
                        </View>
                      </View>
                      <View style={{ alignItems: 'center', gap: 4 }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#374151' }}>Connecting you to an agent</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                          <Animated.View style={{ transform: [{ translateY: bounceAnim1 }], width: 5, height: 5, borderRadius: 2.5, backgroundColor: 'rgba(173,49,50,0.6)' }} />
                          <Animated.View style={{ transform: [{ translateY: bounceAnim2 }], width: 5, height: 5, borderRadius: 2.5, backgroundColor: 'rgba(173,49,50,0.6)' }} />
                          <Animated.View style={{ transform: [{ translateY: bounceAnim3 }], width: 5, height: 5, borderRadius: 2.5, backgroundColor: 'rgba(173,49,50,0.6)' }} />
                        </View>
                      </View>
                    </View>
                  )}
                </View>
              }
            />
            {session && session.status !== 'closed' && session.status !== 'resolved' ? (
              <View style={styles.inputBar}>
                <TextInput
                  style={styles.chatInput}
                  placeholder="Type a message..."
                  value={input}
                  onChangeText={(t) => {
                    setInput(t);
                    // Fire typing immediately (throttled inside handleTyping)
                    handleTyping();
                  }}
                  onSubmitEditing={handleSend}
                  placeholderTextColor="#9ca3af"
                />
                <Pressable
                  style={[styles.sendBtn, !input.trim() && styles.sendBtnDisabled]}
                  onPress={handleSend}
                  disabled={!input.trim()}
                >
                  <Ionicons name="send" size={18} color="#fff" />
                </Pressable>
              </View>
            ) : (
              <View style={styles.closedBar}>
                <Text style={styles.closedText}>This chat has been closed. </Text>
                <Pressable onPress={resetChat}>
                  <Text style={styles.closedLink}>Start new chat</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ─── Styles ─── */
const PRIMARY = '#ad3132';
const HEADER_BG = '#5a3e2b';

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: HEADER_BG },
  container: { flex: 1, backgroundColor: '#f9fafb' },

  header: {
    backgroundColor: HEADER_BG,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center' },
  headerCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  headerTitle: { color: '#fff', fontSize: 15, fontWeight: '700' },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  statusDot: { width: 8, height: 8, borderRadius: 4, marginRight: 5 },
  statusText: { color: 'rgba(255,255,255,0.75)', fontSize: 12 },

  offlineBanner: {
    backgroundColor: '#fffbeb',
    borderBottomWidth: 1,
    borderBottomColor: '#fde68a',
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  offlineText: { color: '#92400e', fontSize: 12, marginLeft: 8, flex: 1, lineHeight: 18 },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginLeft: 8,
  },
  backButtonText: {
    color: '#92400e',
    fontSize: 12,
    marginLeft: 4,
    fontWeight: '600',
  },

  body: { flex: 1 },
  faqContent: { padding: 16 },
  formContent: { padding: 20, paddingTop: 30 },
  chatContent: { padding: 12, paddingBottom: 20 },

  welcomeBox: { alignItems: 'center', marginBottom: 20 },
  welcomeIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(173,49,50,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  welcomeTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },
  welcomeSubtitle: { fontSize: 12, color: '#6b7280', marginTop: 4, textAlign: 'center' },

  topicBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#f3f4f6',
    backgroundColor: '#fff',
    marginBottom: 10,
  },
  topicIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(173,49,50,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  topicLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: '#374151' },

  agentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(173,49,50,0.15)',
    backgroundColor: 'rgba(173,49,50,0.04)',
    marginTop: 4,
  },
  agentLabel: { fontSize: 14, fontWeight: '600', color: '#111827' },
  agentSub: { fontSize: 11, color: '#6b7280', marginTop: 1 },

  backBtn: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  backText: { fontSize: 12, color: '#6b7280', marginLeft: 2 },
  answerHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  answerTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginLeft: 10 },
  answerBox: { backgroundColor: '#f9fafb', borderRadius: 14, padding: 16 },
  answerText: { fontSize: 13, color: '#374151', lineHeight: 20 },

  helpfulBox: { marginTop: 24, alignItems: 'center' },
  helpfulText: { fontSize: 12, color: '#6b7280', marginBottom: 10 },
  helpfulRow: { flexDirection: 'row', justifyContent: 'center' },
  helpfulBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#f3f4f6',
  },
  helpfulBtnText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  talkAgentBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: PRIMARY,
  },
  talkAgentBtnText: { fontSize: 12, fontWeight: '600', color: '#fff' },

  formBox: { marginTop: 4 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#111827',
  },
  startChatBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  startChatBtnDisabled: { opacity: 0.5 },
  startChatBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  backToFaq: { textAlign: 'center', color: '#6b7280', fontSize: 12, marginTop: 8 },

  msgRow: { marginVertical: 4, flexDirection: 'row' },
  msgRowRight: { justifyContent: 'flex-end' },
  msgRowLeft: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '80%', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18 },
  guestBubble: { backgroundColor: PRIMARY, borderTopRightRadius: 4 },
  agentBubble: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb', borderTopLeftRadius: 4 },
  botBubble: { backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#dbeafe', borderTopLeftRadius: 4 },
  guestText: { color: '#fff', fontSize: 13, lineHeight: 19 },
  agentText: { color: '#1f2937', fontSize: 13, lineHeight: 19 },
  botText: { color: '#1e3a8a', fontSize: 13, lineHeight: 19 },
  botLabel: { fontSize: 10, fontWeight: '700', color: '#2563eb', marginBottom: 2 },
  timeText: { fontSize: 10, marginTop: 4 },
  guestTime: { color: 'rgba(255,255,255,0.6)' },
  agentTime: { color: '#9ca3af' },

  systemBubble: {
    backgroundColor: '#f3f4f6',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  systemText: { fontSize: 11, color: '#6b7280' },

  typingBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 18,
    borderTopLeftRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    marginTop: 4,
  },
  typingDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#9ca3af' },
  typingLabel: { fontSize: 10, color: '#9ca3af', marginTop: 2, marginLeft: 4 },

  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    backgroundColor: '#fff',
  },
  chatInput: {
    flex: 1,
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
    maxHeight: 100,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  sendBtnDisabled: { opacity: 0.4 },

  closedBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
  },
  closedText: { fontSize: 12, color: '#6b7280' },
  closedLink: { fontSize: 12, color: PRIMARY, fontWeight: '600' },

  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  categoryChipActive: {
    backgroundColor: 'rgba(90,62,43,0.12)',
    borderColor: '#5a3e2b',
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#6b7280',
  },
  categoryChipTextActive: {
    color: '#5a3e2b',
    fontWeight: '700',
  },
});
