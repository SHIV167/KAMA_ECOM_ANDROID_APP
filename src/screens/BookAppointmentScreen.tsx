import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
// ScrollView still used for the main form scroll
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import { apiRequest } from '../lib/api';
import MobileHeader from '../components/MobileHeader';
import { useResponsive } from '../hooks/useResponsive';

type LocationType = 'online' | 'in_store' | 'home_visit';

type AppointmentTypeItem = { value: string; label: string; duration: number; price: number };

function normalizePhone(v: string) {
  return v.replace(/\D/g, '').slice(0, 10);
}

function toYmd(d: Date) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getNextDays(count: number) {
  const out: Date[] = [];
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  for (let i = 0; i < count; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    out.push(d);
  }
  return out;
}

export default function BookAppointmentScreen() {
  const navigation = useNavigation<any>();
  const user = useSelector((s: RootState) => s.auth.user);
  const { isTablet, formWidth } = useResponsive();

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');

  const [appointmentType, setAppointmentType] = useState<string>('');
  const [locationType, setLocationType] = useState<LocationType>('online');

  const upcomingDays = useMemo(() => getNextDays(14), []);
  const [selectedDate, setSelectedDate] = useState<string>(() => toYmd(new Date()));
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [customerNotes, setCustomerNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const queryClient = useQueryClient();

  const { data: serviceTypesResp } = useQuery<{ types?: AppointmentTypeItem[] }>({
    queryKey: ['appointment-service-types'],
    queryFn: async () => apiRequest('GET', '/api/appointments/service-types', undefined, { auth: false }),
    staleTime: 5 * 60 * 1000,
  });

  const appointmentTypes = useMemo(() => {
    const types = Array.isArray(serviceTypesResp?.types) ? serviceTypesResp?.types : [];
    return types;
  }, [serviceTypesResp]);

  const selectedType = useMemo(() => {
    const fromApi = appointmentTypes.find((t) => t.value === appointmentType);
    return (
      fromApi || {
        value: appointmentType,
        label: String(appointmentType).replace(/_/g, ' '),
        duration: 30,
        price: 0,
      }
    );
  }, [appointmentTypes, appointmentType]);

  const { data: availability, isLoading: availabilityLoading } = useQuery<{ slots?: Array<{ availableTimes?: string[] }> }>({
    queryKey: ['appointment-availability', selectedDate, locationType, appointmentType],
    queryFn: async () =>
      apiRequest('GET', `/api/appointments/availability?date=${encodeURIComponent(selectedDate)}&appointmentType=${encodeURIComponent(appointmentType)}`, undefined, {
        auth: false,
      }),
    staleTime: 0,
    enabled: Boolean(selectedDate),
  });

  const availableTimes = useMemo(() => {
    const slots = Array.isArray(availability?.slots) ? availability?.slots : [];
    const times = slots.flatMap((s) => (Array.isArray(s.availableTimes) ? s.availableTimes : []));
    return [...new Set(times)].sort();
  }, [availability]);

  const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

  const submit = async () => {
    const nm = customerName.trim();
    const em = customerEmail.trim().toLowerCase();
    const ph = normalizePhone(customerPhone);

    if (!nm) return Alert.alert('Missing', 'Customer name is required');
    if (!isValidEmail(em)) return Alert.alert('Invalid', 'Enter a valid email address');
    if (ph.length !== 10) return Alert.alert('Invalid', 'Enter a valid 10-digit mobile number');

    if (!selectedDate) return Alert.alert('Missing', 'Please select a date');
    if (!selectedTime) return Alert.alert('Missing', 'Please select a time');

    const parsed = new Date(`${selectedDate}T${selectedTime}:00`);
    if (Number.isNaN(parsed.getTime())) return Alert.alert('Invalid', 'Please select a valid date/time');

    setSubmitting(true);
    try {
      await apiRequest(
        'POST',
        '/api/appointments',
        {
          customerName: nm,
          customerEmail: em,
          customerPhone: ph,
          appointmentType,
          title: selectedType.label,
          description: selectedType.label,
          appointmentDate: parsed.toISOString(),
          duration: selectedType.duration,
          timezone: 'Asia/Kolkata',
          locationType,
          customerNotes: customerNotes.trim() || undefined,
          source: 'native',
        },
        { auth: true }
      );

      const uid = user?.id ? String(user.id) : undefined;
      if (uid) {
        queryClient.invalidateQueries({ queryKey: ['my-appointments', uid] });
        queryClient.invalidateQueries({ queryKey: ['my-appointment-stats', uid] });
        // Also invalidate broader patterns to catch any edge cases
        queryClient.invalidateQueries({ queryKey: ['my-appointments'] });
        queryClient.invalidateQueries({ queryKey: ['my-appointment-stats'] });
      }

      Alert.alert('Booked', 'Appointment booked successfully. Confirmation SMS/Email will be sent.', [
        { text: 'OK', onPress: () => navigation.navigate('Appointments') },
      ]);
    } catch (e: any) {
      Alert.alert('Failed', e?.message || 'Could not book appointment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-white">
      <MobileHeader title="Book Appointment" showBack onBack={() => navigation.goBack()} />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingBottom: 32,
          ...(isTablet ? { maxWidth: formWidth, alignSelf: 'center', width: '100%' } : {}),
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="px-4 pt-6">
          <Text className="text-2xl font-extrabold text-zinc-900">Select Date & Time</Text>
          <Text className="text-sm text-zinc-500 mt-1">Choose your preferred appointment slot</Text>

          <Text className="text-lg font-semibold text-zinc-900 mt-6">Your details</Text>

          <View className="mt-3">
            <TextInput
              value={customerName}
              onChangeText={setCustomerName}
              placeholder="Full Name *"
              placeholderTextColor="#94a3b8"
              style={appointmentUi.input}
            />
            <TextInput
              value={customerEmail}
              onChangeText={setCustomerEmail}
              placeholder="Email Address *"
              keyboardType="email-address"
              autoCapitalize="none"
              placeholderTextColor="#94a3b8"
              style={appointmentUi.input}
            />
            <TextInput
              value={customerPhone}
              onChangeText={(t) => setCustomerPhone(normalizePhone(t))}
              placeholder="Phone Number *"
              keyboardType="number-pad"
              maxLength={10}
              placeholderTextColor="#94a3b8"
              style={appointmentUi.input}
            />
          </View>

          <Text className="text-lg font-semibold text-zinc-900 mt-7">Appointment type</Text>
          <View className="mt-3">
            {(appointmentTypes.length > 0 ? appointmentTypes : [selectedType]).map((t) => {
              const active = t.value === appointmentType;
              return (
                <Pressable
                  key={t.value}
                  onPress={() => setAppointmentType(t.value)}
                  className={`flex-row items-center justify-between px-4 py-3 rounded-2xl border ${active ? 'bg-zinc-900 border-zinc-900' : 'bg-white border-zinc-200'} mb-3`}
                >
                  <View>
                    <Text className={`${active ? 'text-white' : 'text-zinc-900'} font-semibold`}>{t.label}</Text>
                    <Text className={`${active ? 'text-white/70' : 'text-zinc-500'} text-xs mt-1`}>{t.duration} min • ₹{t.price}</Text>
                  </View>
                  <Ionicons name={active ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={active ? '#fff' : '#a1a1aa'} />
                </Pressable>
              );
            })}
          </View>

          <Text className="text-lg font-semibold text-zinc-900 mt-4">Location</Text>
          <View className="mt-3 flex-row">
            {([
              { value: 'online', label: 'Online' },
              { value: 'in_store', label: 'In Store' },
              { value: 'home_visit', label: 'Home Visit' },
            ] as Array<{ value: LocationType; label: string }>).map((x) => {
              const active = x.value === locationType;
              return (
                <Pressable
                  key={x.value}
                  onPress={() => setLocationType(x.value)}
                  className={`flex-1 px-3 py-3 rounded-2xl border ${active ? 'bg-zinc-900 border-zinc-900' : 'bg-white border-zinc-200'}`}
                >
                  <Text className={`${active ? 'text-white' : 'text-zinc-900'} font-semibold text-center`}>{x.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text className="text-lg font-semibold text-zinc-900 mt-7">Select Date</Text>
          <View className="flex-row flex-wrap mt-3" style={{ gap: 10 }}>
            {upcomingDays.map((d) => {
              const ymd = toYmd(d);
              const active = ymd === selectedDate;
              const label = d.toLocaleDateString('en-US', { weekday: 'short' });
              const day = d.getDate();
              return (
                <Pressable
                  key={ymd}
                  onPress={() => {
                    setSelectedDate(ymd);
                    setSelectedTime('');
                  }}
                  style={[
                    active ? appointmentUi.dateChipActive : appointmentUi.dateChip,
                    { width: '30.5%' },
                  ]}
                >
                  <Text style={active ? appointmentUi.dateDowActive : appointmentUi.dateDow}>{label}</Text>
                  <Text style={active ? appointmentUi.dateDayActive : appointmentUi.dateDay}>{day}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text className="text-lg font-semibold text-zinc-900 mt-6">Available Times</Text>
          {availabilityLoading ? (
            <Text className="text-sm text-zinc-500 mt-2">Loading slots...</Text>
          ) : availableTimes.length === 0 ? (
            <Text className="text-sm text-zinc-500 mt-2">No slots available for this date.</Text>
          ) : (
            <View className="flex-row flex-wrap mt-3" style={{ gap: 10 }}>
              {availableTimes.map((t) => {
                const active = t === selectedTime;
                return (
                  <Pressable
                    key={t}
                    onPress={() => setSelectedTime(t)}
                    style={active ? appointmentUi.timePillActive : appointmentUi.timePill}
                  >
                    <Text style={active ? appointmentUi.timePillTextActive : appointmentUi.timePillText}>{t}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <Text className="text-lg font-semibold text-zinc-900 mt-7">Special Requests (Optional)</Text>
          <TextInput
            value={customerNotes}
            onChangeText={setCustomerNotes}
            placeholder="Any specific requirements or questions..."
            multiline
            placeholderTextColor="#94a3b8"
            style={appointmentUi.textarea}
            textAlignVertical="top"
          />

          <Pressable
            onPress={submit}
            disabled={submitting}
            style={submitting ? appointmentUi.primaryButtonDisabled : appointmentUi.primaryButton}
          >
            <View style={appointmentUi.primaryButtonInner}>
              {submitting ? <Ionicons name="time-outline" size={18} color="#475569" /> : <Ionicons name="calendar-outline" size={18} color="#fff" />}
              <Text style={submitting ? appointmentUi.primaryButtonTextDisabled : appointmentUi.primaryButtonText}>
                {submitting ? 'Booking...' : 'Book Appointment'}
              </Text>
            </View>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const appointmentUi = StyleSheet.create({
  input: {
    height: 54,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    paddingHorizontal: 14,
    backgroundColor: '#fff',
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '600',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  textarea: {
    marginTop: 12,
    minHeight: 110,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#fff',
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '600',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  dateChip: {
    height: 74,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateChipActive: {
    height: 74,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ad3132',
    backgroundColor: '#ad3132',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#ad3132',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  dateDow: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '800',
  },
  dateDowActive: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 12,
    fontWeight: '800',
  },
  dateDay: {
    marginTop: 4,
    color: '#0f172a',
    fontSize: 20,
    fontWeight: '900',
  },
  dateDayActive: {
    marginTop: 4,
    color: '#fff',
    fontSize: 20,
    fontWeight: '900',
  },
  timePill: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timePillActive: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ad3132',
    backgroundColor: '#ad3132',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#ad3132',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  timePillText: {
    color: '#0f172a',
    fontWeight: '800',
  },
  timePillTextActive: {
    color: '#fff',
    fontWeight: '900',
  },
  primaryButton: {
    marginTop: 30,
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ad3132',
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  primaryButtonDisabled: {
    marginTop: 30,
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#e5e7eb',
  },
  primaryButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '900',
  },
  primaryButtonTextDisabled: {
    color: '#475569',
    fontSize: 15,
    fontWeight: '900',
  },
});
