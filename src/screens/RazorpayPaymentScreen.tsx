import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { WebView } from 'react-native-webview';
import MobileHeader from '../components/MobileHeader';
import { apiRequest } from '../lib/api';
import { clearCart } from '../store/slices/cartSlice';
import { trackCheckout } from '../lib/crashlyticsHelper';

type RouteParams = {
  keyId: string;
  orderId: string;
  amount: number; // paise
  currency: string;
  pendingOrderPayload: any;
  preferredPaymentMethod?: 'upi' | 'card';
  dbOrderId?: string; // Database order ID if order was created before payment
};

export default function RazorpayPaymentScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { keyId, orderId, amount, currency, pendingOrderPayload, preferredPaymentMethod } = (route.params || {}) as RouteParams;

  const dispatch = useDispatch();
  const webRef = useRef<WebView>(null);
  const [submitting, setSubmitting] = useState(false);

  const html = useMemo(() => {
    const safeKeyId = String(keyId || '');
    const safeOrderId = String(orderId || '');
    const safeAmount = Number(amount || 0);
    const safeCurrency = String(currency || 'INR');

    const safePreferredMethod = preferredPaymentMethod === 'upi' ? 'upi' : preferredPaymentMethod === 'card' ? 'card' : null;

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
      try {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, payload: payload }));
      } catch (e) {}
    }

    function openRazorpay(){
      var options = {
        key: ${JSON.stringify(safeKeyId)},
        amount: ${JSON.stringify(safeAmount)},
        currency: ${JSON.stringify(safeCurrency)},
        order_id: ${JSON.stringify(safeOrderId)},
        handler: function (response){
          send('success', response);
        },
        modal: {
          ondismiss: function(){
            send('dismiss', { message: 'dismissed' });
          }
        },
        method: {
          upi: ${safePreferredMethod === 'upi' ? 'true' : 'false'},
          card: ${safePreferredMethod === 'card' ? 'true' : 'false'},
          netbanking: ${safePreferredMethod ? 'false' : 'true'},
          wallet: ${safePreferredMethod ? 'false' : 'true'},
          emi: false,
          paylater: false
        },
        theme: { color: '#ad3132' }
      };

      try {
        var rzp = new Razorpay(options);
        rzp.on('payment.failed', function(resp){
          send('failed', resp && resp.error ? resp.error : resp);
        });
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
  }, [keyId, orderId, amount, currency]);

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
      trackCheckout.paymentFailed(msg.payload, preferredPaymentMethod || 'razorpay', amount ? amount / 100 : undefined);
      Alert.alert('Payment failed', msg?.payload?.description || msg?.payload?.message || 'Payment failed');
      navigation.goBack();
      return;
    }

    if (msg.type !== 'success') return;

    setSubmitting(true);
    try {
      const verifyResp = await apiRequest<{ valid: boolean; message?: string }>('POST', '/api/razorpay/verify', msg.payload, {
        auth: false,
      });

      if (!verifyResp?.valid) {
        throw new Error(verifyResp?.message || 'Payment verification failed');
      }

      const payload = { ...pendingOrderPayload };
      payload.order = { ...payload.order, paymentStatus: 'paid' };
      if (msg.payload?.razorpay_payment_id) {
        payload.order.paymentId = msg.payload.razorpay_payment_id;
      }

      const data = await apiRequest<any>('POST', '/api/orders', payload, { auth: false });

      // Validate response has order ID (support multiple shapes)
      const createdOrderId =
        data?.order?.id ||
        data?.order?._id ||
        data?.id ||
        data?._id ||
        data?.orderId;
      if (!createdOrderId) {
        console.error('[RazorpayPayment] Order creation response missing order.id:', JSON.stringify(data));
        throw new Error('Order created but ID not received. Please check your orders.');
      }
      
      const amountInRupees = amount / 100;

      trackCheckout.paymentSuccess(String(createdOrderId), amountInRupees);
      trackCheckout.orderPlaced(String(createdOrderId), 1);
      
      console.log('[RazorpayPayment] Order created successfully with ID:', createdOrderId);
      // Navigate first, then clear cart (prevents totals/UI flipping to 0 before transition)
      navigation.reset({
        index: 1,
        routes: [{ name: 'Main' }, { name: 'ThankYou', params: { orderId: String(createdOrderId) } }],
      });

      setTimeout(() => {
        dispatch(clearCart());
      }, 800);
    } catch (err) {
      trackCheckout.checkoutError('razorpayOrderCreation', err);
      Alert.alert('Order failed', err instanceof Error ? err.message : 'Something went wrong');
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
