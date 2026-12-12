import React, { useState, useCallback } from 'react';
import { Alert, Pressable, Text, TextInput, View, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { ScrollView } from '../components/UniversalScrollView';
import MobileHeader from '../components/MobileHeader';
import { apiRequest } from '../lib/api';
import SlideOver from '../components/SlideOver';

interface Career {
  id: string;
  _id: string;
  position: string;
  department: string;
  location: string;
  jobType: string;
  experience: string;
  salaryRange: string;
  description: string;
  requirements: string[];
  responsibilities: string[];
  benefits: string[];
  postedAt: string;
}

interface ApplicationForm {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  resumeUrl: string;
  portfolioUrl: string;
  linkedInUrl: string;
  currentCompany: string;
  experience: string;
  coverLetter: string;
}

export default function CareersScreen() {
  const queryClient = useQueryClient();
  const [selectedCareer, setSelectedCareer] = useState<Career | null>(null);
  const [isApplyOpen, setIsApplyOpen] = useState(false);
  const [expandedJob, setExpandedJob] = useState<string | null>(null);

  const [formData, setFormData] = useState<ApplicationForm>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    resumeUrl: '',
    portfolioUrl: '',
    linkedInUrl: '',
    currentCompany: '',
    experience: '',
    coverLetter: '',
  });

  // Fetch active career positions
  const { data: careers = [], isLoading } = useQuery<Career[]>({
    queryKey: ['careers'],
    queryFn: async () => {
      const res = await apiRequest<Career[]>('GET', '/api/careers/active', undefined, { auth: false });
      return res;
    },
  });

  // Submit application mutation
  const submitMutation = useMutation({
    mutationFn: async (data: { careerId: string } & ApplicationForm) => {
      return apiRequest('POST', '/api/careers/apply', data, { auth: false });
    },
    onSuccess: () => {
      Toast.show({
        type: 'success',
        text1: 'Application Submitted!',
        text2: 'We will review your application and get back to you soon.',
        position: 'bottom',
        bottomOffset: 100,
        visibilityTime: 3500,
      });
      setIsApplyOpen(false);
      setFormData({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        resumeUrl: '',
        portfolioUrl: '',
        linkedInUrl: '',
        currentCompany: '',
        experience: '',
        coverLetter: '',
      });
    },
    onError: (error: any) => {
      Toast.show({
        type: 'error',
        text1: 'Submission Failed',
        text2: error?.message || 'Please try again later.',
        position: 'bottom',
        bottomOffset: 100,
      });
    },
  });

  const toggleJobExpansion = (jobId: string) => {
    setExpandedJob(expandedJob === jobId ? null : jobId);
  };

  const handleApplyClick = (career: Career) => {
    setSelectedCareer(career);
    setIsApplyOpen(true);
  };

  const handleInputChange = (field: keyof ApplicationForm, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const validateForm = () => {
    const required: (keyof ApplicationForm)[] = ['firstName', 'lastName', 'email', 'phone'];
    for (const field of required) {
      if (!formData[field]?.trim()) {
        Toast.show({
          type: 'error',
          text1: 'Missing required field',
          text2: `Please fill in your ${field.replace(/([A-Z])/g, ' $1').toLowerCase()}.`,
          position: 'bottom',
          bottomOffset: 100,
        });
        return false;
      }
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      Toast.show({
        type: 'error',
        text1: 'Invalid email',
        text2: 'Please enter a valid email address.',
        position: 'bottom',
        bottomOffset: 100,
      });
      return false;
    }

    return true;
  };

  const handleSubmit = () => {
    if (!validateForm() || !selectedCareer) return;
    submitMutation.mutate({
      careerId: selectedCareer.id,
      ...formData,
    });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const openEmail = useCallback(async () => {
    try {
      await Linking.openURL('mailto:careers@shivayurveda.com');
    } catch {
      Alert.alert('Error', 'Unable to open email client');
    }
  }, []);

  const StatCard = ({ icon, value, label }: { icon: string; value: string; label: string }) => (
    <View className="bg-white rounded-xl p-4 border border-zinc-200 flex-1 items-center mx-1">
      <Ionicons name={icon as any} size={24} color="#ad3132" />
      <Text className="text-xl font-bold text-zinc-900 mt-2">{value}</Text>
      <Text className="text-xs text-zinc-600 text-center mt-1">{label}</Text>
    </View>
  );

  const JobCard = ({ career }: { career: Career }) => {
    const isExpanded = expandedJob === career.id;

    return (
      <View className="bg-white rounded-xl border border-zinc-200 mb-4 overflow-hidden">
        {/* Job Header */}
        <Pressable
          onPress={() => toggleJobExpansion(career.id)}
          className="p-4"
        >
          <View className="flex-row items-start justify-between">
            <View className="flex-1 pr-2">
              <View className="flex-row items-center mb-2">
                <Text className="text-lg font-bold text-zinc-900 mr-2">{career.position}</Text>
                <View className="bg-zinc-100 px-2 py-1 rounded">
                  <Text className="text-xs text-zinc-700">{career.department}</Text>
                </View>
              </View>
              <View className="flex-row flex-wrap">
                <View className="flex-row items-center mr-3 mb-1">
                  <Ionicons name="location-outline" size={14} color="#666" />
                  <Text className="text-sm text-zinc-600 ml-1">{career.location || 'Remote'}</Text>
                </View>
                <View className="flex-row items-center">
                  <Ionicons name="time-outline" size={14} color="#666" />
                  <Text className="text-sm text-zinc-600 ml-1">{career.jobType || 'Full-time'}</Text>
                </View>
                <View className="flex-row items-center">
                  <Ionicons name="briefcase-outline" size={14} color="#666" />
                  <Text className="text-sm text-zinc-600 ml-1">{career.experience || 'Experience required'}</Text>
                </View>
              </View>
            </View>
            <Ionicons
              name={isExpanded ? 'chevron-up' : 'chevron-down'}
              size={24}
              color="#666"
            />
          </View>
        </Pressable>

        {/* Expanded Job Details */}
        {isExpanded && (
          <View className="px-4 pb-4 border-t border-zinc-100">
            <Text className="text-zinc-700 mt-4 mb-4">{career.description}</Text>

            {career.responsibilities?.length > 0 && (
              <View className="mb-4">
                <Text className="font-bold text-zinc-900 mb-2">Key Responsibilities:</Text>
                {career.responsibilities.map((resp, idx) => (
                  <View key={idx} className="flex-row items-start mb-1">
                    <Text className="text-zinc-700 mr-2">•</Text>
                    <Text className="text-zinc-700 flex-1">{resp}</Text>
                  </View>
                ))}
              </View>
            )}

            {career.requirements?.length > 0 && (
              <View className="mb-4">
                <Text className="font-bold text-zinc-900 mb-2">Requirements:</Text>
                {career.requirements.map((req, idx) => (
                  <View key={idx} className="flex-row items-start mb-1">
                    <Text className="text-zinc-700 mr-2">•</Text>
                    <Text className="text-zinc-700 flex-1">{req}</Text>
                  </View>
                ))}
              </View>
            )}

            {career.benefits?.length > 0 && (
              <View className="mb-4">
                <Text className="font-bold text-zinc-900 mb-2">Benefits:</Text>
                <View className="flex-row flex-wrap">
                  {career.benefits.map((benefit, idx) => (
                    <View key={idx} className="bg-green-50 px-3 py-1 rounded-full border border-green-200 mr-2 mb-2">
                      <Text className="text-green-700 text-xs">{benefit}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            <Text className="text-xs text-zinc-500 mb-3">Posted {formatDate(career.postedAt)}</Text>

            <Pressable
              onPress={() => handleApplyClick(career)}
              className="bg-[#ad3132] rounded-xl py-3 items-center"
            >
              <Text className="text-white font-bold">Apply Now</Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView edges={['bottom']} className="flex-1 bg-zinc-50">
      <MobileHeader title="Careers" showBack />

      <ScrollView className="flex-1" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {/* Hero Section */}
        <View className="bg-zinc-900 rounded-2xl p-6 mb-6">
          <View className="bg-[#ad3132] px-3 py-1 rounded-full self-start mb-3">
            <Text className="text-white text-xs font-bold">We're Hiring</Text>
          </View>
          <Text className="text-2xl font-bold text-white mb-2">Join Our Team</Text>
          <Text className="text-zinc-300 text-sm">
            Be part of a growing Ayurvedic wellness brand. We're looking for passionate individuals
            who share our commitment to natural beauty and holistic wellness.
          </Text>
        </View>

        {/* Stats Section */}
        <View className="flex-row mb-6">
          <StatCard icon="business" value="20+" label="Years of Excellence" />
          <StatCard icon="people" value="500+" label="Team Members" />
          <StatCard icon="trophy" value="50+" label="Industry Awards" />
        </View>

        {/* Why Join Us */}
        <Text className="text-xl font-bold text-zinc-900 mb-4">Why Join Shiv Ayurveda?</Text>
        <View className="flex-row flex-wrap mb-6">
          <View className="bg-white rounded-xl p-4 border border-zinc-200 flex-1 min-w-[140px] mr-3 mb-3">
            <View className="w-10 h-10 bg-[#ad3132]/10 rounded-full items-center justify-center mb-3">
              <Ionicons name="school" size={20} color="#ad3132" />
            </View>
            <Text className="font-bold text-zinc-900 mb-1">Growth & Learning</Text>
            <Text className="text-xs text-zinc-600">Continuous learning opportunities</Text>
          </View>
          <View className="bg-white rounded-xl p-4 border border-zinc-200 flex-1 min-w-[140px]">
            <View className="w-10 h-10 bg-[#ad3132]/10 rounded-full items-center justify-center mb-3">
              <Ionicons name="heart" size={20} color="#ad3132" />
            </View>
            <Text className="font-bold text-zinc-900 mb-1">Wellness Focus</Text>
            <Text className="text-xs text-zinc-600">Employee wellness programs</Text>
          </View>
        </View>

        {/* Job Listings */}
        <View className="flex-row items-center justify-between mb-4">
          <Text className="text-xl font-bold text-zinc-900">Open Positions</Text>
          <Text className="text-sm text-zinc-600">
            {careers.length} {careers.length === 1 ? 'position' : 'positions'}
          </Text>
        </View>

        {isLoading ? (
          <View className="items-center py-12">
            <View className="w-8 h-8 border-2 border-[#ad3132] border-t-transparent rounded-full animate-spin" />
            <Text className="text-zinc-600 mt-4">Loading positions...</Text>
          </View>
        ) : careers.length === 0 ? (
          <View className="bg-white rounded-xl border border-zinc-200 p-6 items-center">
            <Ionicons name="briefcase-outline" size={48} color="#d4d4d4" />
            <Text className="text-lg font-bold text-zinc-900 mt-4 mb-2">No Open Positions</Text>
            <Text className="text-zinc-600 text-center mb-4">
              We're not hiring at the moment, but check back soon!
            </Text>
            <Text className="text-xs text-zinc-500 text-center">
              Send your resume to careers@shivayurveda.com for future opportunities.
            </Text>
          </View>
        ) : (
          <View>
            {careers.map((career) => (
              <JobCard key={career.id} career={career} />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Application SlideOver */}
      <SlideOver
        open={isApplyOpen}
        onClose={() => setIsApplyOpen(false)}
      >
        <ScrollView className="flex-1" contentContainerStyle={{ padding: 16 }}>
          <Text className="text-zinc-600 mb-4">
            {selectedCareer?.department} • {selectedCareer?.location}
          </Text>

          <View className="mb-4">
            <Text className="text-zinc-800 font-semibold mb-2">First Name *</Text>
            <TextInput
              value={formData.firstName}
              onChangeText={(v) => handleInputChange('firstName', v)}
              placeholder="Enter your first name"
              className="border border-zinc-200 rounded-xl px-4 py-3 bg-white text-zinc-900"
            />
          </View>

          <View className="mb-4">
            <Text className="text-zinc-800 font-semibold mb-2">Last Name *</Text>
            <TextInput
              value={formData.lastName}
              onChangeText={(v) => handleInputChange('lastName', v)}
              placeholder="Enter your last name"
              className="border border-zinc-200 rounded-xl px-4 py-3 bg-white text-zinc-900"
            />
          </View>

          <View className="mb-4">
            <Text className="text-zinc-800 font-semibold mb-2">Email Address *</Text>
            <TextInput
              value={formData.email}
              onChangeText={(v) => handleInputChange('email', v)}
              placeholder="your.email@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              className="border border-zinc-200 rounded-xl px-4 py-3 bg-white text-zinc-900"
            />
          </View>

          <View className="mb-4">
            <Text className="text-zinc-800 font-semibold mb-2">Phone Number *</Text>
            <TextInput
              value={formData.phone}
              onChangeText={(v) => handleInputChange('phone', v)}
              placeholder="+91 98765 43210"
              keyboardType="phone-pad"
              className="border border-zinc-200 rounded-xl px-4 py-3 bg-white text-zinc-900"
            />
          </View>

          <View className="mb-4">
            <Text className="text-zinc-800 font-semibold mb-2">Current Company</Text>
            <TextInput
              value={formData.currentCompany}
              onChangeText={(v) => handleInputChange('currentCompany', v)}
              placeholder="Where do you currently work?"
              className="border border-zinc-200 rounded-xl px-4 py-3 bg-white text-zinc-900"
            />
          </View>

          <View className="mb-4">
            <Text className="text-zinc-800 font-semibold mb-2">Years of Experience</Text>
            <TextInput
              value={formData.experience}
              onChangeText={(v) => handleInputChange('experience', v)}
              placeholder="e.g., 3 years"
              className="border border-zinc-200 rounded-xl px-4 py-3 bg-white text-zinc-900"
            />
          </View>

          <View className="mb-4">
            <Text className="text-zinc-800 font-semibold mb-2">Resume URL</Text>
            <TextInput
              value={formData.resumeUrl}
              onChangeText={(v) => handleInputChange('resumeUrl', v)}
              placeholder="Link to your resume (Google Drive, etc.)"
              keyboardType="url"
              autoCapitalize="none"
              className="border border-zinc-200 rounded-xl px-4 py-3 bg-white text-zinc-900"
            />
          </View>

          <View className="mb-4">
            <Text className="text-zinc-800 font-semibold mb-2">LinkedIn Profile</Text>
            <TextInput
              value={formData.linkedInUrl}
              onChangeText={(v) => handleInputChange('linkedInUrl', v)}
              placeholder="https://linkedin.com/in/yourprofile"
              keyboardType="url"
              autoCapitalize="none"
              className="border border-zinc-200 rounded-xl px-4 py-3 bg-white text-zinc-900"
            />
          </View>

          <View className="mb-4">
            <Text className="text-zinc-800 font-semibold mb-2">Portfolio/Website URL</Text>
            <TextInput
              value={formData.portfolioUrl}
              onChangeText={(v) => handleInputChange('portfolioUrl', v)}
              placeholder="Link to your portfolio or personal website"
              keyboardType="url"
              autoCapitalize="none"
              className="border border-zinc-200 rounded-xl px-4 py-3 bg-white text-zinc-900"
            />
          </View>

          <View className="mb-6">
            <Text className="text-zinc-800 font-semibold mb-2">Cover Letter</Text>
            <TextInput
              value={formData.coverLetter}
              onChangeText={(v) => handleInputChange('coverLetter', v)}
              placeholder="Tell us why you're interested in this position..."
              multiline
              textAlignVertical="top"
              className="border border-zinc-200 rounded-xl px-4 py-3 bg-white text-zinc-900"
              style={{ minHeight: 100 }}
            />
          </View>

          <Pressable
            onPress={handleSubmit}
            disabled={submitMutation.isPending}
            className="bg-[#ad3132] rounded-xl py-4 items-center mb-4"
            style={{ opacity: submitMutation.isPending ? 0.7 : 1 }}
          >
            <Text className="text-white font-bold text-base">
              {submitMutation.isPending ? 'Submitting...' : 'Submit Application'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setIsApplyOpen(false)}
            className="bg-zinc-100 rounded-xl py-4 items-center"
          >
            <Text className="text-zinc-800 font-bold">Cancel</Text>
          </Pressable>
        </ScrollView>
      </SlideOver>
    </SafeAreaView>
  );
}
