// Pincode validation utilities for React Native
// Shared logic with web client

// Valid pincodes for delivery (Indian pincodes)
export const VALID_PINCODES = [
  '110030', '400002', '400003', '400004', '400005', '400006', '400007', '400008', '400009', '400010',
  '500001', '500002', '500003', '500004', '500005', '500006', '500007', '500008', '500009', '500010',
  '600001', '600002', '600003', '600004', '600005', '600006', '600007', '600008', '600009', '600010',
  '700001', '700002', '700003', '700004', '700005', '700006', '700007', '700008', '700009', '700010'
];

// Serviceable pincodes by prefix (first 2 digits)
export const SERVICEABLE_PINCODE_PREFIXES = [
  '11', // Delhi
  '12', // Gurgaon, Faridabad
  '13', // Panipat, Karnal
  '14', // Amritsar, Jalandhar
  '16', // Chandigarh
  '20', // Kanpur, Lucknow
  '22', // Varanasi, Allahabad
  '30', // Jaipur
  '32', // Jodhpur, Udaipur
  '36', // Ahmedabad, Surat
  '38', // Rajkot
  '39', // Vadodara
  '40', // Mumbai
  '41', // Thane, Kalyan
  '42', // Navi Mumbai, Panvel
  '43', // Nashik
  '44', // Aurangabad, Nagpur
  '45', // Indore
  '46', // Bhopal
  '47', // Gwalior
  '48', // Jabalpur
  '49', // Raipur
  '50', // Hyderabad
  '51', // Warangal
  '52', // Vijayawada
  '53', // Visakhapatnam
  '56', // Bangalore
  '57', // Mysore
  '58', // Hubli
  '59', // Mangalore
  '60', // Chennai
  '61', // Pondicherry
  '62', // Coimbatore
  '63', // Trichy, Madurai
  '64', // Kochi
  '65', // Kozhikode
  '67', // Trivandrum
  '68', // Kottayam
  '69', // Thrissur
  '70', // Kolkata
  '71', // Howrah
  '72', // Asansol, Durgapur
  '73', // Siliguri
  '74', // Malda
  '75', // Bhubaneswar
  '76', // Cuttack
  '78', // Guwahati
  '79', // Shillong
];

// Metro cities with same-day/next-day delivery
export const METRO_PREFIXES = ['40', '56', '60', '70', '11'];

// Fast delivery cities (1-2 days)
export const FAST_DELIVERY_PREFIXES = ['40', '56', '60', '70', '11', '50', '30'];

// Delivery estimation settings
export const DELIVERY_ESTIMATION_DAYS = {
  METRO_DAYS: 1,
  FAST_DAYS: 2,
  STANDARD_DAYS: 3,
  REMOTE_DAYS: 5,
};

/**
 * Validates if a pincode is serviceable
 */
export function isValidPincode(pincode: string): boolean {
  if (!pincode || pincode.length !== 6) return false;
  if (!/^\d{6}$/.test(pincode)) return false;
  
  // Check exact match
  if (VALID_PINCODES.includes(pincode)) return true;
  
  // Check by prefix
  const prefix = pincode.substring(0, 2);
  return SERVICEABLE_PINCODE_PREFIXES.includes(prefix);
}

/**
 * Gets delivery estimation days based on pincode
 */
export function getDeliveryDays(pincode: string): number {
  if (!isValidPincode(pincode)) return 0;
  
  const prefix = pincode.substring(0, 2);
  
  if (METRO_PREFIXES.includes(prefix)) {
    return DELIVERY_ESTIMATION_DAYS.METRO_DAYS;
  }
  if (FAST_DELIVERY_PREFIXES.includes(prefix)) {
    return DELIVERY_ESTIMATION_DAYS.FAST_DAYS;
  }
  
  return DELIVERY_ESTIMATION_DAYS.STANDARD_DAYS;
}

/**
 * Gets delivery type label
 */
export function getDeliveryType(pincode: string): string {
  if (!isValidPincode(pincode)) return 'Not serviceable';
  
  const prefix = pincode.substring(0, 2);
  
  if (METRO_PREFIXES.includes(prefix)) {
    return 'Same-day / Next-day delivery';
  }
  if (FAST_DELIVERY_PREFIXES.includes(prefix)) {
    return 'Express delivery';
  }
  return 'Standard delivery';
}

/**
 * Validates pincode format (6 digits)
 */
export function isValidPincodeFormat(pincode: string): boolean {
  return /^\d{6}$/.test(pincode);
}

/**
 * Check pincode availability with full validation
 */
export function checkPincodeAvailability(pincode: string): {
  available: boolean;
  message: string;
  deliveryDays?: number;
  deliveryType?: string;
} {
  const trimmed = pincode.trim();
  
  if (!trimmed) {
    return {
      available: false,
      message: 'Please enter a pincode'
    };
  }
  
  if (!isValidPincodeFormat(trimmed)) {
    return {
      available: false,
      message: 'Please enter a valid 6-digit pincode'
    };
  }
  
  if (!isValidPincode(trimmed)) {
    return {
      available: false,
      message: 'Sorry, we don\'t deliver to this pincode yet.'
    };
  }
  
  const deliveryDays = getDeliveryDays(trimmed);
  const deliveryType = getDeliveryType(trimmed);
  
  return {
    available: true,
    message: 'Delivery available in your area!',
    deliveryDays,
    deliveryType
  };
}
