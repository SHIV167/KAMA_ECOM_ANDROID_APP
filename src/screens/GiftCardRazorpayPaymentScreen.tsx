import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { WebView } from 'react-native-webview';
import MobileHeader from '../components/MobileHeader';
import { apiRequest } from '../lib/api';
import { clearGiftCardCart } from '../store/slices/giftCardSlice';

type RouteParams = {
  keyId: string;
  orderId: string;
  amount: number; // paise
  currency: string;
  preferredPaymentMethod?: 'upi' | 'card' | 'prepaid';
  dbOrderId?: string;
};

export default function GiftCardRazorpayPaymentScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { keyId, orderId, amount, currency, preferredPaymentMethod } = (route.params || {}) as RouteParams;

  const dispatch = useDispatch();
  const webRef = useRef<WebView>(null);
  const [submitting, setSubmitting] = useState(false);

  const html = useMemo(() => {
    const safeKeyId = String(keyId || '');
    const safeOrderId = String(orderId || '');
    const safeAmount = Number(amount || 0);
    const safeCurrency = String(currency || 'INR');

    const safePreferredMethod = preferredPaymentMethod === 'upi' ? 'upi' : preferredPaymentMethod === 'card' ? 'card' : preferredPaymentMethod === 'prepaid' ? 'prepaid' : null;

    return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Razorpay</title>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
</head>
<body style="margin:0;padding:0;background:#ffffff;">
<script>
(function(){
  function send(type, payload){
    try { window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, payload: payload })); } catch (e) {}
  }
  function openRazorpay(){
    var options = {
      key: ${JSON.stringify(safeKeyId)},
      amount: ${JSON.stringify(safeAmount)},
      currency: ${JSON.stringify(safeCurrency)},
      order_id: ${JSON.stringify(safeOrderId)},
      handler: function (response){ send('success', response); },
      modal: { ondismiss: function(){ send('dismiss', { message: 'dismissed' }); } },
      method: {
        upi: ${safePreferredMethod === 'upi' ? 'true' : 'false'},
        card: ${safePreferredMethod === 'card' || safePreferredMethod === 'prepaid' ? 'true' : 'false'},
        netbanking: ${safePreferredMethod === 'prepaid' ? 'true' : 'false'},
        wallet: ${safePreferredMethod === 'prepaid' ? 'true' : 'false'},
        emi: false,
        paylater: false
      },
      theme: { color: '#ad3132' }
    };

    try {
      var rzp = new Razorpay(options);
      rzp.on('payment.failed', function(resp){ send('failed', resp && resp.error ? resp.error : resp); });
      rzp.open();
    } catch (e) {
      send('error', { message: String(e && e.message ? e.message : e) });
    }
  }

  if (document.readyState === 'complete') {
    openRazorpay();
  } else {
    window.onload = openRazorpay;
  }
})();
</script>
</body>
</html>`;
  }, [keyId, orderId, amount, currency, preferredPaymentMethod]);

  const onMessage = async (e: any) => {
    if (submitting) return;

    let msg: any = null;
    try {
      msg = JSON.parse(e?.nativeEvent?.data || '{}');
    } catch {
      return;
    }

    if (!msg?.type) return;

    if (msg.type === 'dismiss') {
      Alert.alert('Payment cancelled', 'You closed the payment window.');
      navigation.goBack();
      return;
    }

    if (msg.type === 'failed' || msg.type === 'error') {
      Alert.alert('Payment failed', msg?.payload?.description || msg?.payload?.message || 'Payment failed');
      navigation.goBack();
      return;
    }

    if (msg.type !== 'success') return;

    setSubmitting(true);
    try {
      const payload = {
        razorpay_order_id: msg.payload?.razorpay_order_id,
        razorpay_payment_id: msg.payload?.razorpay_payment_id,
        razorpay_signature: msg.payload?.razorpay_signature,
        orderId: orderId,
      };

      const verifyResp = await apiRequest<any>('POST', '/api/razorpay/verify-giftcard', payload, {
        auth: false,
      });

      const nextId = String(verifyResp?.dbOrderId || verifyResp?.orderId || orderId);

      navigation.reset({
        index: 1,
        routes: [{ name: 'Main' }, { name: 'GiftCardThankYou', params: { id: nextId } }],
      });

      setTimeout(() => {
        dispatch(clearGiftCardCart());
      }, 600);
    } catch (err) {
      Alert.alert('Verification failed', err instanceof Error ? err.message : 'Payment verification failed');
      navigation.goBack();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-white">
      <MobileHeader title="Payment" showBack onBack={() => navigation.goBack()} />

      <View className="flex-1">
        <WebView
          ref={webRef}
          originWhitelist={['*']}
          source={{ html }}
          onMessage={onMessage}
          startInLoadingState
          renderLoading={() => (
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator />
            </View>
          )}
        />

        {submitting ? (
          <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(255,255,255,0.75)' }} />
        ) : null}
      </View>
    </SafeAreaView>
  );
}
