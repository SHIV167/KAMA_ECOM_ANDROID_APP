import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import { apiRequest } from '../lib/api';
import MobileHeader from '../components/MobileHeader';

type AppointmentType = 'consultation' | 'product_demo' | 'skincare_session' | 'makeup_session' | 'wellness_consultation';

type LocationType = 'online' | 'in_store' | 'home_visit';

const APPOINTMENT_TYPES: Array<{ value: AppointmentType; label: string; duration: number; price: number }> = [
  { value: 'consultation', label: 'Consultation', duration: 30, price: 0 },
  { value: 'product_demo', label: 'Product Demo', duration: 45, price: 0 },
  { value: 'skincare_session', label: 'Skincare Session', duration: 60, price: 499 },
  { value: 'makeup_session', label: 'Makeup Session', duration: 90, price: 999 },
  { value: 'wellness_consultation', label: 'Wellness', duration: 60, price: 799 },
];

function normalizePhone(v: string) {
  return v.replace(/\D/g, '').slice(0, 10);
}

export default function BookAppointmentScreen() {
  const navigation = useNavigation<any>();
  const user = useSelector((s: RootState) => s.auth.user);

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');

  const [appointmentType, setAppointmentType] = useState<AppointmentType>('consultation');
  const [locationType, setLocationType] = useState<LocationType>('online');

  const [appointmentDate, setAppointmentDate] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const selectedType = useMemo(() => APPOINTMENT_TYPES.find((t) => t.value === appointmentType)!, [appointmentType]);

  const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

  const submit = async () => {
    const nm = customerName.trim();
    const em = customerEmail.trim().toLowerCase();
    const ph = normalizePhone(customerPhone);

    if (!nm) return Alert.alert('Missing', 'Customer name is required');
    if (!isValidEmail(em)) return Alert.alert('Invalid', 'Enter a valid email address');
    if (ph.length !== 10) return Alert.alert('Invalid', 'Enter a valid 10-digit mobile number');

    // Keep it simple: accept ISO string input from user
    // Example: 2026-04-26T18:30:00
    const dt = appointmentDate.trim();
    if (!dt) return Alert.alert('Missing', 'Appointment date/time is required');

    const parsed = new Date(dt);
    if (Number.isNaN(parsed.getTime())) {
      return Alert.alert('Invalid', 'Enter appointment date in format: YYYY-MM-DDTHH:mm:ss');
    }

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
        { auth: false }
      );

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
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-white">
      <MobileHeader title="Book Appointment" showBack onBack={() => navigation.goBack()} />
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <View className="px-4 pt-6">
          <Text className="text-lg font-semibold text-zinc-900">Your details</Text>

          <View className="mt-3 gap-3">
            <TextInput
              value={customerName}
              onChangeText={setCustomerName}
              placeholder="Full name"
              className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
            />
            <TextInput
              value={customerEmail}
              onChangeText={setCustomerEmail}
              placeholder="Email"
              keyboardType="email-address"
              autoCapitalize="none"
              className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
            />
            <TextInput
              value={customerPhone}
              onChangeText={(t) => setCustomerPhone(normalizePhone(t))}
              placeholder="Mobile number"
              keyboardType="number-pad"
              maxLength={10}
              className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900"
            />
          </View>

          <Text className="text-lg font-semibold text-zinc-900 mt-7">Appointment type</Text>
          <View className="mt-3">
            {APPOINTMENT_TYPES.map((t) => {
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
          <View className="mt-3 flex-row gap-3">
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

          <Text className="text-lg font-semibold text-zinc-900 mt-7">Date & time</Text>
          <Text className="text-xs text-zinc-500 mt-2">Enter: YYYY-MM-DDTHH:mm:ss (example: 2026-04-26T18:30:00)</Text>
          <TextInput
            value={appointmentDate}
            onChangeText={setAppointmentDate}
            placeholder="2026-04-26T18:30:00"
            autoCapitalize="none"
            className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900 mt-3"
          />

          <Text className="text-lg font-semibold text-zinc-900 mt-7">Notes (optional)</Text>
          <TextInput
            value={customerNotes}
            onChangeText={setCustomerNotes}
            placeholder="Any notes for the consultant"
            multiline
            className="border border-zinc-200 rounded-xl px-4 py-3 text-zinc-900 mt-3"
            style={{ minHeight: 90, textAlignVertical: 'top' }}
          />

          <Pressable
            onPress={submit}
            disabled={submitting}
            className={`mt-8 rounded-2xl py-4 items-center ${submitting ? 'bg-zinc-300' : 'bg-[#ad3132]'}`}
          >
            <Text className={`font-semibold ${submitting ? 'text-zinc-700' : 'text-white'}`}>{submitting ? 'Booking...' : 'Book Appointment'}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
