import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Platform,
  Linking,
  ActionSheetIOS,
  Modal,
  Pressable,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import theme from '../constants/theme';

const SERVICE_TYPES = [
  { id: 'doctor', label: 'Doctor' },
  { id: 'nurse', label: 'Nurse' },
  { id: 'compounder', label: 'Compounder' },
  { id: 'massage_therapist', label: 'Massager' },
  { id: 'physiotherapist', label: 'Therapist' },
  { id: 'ambulance', label: 'Ambulance' },
];

const DAYS = [
  { id: 0, label: 'Sun' },
  { id: 1, label: 'Mon' },
  { id: 2, label: 'Tue' },
  { id: 3, label: 'Wed' },
  { id: 4, label: 'Thu' },
  { id: 5, label: 'Fri' },
  { id: 6, label: 'Sat' },
];

const SERVICE_TYPE_LABELS = { doctor: 'Doctor', nurse: 'Nurse', compounder: 'Compounder', massage_therapist: 'Massager', physiotherapist: 'Therapist', ambulance: 'Ambulance' };

export default function ProfileScreen({ navigation, route }) {
  const onboarding = route?.params?.onboarding === true;
  const { logout, user, setProfileOnboardingComplete } = useAuth();
  const hasSelectedRole = user?.role && user.role !== 'user' && user.role !== 'provider';
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [profile, setProfile] = useState({
    serviceType: 'doctor',
    qualification: '',
    experience: '',
    clinicAddress: '',
    consultationFee: '',
    introVideoUrl: '',
    languagesSpoken: [],
    workingHoursDisplay: '',
    emergencyAvailability: false,
    coverageAreas: [{ state: '', district: '', tehsil: '', village: '', pincode: '' }],
    availability: { days: [], slots: [{ start: '09:00', end: '17:00' }] },
  });
  const [verified, setVerified] = useState(false);
  const [suspended, setSuspended] = useState(false);
  const [stats, setStats] = useState({ rating: 0, totalBookings: 0, completionRate: null });
  const [docType, setDocType] = useState('license');
  const [docUrl, setDocUrl] = useState('');
  const [documents, setDocuments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadSourceModalVisible, setUploadSourceModalVisible] = useState(false);
  const [showProfileSuccessModal, setShowProfileSuccessModal] = useState(false);
  const [toast, setToast] = useState(null); // { message, type: 'success'|'error' }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  // Security: cannot go to Bookings without filling required details
  const hasDoc = documents.length >= 1;
  const hasQualificationOrExperience = !!(profile.qualification?.trim() || profile.experience?.trim());
  const hasWorkingDay = profile.availability?.days?.length >= 1;
  const hasCoverageArea = profile.coverageAreas?.some((a) => !!(a.state?.trim() && a.district?.trim()));
  const canCompleteSetup = hasDoc && hasQualificationOrExperience && hasWorkingDay && hasCoverageArea;
  const completionChecks = [
    { done: hasDoc, label: 'At least one document (License or Certificate)' },
    { done: hasQualificationOrExperience, label: 'Qualification or Experience' },
    { done: hasWorkingDay, label: 'At least one working day selected' },
    { done: hasCoverageArea, label: 'At least one coverage area (State + District)' },
  ];

  const loadProfile = async () => {
    try {
      const { data } = await api.get('/providers/profile');
      if (data) {
        setVerified(!!data.verified);
        setSuspended(!!data.suspended);
        setStats({
          rating: data.rating ?? 0,
          totalBookings: data.totalBookings ?? 0,
          completionRate: data.completionRate != null ? data.completionRate : null,
        });
        setDocuments(data.documents || []);
        setProfile({
          serviceType: data.serviceType || 'doctor',
          qualification: data.qualification || '',
          experience: data.experience || '',
          clinicAddress: data.clinicAddress || '',
          consultationFee: data.consultationFee != null ? String(data.consultationFee) : '',
          introVideoUrl: data.introVideoUrl || '',
          languagesSpoken: Array.isArray(data.languagesSpoken) ? data.languagesSpoken : [],
          workingHoursDisplay: data.workingHoursDisplay || '',
          emergencyAvailability: !!data.emergencyAvailability,
          coverageAreas: data.coverageAreas?.length
            ? data.coverageAreas.map((a) => ({
                state: a.state || '',
                district: a.district || '',
                tehsil: a.tehsil || '',
                village: a.village || '',
                pincode: a.pincode || '',
              }))
            : [{ state: '', district: '', tehsil: '', village: '', pincode: '' }],
          availability: data.availability?.days
            ? { days: data.availability.days, slots: data.availability.slots?.length ? data.availability.slots : [{ start: '09:00', end: '17:00' }] }
            : { days: [], slots: [{ start: '09:00', end: '17:00' }] },
        });
      }
    } catch (e) {
      if (e.response?.status !== 404) setToast({ message: e.response?.data?.message || 'Failed to load profile', type: 'error' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const unsub = navigation.addListener('focus', loadProfile);
    return unsub;
  }, [navigation]);

  const saveProfile = async () => {
    setSaving(true);
    try {
      await api.post('/providers/profile', profile);
      setToast({ message: verified ? 'Profile updated.' : 'Profile saved.', type: 'success' });
      loadProfile();
    } catch (err) {
      setToast({ message: err.response?.data?.message || 'Failed to save', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const addArea = () => {
    setProfile((p) => ({
      ...p,
      coverageAreas: [...p.coverageAreas, { state: '', district: '', tehsil: '', village: '', pincode: '' }],
    }));
  };

  const removeArea = (i) => {
    if (profile.coverageAreas.length <= 1) return;
    setProfile((p) => ({ ...p, coverageAreas: p.coverageAreas.filter((_, idx) => idx !== i) }));
  };

  const pickAndUpload = async (source) => {
    if (suspended) return;
    setUploadSourceModalVisible(false);
    setUploading(true);
    try {
      let result;
      if (source === 'camera') {
        const perms = await ImagePicker.requestCameraPermissionsAsync();
        if (!perms.granted) {
          Alert.alert('Permission needed', 'Camera access is required to take a photo.');
          return;
        }
        result = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.8 });
      } else if (source === 'gallery') {
        const perms = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perms.granted) {
          Alert.alert('Permission needed', 'Gallery access is required to select a photo.');
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.8 });
      } else {
        result = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true });
      }
      if (result.canceled) return;
      const asset = result.assets?.[0] || result;
      const uri = asset.uri || asset.fileUri;
      const name = asset.fileName || asset.name || `doc-${Date.now()}.jpg`;
      if (!uri) return;
      const formData = new FormData();
      if (Platform.OS === 'web' && (asset.file || (uri && (uri.startsWith('blob:') || uri.startsWith('data:'))))) {
        if (asset.file && typeof asset.file === 'object' && (asset.file instanceof File || asset.file instanceof Blob)) {
          formData.append('file', asset.file, name);
        } else if (uri.startsWith('blob:') || uri.startsWith('data:')) {
          const resp = await fetch(uri);
          const blob = await resp.blob();
          const mime = asset.mimeType || blob.type || 'image/jpeg';
          formData.append('file', new File([blob], name, { type: mime }));
        } else {
          formData.append('file', { uri, name, type: asset.mimeType || 'image/jpeg' });
        }
      } else {
        formData.append('file', { uri, name, type: asset.mimeType || 'image/jpeg' });
      }
      formData.append('type', docType);
      const authStr = await AsyncStorage.getItem('auth');
      const t = authStr ? JSON.parse(authStr).token : null;
      const baseUrl = api.defaults.baseURL?.replace('/api', '') || 'http://localhost:5001';
      const res = await fetch(`${baseUrl}/api/providers/documents/upload`, {
        method: 'POST',
        headers: {
          ...(t && { Authorization: `Bearer ${t}` }),
        },
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || res.statusText || 'Upload failed');
      loadProfile();
      setToast({ message: 'Document uploaded.', type: 'success' });
    } catch (e) {
      setToast({ message: e.message || 'Upload failed', type: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const showUploadOptions = () => {
    setUploadSourceModalVisible(true);
  };

  const toggleDay = (dayId) => {
    setProfile((p) => {
      const days = p.availability.days.includes(dayId)
        ? p.availability.days.filter((d) => d !== dayId)
        : [...p.availability.days, dayId].sort((a, b) => a - b);
      return { ...p, availability: { ...p.availability, days } };
    });
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#059669" />
      </View>
    );
  }

  return (
    <>
      {/* Success popup: show after profile complete, then go to Bookings */}
      <Modal
        visible={showProfileSuccessModal}
        transparent
        animationType="fade"
        onRequestClose={() => {}}
        statusBarTranslucent
        supportedOrientations={['portrait', 'landscape']}
      >
        <Pressable style={styles.successModalOverlay} onPress={() => {}}>
          <Pressable style={styles.successModalContent} onPress={(e) => e.stopPropagation()}>
            <View style={styles.successModalIconWrap}>
              <Text style={styles.successModalIcon}>✓</Text>
            </View>
            <Text style={styles.successModalTitle}>Profile made successfully</Text>
            <Text style={styles.successModalSub}>Going to Bookings. You can edit profile anytime from the Profile tab.</Text>
            <TouchableOpacity
              activeOpacity={theme.activeOpacity}
              style={styles.successModalBtn}
              onPress={async () => {
                setShowProfileSuccessModal(false);
                await setProfileOnboardingComplete();
              }}
            >
              <Text style={styles.successModalBtnText}>Go to Bookings</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {toast && (
        <View style={[styles.toast, toast.type === 'error' ? styles.toastError : styles.toastSuccess]} pointerEvents="none">
          <Text style={styles.toastText}>{toast.message}</Text>
        </View>
      )}

      <Modal
        visible={uploadSourceModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setUploadSourceModalVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setUploadSourceModalVisible(false)}>
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Choose source</Text>
            <TouchableOpacity
              activeOpacity={theme.activeOpacity}
              style={styles.modalOption}
              onPress={() => pickAndUpload('camera')}
              disabled={Platform.OS === 'web'}
            >
              <Text style={styles.modalOptionText}>Take photo</Text>
              {Platform.OS === 'web' && <Text style={styles.modalOptionHint}>(not on web)</Text>}
            </TouchableOpacity>
            <TouchableOpacity activeOpacity={theme.activeOpacity} style={styles.modalOption} onPress={() => pickAndUpload('gallery')}>
              <Text style={styles.modalOptionText}>Gallery</Text>
            </TouchableOpacity>
            <TouchableOpacity activeOpacity={theme.activeOpacity} style={styles.modalOption} onPress={() => pickAndUpload('file')}>
              <Text style={styles.modalOptionText}>File (PDF / Image)</Text>
            </TouchableOpacity>
            <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.modalOption, styles.modalCancel]} onPress={() => setUploadSourceModalVisible(false)}>
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadProfile(); }} colors={['#059669']} />}
      >
      <Text style={styles.title}>Provider Profile</Text>

      {(verified || suspended) && (
        <View style={[styles.badge, suspended ? styles.badgeSuspended : styles.badgeVerified]}>
          <Text style={styles.badgeText}>{suspended ? 'Suspended' : 'Verified'}</Text>
        </View>
      )}

      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{Number(stats.rating).toFixed(1)}</Text>
          <Text style={styles.statLabel}>Rating</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{stats.totalBookings}</Text>
          <Text style={styles.statLabel}>Bookings</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{stats.completionRate != null ? `${Math.round(stats.completionRate)}%` : '—'}</Text>
          <Text style={styles.statLabel}>Completion</Text>
        </View>
      </View>

      <Text style={styles.label}>Documents</Text>
      <View style={styles.docSection}>
        <View style={styles.docRow}>
          <TouchableOpacity
            style={[styles.chip, docType === 'license' && styles.chipActive]}
            onPress={() => setDocType('license')}
          >
            <Text style={[styles.chipText, docType === 'license' && styles.chipTextActive]}>License</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chip, docType === 'certificate' && styles.chipActive]}
            onPress={() => setDocType('certificate')}
          >
            <Text style={[styles.chipText, docType === 'certificate' && styles.chipTextActive]}>Certificate</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          activeOpacity={theme.activeOpacity}
          style={[styles.uploadBtn, suspended && styles.buttonDisabled]}
          onPress={showUploadOptions}
          disabled={suspended || uploading}
        >
          {uploading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.uploadBtnText}>📤 Upload document (Photo / PDF)</Text>}
        </TouchableOpacity>
        <Text style={styles.docOr}>— or paste URL —</Text>
        <TextInput
          style={styles.input}
          placeholder="Paste document URL (optional)"
          value={docUrl}
          onChangeText={setDocUrl}
          placeholderTextColor="#94a3b8"
        />
        <TouchableOpacity
          style={[styles.addDocBtn, suspended && styles.buttonDisabled]}
          onPress={async () => {
            if (!docUrl.trim()) return;
            try {
              await api.post('/providers/documents', { type: docType, url: docUrl.trim() });
              setDocUrl('');
              loadProfile();
              setToast({ message: 'Document added.', type: 'success' });
            } catch (e) {
              setToast({ message: e.response?.data?.message || 'Failed to add', type: 'error' });
            }
          }}
          disabled={suspended}
        >
          <Text style={styles.addDocBtnText}>Add URL</Text>
        </TouchableOpacity>
        {documents.map((d, i) => (
          <View key={i} style={[styles.docItem, d.status === 'rejected' && styles.docItemRejected]}>
            <Text style={styles.docItemType}>
              {d.type} • {(d.status === 'verified' || (d.verified && !d.status)) ? '✓ Verified' : d.status === 'rejected' ? '✗ Rejected' : '⏳ Pending'}
            </Text>
            {d.rejectedReason && <Text style={styles.docRejected}>{d.rejectedReason}</Text>}
            <TouchableOpacity onPress={() => d.url && Linking.openURL(d.url)}>
              <Text style={styles.docItemUrl} numberOfLines={1}>{d.originalName || d.url}</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      <Text style={styles.label}>Service Type</Text>
      {hasSelectedRole ? (
        <View style={styles.serviceTypeLocked}>
          <Text style={styles.serviceTypeLockedText}>{SERVICE_TYPE_LABELS[profile.serviceType] || profile.serviceType}</Text>
        </View>
      ) : (
        <View style={styles.chips}>
          {SERVICE_TYPES.map((s) => (
            <TouchableOpacity
              key={s.id}
              style={[styles.chip, profile.serviceType === s.id && styles.chipActive]}
              onPress={() => setProfile((p) => ({ ...p, serviceType: s.id }))}
            >
              <Text style={[styles.chipText, profile.serviceType === s.id && styles.chipTextActive]}>{s.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <Text style={styles.label}>Qualification</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. MBBS, BSc Nursing"
        value={profile.qualification}
        onChangeText={(v) => setProfile((p) => ({ ...p, qualification: v }))}
      />

      <Text style={styles.label}>Experience</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. 5 years"
        value={profile.experience}
        onChangeText={(v) => setProfile((p) => ({ ...p, experience: v }))}
      />

      <Text style={styles.label}>Intro video URL (optional)</Text>
      <TextInput
        style={styles.input}
        placeholder="https://..."
        value={profile.introVideoUrl}
        onChangeText={(v) => setProfile((p) => ({ ...p, introVideoUrl: v }))}
        autoCapitalize="none"
        keyboardType="url"
      />

      <Text style={styles.label}>Languages spoken (comma-separated)</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. Hindi, English"
        value={Array.isArray(profile.languagesSpoken) ? profile.languagesSpoken.join(', ') : ''}
        onChangeText={(v) => setProfile((p) => ({ ...p, languagesSpoken: v.split(',').map((s) => s.trim()).filter(Boolean) }))}
      />

      <Text style={styles.label}>Working hours display (e.g. 24/7 or Mon–Fri 9–6)</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. 24/7"
        value={profile.workingHoursDisplay}
        onChangeText={(v) => setProfile((p) => ({ ...p, workingHoursDisplay: v }))}
      />

      <TouchableOpacity
        style={[styles.chip, profile.emergencyAvailability && styles.chipActive]}
        onPress={() => setProfile((p) => ({ ...p, emergencyAvailability: !p.emergencyAvailability }))}
      >
        <Text style={[styles.chipText, profile.emergencyAvailability && styles.chipTextActive]}>24/7 availability</Text>
      </TouchableOpacity>

      {(profile.serviceType === 'doctor' || profile.serviceType === 'nurse') && (
        <>
          <Text style={styles.label}>Clinic / Facility address</Text>
          <TextInput
            style={styles.input}
            placeholder="Full address for visits"
            value={profile.clinicAddress}
            onChangeText={(v) => setProfile((p) => ({ ...p, clinicAddress: v }))}
            multiline
          />
          <Text style={styles.label}>Consultation fee (₹)</Text>
          <View style={styles.feeRow}>
            <TextInput
              style={[styles.input, styles.feeInput]}
              placeholder="e.g. 500"
              value={profile.consultationFee}
              onChangeText={(v) => setProfile((p) => ({ ...p, consultationFee: v.replace(/\D/g, '').slice(0, 8) }))}
              keyboardType="numeric"
            />
            <TouchableOpacity
              style={styles.aiSuggestBtn}
              onPress={async () => {
                try {
                  const { data } = await api.post('/ai/suggest-pricing', { district: profile.coverageAreas?.[0]?.district || '' });
                  const amount = data.suggestedAmount ?? 300;
                  const reason = data.reason || 'Suggested for your area and service.';
                  Alert.alert('Suggested fee', `₹${amount}\n\n${reason}`, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Apply', onPress: () => setProfile((p) => ({ ...p, consultationFee: String(amount) })) },
                  ]);
                } catch (e) {
                  const msg = e.response?.data?.message || e.message || 'Could not get suggestion';
                  setToast({ message: msg, type: 'error' });
                }
              }}
            >
              <Text style={styles.aiSuggestBtnText}>AI suggest</Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      <Text style={styles.label}>Working days</Text>
      <View style={styles.chips}>
        {DAYS.map((d) => (
          <TouchableOpacity
            key={d.id}
            style={[styles.chip, profile.availability.days.includes(d.id) && styles.chipActive]}
            onPress={() => toggleDay(d.id)}
          >
            <Text style={[styles.chipText, profile.availability.days.includes(d.id) && styles.chipTextActive]}>{d.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Coverage Areas</Text>
      {profile.coverageAreas.map((area, i) => (
        <View key={i} style={styles.areaCard}>
          <View style={styles.areaRow}>
            <TextInput
              style={[styles.input, styles.small, styles.areaInput]}
              placeholder="State"
              value={area.state}
              onChangeText={(v) => {
                const arr = [...profile.coverageAreas];
                arr[i] = { ...arr[i], state: v };
                setProfile((p) => ({ ...p, coverageAreas: arr }));
              }}
            />
            <TextInput
              style={[styles.input, styles.small, styles.areaInput]}
              placeholder="District"
              value={area.district}
              onChangeText={(v) => {
                const arr = [...profile.coverageAreas];
                arr[i] = { ...arr[i], district: v };
                setProfile((p) => ({ ...p, coverageAreas: arr }));
              }}
            />
          </View>
          <View style={styles.areaRow}>
            <TextInput
              style={[styles.input, styles.small, styles.areaInput]}
              placeholder="Tehsil"
              value={area.tehsil}
              onChangeText={(v) => {
                const arr = [...profile.coverageAreas];
                arr[i] = { ...arr[i], tehsil: v };
                setProfile((p) => ({ ...p, coverageAreas: arr }));
              }}
            />
            <TextInput
              style={[styles.input, styles.small, styles.areaInput]}
              placeholder="Village"
              value={area.village}
              onChangeText={(v) => {
                const arr = [...profile.coverageAreas];
                arr[i] = { ...arr[i], village: v };
                setProfile((p) => ({ ...p, coverageAreas: arr }));
              }}
            />
          </View>
          <TextInput
            style={[styles.input, styles.small]}
            placeholder="Pincode"
            value={area.pincode}
            onChangeText={(v) => {
              const arr = [...profile.coverageAreas];
              arr[i] = { ...arr[i], pincode: v };
              setProfile((p) => ({ ...p, coverageAreas: arr }));
            }}
            keyboardType="number-pad"
          />
          {profile.coverageAreas.length > 1 && (
            <TouchableOpacity onPress={() => removeArea(i)}>
              <Text style={styles.removeArea}>Remove area</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
      <TouchableOpacity onPress={addArea}>
        <Text style={styles.addArea}>+ Add another area</Text>
      </TouchableOpacity>

      <TouchableOpacity activeOpacity={theme.activeOpacity} style={[styles.button, suspended && styles.buttonDisabled]} onPress={saveProfile} disabled={saving || suspended}>
        {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Save Profile</Text>}
      </TouchableOpacity>

      {onboarding && setProfileOnboardingComplete && (
        <TouchableOpacity
          activeOpacity={theme.activeOpacity}
          style={[styles.completeSetupBtn, !canCompleteSetup && styles.completeSetupBtnDisabled]}
          onPress={async () => {
            if (!canCompleteSetup) {
              const missing = completionChecks.filter((c) => !c.done).map((c) => c.label);
              setToast({ message: `Complete: ${missing.join(', ')}`, type: 'error' });
              return;
            }
            try {
              await api.post('/providers/profile', profile);
              setShowProfileSuccessModal(true);
            } catch (err) {
              setToast({ message: err.response?.data?.message || 'Could not save. Try again.', type: 'error' });
            }
          }}
          disabled={!canCompleteSetup}
        >
          <Text style={styles.completeSetupBtnText}>Complete setup & go to Bookings</Text>
          {!canCompleteSetup && (
            <Text style={styles.completeSetupBtnHint}>{completionChecks.filter((c) => !c.done).length} required</Text>
          )}
        </TouchableOpacity>
      )}

      <TouchableOpacity activeOpacity={theme.activeOpacity} style={styles.logoutBtn} onPress={logout}>
        <Text style={styles.logoutBtnText}>Log out</Text>
      </TouchableOpacity>
    </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  content: { padding: 20, paddingBottom: 44, maxWidth: 560, width: '100%', alignSelf: 'center' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: theme.fontTitleSm, fontWeight: theme.fontWeightBold, color: theme.text, marginBottom: 8 },
  badge: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: theme.radiusSm, alignSelf: 'flex-start', marginBottom: 16 },
  badgeVerified: { backgroundColor: '#d1fae5' },
  badgeSuspended: { backgroundColor: '#fee2e2' },
  badgeText: { fontSize: theme.fontCaption, fontWeight: theme.fontWeightSemi, color: theme.text },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16, gap: 10 },
  statBox: { flex: 1, backgroundColor: theme.borderLight, borderRadius: theme.radiusSm, padding: 16, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: theme.fontWeightBold, color: theme.primary },
  statLabel: { fontSize: theme.fontCaption, color: theme.textSecondary, marginTop: 4 },
  feeRow: { flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: 'wrap' },
  feeInput: { flex: 1, minWidth: 120, marginBottom: 0 },
  aiSuggestBtn: { backgroundColor: theme.primaryFaded, paddingVertical: 14, paddingHorizontal: 16, borderRadius: theme.radiusSm },
  aiSuggestBtnText: { fontSize: theme.fontSub, fontWeight: theme.fontWeightSemi, color: theme.primary },
  label: { fontSize: theme.fontSub, fontWeight: theme.fontWeightSemi, color: theme.text, marginBottom: 8, marginTop: 12 },
  input: { borderWidth: 1, borderColor: theme.border, borderRadius: theme.radiusSm, padding: 16, marginBottom: 12, fontSize: theme.fontBody },
  small: { marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  chip: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#e2e8f0' },
  chipActive: { backgroundColor: '#059669' },
  chipText: { fontSize: 14, color: '#475569' },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  areaCard: { backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0', width: '100%' },
  areaRow: { flexDirection: 'row', gap: 8, width: '100%' },
  areaInput: { flex: 1, minWidth: 0 },
  addArea: { color: '#059669', fontSize: 14, marginBottom: 8 },
  docSection: { backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  docLabel: { fontSize: 13, fontWeight: '600', marginBottom: 8, color: '#334155' },
  docRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  docItem: { padding: 10, backgroundColor: '#f8fafc', borderRadius: 8, marginTop: 8 },
  docItemType: { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  docItemUrl: { fontSize: 11, color: '#64748b', marginTop: 2 },
  uploadBtn: { marginTop: 8, padding: 14, backgroundColor: '#059669', borderRadius: 10, alignItems: 'center' },
  uploadBtnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  docOr: { fontSize: 12, color: '#94a3b8', marginTop: 12, textAlign: 'center' },
  addDocBtn: { marginTop: 8, padding: 12, backgroundColor: '#e2e8f0', borderRadius: 10, alignItems: 'center' },
  addDocBtnText: { color: '#475569', fontWeight: '600', fontSize: 14 },
  docItemRejected: { borderLeftWidth: 3, borderLeftColor: '#dc2626' },
  docRejected: { fontSize: 11, color: '#dc2626', marginTop: 2 },
  removeArea: { color: '#dc2626', fontSize: 13, marginTop: 4 },
  serviceTypeLocked: { padding: 14, backgroundColor: '#f1f5f9', borderRadius: 12, marginBottom: 16 },
  serviceTypeLockedText: { fontSize: 17, fontWeight: '700', color: '#0f172a' },
  button: { backgroundColor: theme.primary, padding: 16, borderRadius: theme.radiusSm, alignItems: 'center', marginTop: 20, minHeight: theme.touchTargetMinHeight, justifyContent: 'center' },
  buttonDisabled: { backgroundColor: theme.textMuted, opacity: 0.8 },
  buttonText: { color: '#fff', fontWeight: theme.fontWeightSemi, fontSize: theme.fontBody },
  completeSetupBtn: { backgroundColor: theme.primary, padding: 18, borderRadius: 12, alignItems: 'center', marginTop: 24, borderWidth: 2, borderColor: theme.primary },
  completeSetupBtnDisabled: { opacity: 0.7 },
  completeSetupBtnText: { color: '#fff', fontWeight: '700', fontSize: 17 },
  completeSetupBtnHint: { color: 'rgba(255,255,255,0.9)', fontSize: 13, marginTop: 6 },
  logoutBtn: { marginTop: 24, padding: 16, alignItems: 'center', minHeight: 48, justifyContent: 'center' },
  logoutBtnText: { color: theme.error, fontSize: theme.fontBody, fontWeight: theme.fontWeightMed },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 320,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0f172a', marginBottom: 16, textAlign: 'center' },
  modalOption: { padding: 16, borderRadius: 12, backgroundColor: '#f1f5f9', marginBottom: 10 },
  modalOptionText: { fontSize: 16, fontWeight: '600', color: '#0f172a' },
  modalOptionHint: { fontSize: 12, color: '#64748b', marginTop: 2 },
  modalCancel: { backgroundColor: 'transparent', marginTop: 8 },
  modalCancelText: { fontSize: 16, color: '#64748b', fontWeight: '500' },
  successModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  successModalContent: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 28,
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
  },
  successModalIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: theme.primary || '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  successModalIcon: { fontSize: 32, color: '#fff', fontWeight: '700' },
  successModalTitle: { fontSize: 20, fontWeight: '700', color: theme.text, marginBottom: 10, textAlign: 'center' },
  successModalSub: { fontSize: 14, color: theme.textSecondary, textAlign: 'center', marginBottom: 24, lineHeight: 22 },
  successModalBtn: { backgroundColor: theme.primary, paddingVertical: 16, paddingHorizontal: 32, borderRadius: 12, width: '100%', alignItems: 'center' },
  successModalBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  toast: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 56 : 44,
    left: 20,
    right: 20,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    zIndex: 1000,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  toastError: { backgroundColor: '#dc2626' },
  toastSuccess: { backgroundColor: theme.primary || '#059669' },
  toastText: { color: '#fff', fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
