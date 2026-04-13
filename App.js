import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {Camera, useCameraDevice} from 'react-native-vision-camera';
import RNFS from 'react-native-fs';

import config from './config';
import {
  createLivenessSession,
  registerEmployee,
  verifyLiveness,
} from './src/services/attendanceApi';
import {startAndroidLiveness} from './src/services/livenessBridge';

function App() {
  const [activeTab, setActiveTab] = useState('register');

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor="#f6f7fb" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.appShell}>
          <View style={styles.content}>
            {activeTab === 'register' ? <RegisterScreen /> : <ClockInScreen />}
          </View>

          <View style={styles.tabBar}>
            <TabButton
              active={activeTab === 'register'}
              label="Register"
              onPress={() => setActiveTab('register')}
            />
            <TabButton
              active={activeTab === 'clock-in'}
              label="Clock In"
              onPress={() => setActiveTab('clock-in')}
            />
          </View>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function RegisterScreen() {
  const [name, setName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [message, setMessage] = useState(null);
  const [messageType, setMessageType] = useState('neutral');

  const handleSubmit = async imageBase64 => {
    if (!name.trim() || !employeeId.trim()) {
      setMessageType('error');
      setMessage('Name and Employee ID are required.');
      return;
    }

    try {
      const response = await registerEmployee({
        name: name.trim(),
        employeeId: employeeId.trim(),
        imageBase64,
      });

      setMessageType('success');
      setMessage(
        response?.name
          ? `Registered ${response.name} successfully.`
          : 'Registration successful.',
      );
      setName('');
      setEmployeeId('');
    } catch (error) {
      setMessageType('error');
      setMessage(error.message);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.screenContent}
      keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Register</Text>
      <Text style={styles.subtitle}>
        Save a face record with a name, employee ID, and one camera capture.
      </Text>

      <View style={styles.formCard}>
        <Text style={styles.label}>Name</Text>
        <TextInput
          autoCapitalize="words"
          onChangeText={setName}
          placeholder="Jane Doe"
          placeholderTextColor="#95a0b8"
          style={styles.input}
          value={name}
        />

        <Text style={styles.label}>Employee ID</Text>
        <TextInput
          autoCapitalize="characters"
          onChangeText={setEmployeeId}
          placeholder="EMP001"
          placeholderTextColor="#95a0b8"
          style={styles.input}
          value={employeeId}
        />
      </View>

      <CameraCaptureCard
        buttonLabel="Capture & Register"
        loadingLabel="Registering..."
        onCapture={handleSubmit}
        onError={errorMessage => {
          setMessageType('error');
          setMessage(errorMessage);
        }}
      />

      <MessageBanner message={message} type={messageType} />
    </ScrollView>
  );
}

function ClockInScreen() {
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState(null);
  const [messageType, setMessageType] = useState('neutral');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    try {
      setIsSubmitting(true);
      setMessage(null);
      setResult(null);

      if (Platform.OS !== 'android') {
        throw new Error('Liveness clock-in is currently implemented for Android only.');
      }

      const permissionStatus = await Camera.getCameraPermissionStatus();
      if (permissionStatus !== 'granted') {
        const nextStatus = await Camera.requestCameraPermission();
        if (nextStatus !== 'granted') {
          throw new Error('Camera permission is required.');
        }
      }

      const sessionResponse = await createLivenessSession();
      const sessionId = sessionResponse?.sessionId;

      if (!sessionId) {
        throw new Error('Backend did not return a liveness session ID.');
      }

      await startAndroidLiveness({
        sessionId,
        region: config.AWS_REGION,
      });

      const response = await verifyLiveness(sessionId);

      setResult({
        employeeName: response?.employeeName || 'Unknown employee',
        timestamp: response?.timestamp || 'No timestamp returned',
      });
      setMessageType('success');
      setMessage('Clock-in successful.');
    } catch (error) {
      setResult(null);
      setMessageType('error');
      setMessage(
        error.message === 'employee not recognized'
          ? 'Face not recognized'
          : error.message,
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.screenContent}>
      <Text style={styles.title}>Clock In</Text>
      <Text style={styles.subtitle}>
        Start the AWS liveness check, then let the backend verify and clock in.
      </Text>

      <View style={styles.cameraCard}>
        <Text style={styles.sectionTitle}>Liveness Check</Text>
        <Text style={styles.helperText}>
          Android will open the native AWS liveness flow and return here after completion.
        </Text>

        <TouchableOpacity
          activeOpacity={0.85}
          disabled={isSubmitting}
          onPress={handleSubmit}
          style={[styles.primaryButton, isSubmitting && styles.buttonDisabled]}>
          {isSubmitting ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.primaryButtonText}>Start Liveness & Clock In</Text>
          )}
        </TouchableOpacity>
      </View>

      <MessageBanner message={message} type={messageType} />

      {result ? (
        <View style={styles.resultCard}>
          <Text style={styles.resultLabel}>Employee Name</Text>
          <Text style={styles.resultValue}>{result.employeeName}</Text>
          <Text style={styles.resultLabel}>Timestamp</Text>
          <Text style={styles.resultValue}>{result.timestamp}</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

function CameraCaptureCard({
  buttonLabel,
  loadingLabel,
  onCapture,
  onError,
}) {
  const cameraRef = useRef(null);
  const onErrorRef = useRef(onError);
  const device = useCameraDevice('front');
  const [hasPermission, setHasPermission] = useState(false);
  const [permissionChecked, setPermissionChecked] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cameraKey, setCameraKey] = useState(0);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    let isMounted = true;

    const requestPermission = async () => {
      try {
        const status = await Camera.getCameraPermissionStatus();

        if (status === 'granted') {
          if (isMounted) {
            setHasPermission(true);
            setPermissionChecked(true);
          }
          return;
        }

        const nextStatus = await Camera.requestCameraPermission();

        if (isMounted) {
          setHasPermission(nextStatus === 'granted');
          setPermissionChecked(true);
        }
      } catch (_error) {
        if (isMounted) {
          setHasPermission(false);
          setPermissionChecked(true);
        }

        onErrorRef.current('Unable to access camera permission.');
      }
    };

    requestPermission();

    return () => {
      isMounted = false;
    };
  }, []);

  const capturePhoto = async () => {
    if (!hasPermission) {
      onError('Camera permission is required.');
      return;
    }

    if (!device || !cameraRef.current) {
      onError('No camera device is available.');
      return;
    }

    try {
      setIsSubmitting(true);
      const photo = await cameraRef.current.takePhoto({
        flash: 'off',
      });
      const imageBase64 = await RNFS.readFile(photo.path, 'base64');

      await onCapture(imageBase64);
      setCameraKey(previousKey => previousKey + 1);
    } catch (error) {
      onError(error?.message || 'Photo capture failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.cameraCard}>
      <Text style={styles.sectionTitle}>Camera</Text>

      <View style={styles.previewWrapper}>
        {!permissionChecked ? (
          <View style={styles.cameraFallback}>
            <ActivityIndicator color="#0f172a" />
            <Text style={styles.helperText}>Checking camera permission...</Text>
          </View>
        ) : null}

        {permissionChecked && hasPermission && device ? (
          <Camera
            key={cameraKey}
            ref={cameraRef}
            device={device}
            isActive={true}
            photo={true}
            style={styles.cameraPreview}
          />
        ) : null}

        {permissionChecked && (!hasPermission || !device) ? (
          <View style={styles.cameraFallback}>
            <Text style={styles.helperText}>
              {!hasPermission
                ? 'Camera permission was not granted.'
                : 'No front camera found on this device.'}
            </Text>
          </View>
        ) : null}
      </View>

      <TouchableOpacity
        activeOpacity={0.85}
        disabled={isSubmitting || !hasPermission || !device}
        onPress={capturePhoto}
        style={[
          styles.primaryButton,
          (isSubmitting || !hasPermission || !device) && styles.buttonDisabled,
        ]}>
        {isSubmitting ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.primaryButtonText}>{buttonLabel}</Text>
        )}
      </TouchableOpacity>

      <Text style={styles.helperText}>
        {isSubmitting ? loadingLabel : 'Front camera preview is used by default.'}
      </Text>
    </View>
  );
}

function MessageBanner({message, type}) {
  if (!message) {
    return null;
  }

  return (
    <View
      style={[
        styles.messageBanner,
        type === 'success' && styles.successBanner,
        type === 'error' && styles.errorBanner,
      ]}>
      <Text
        style={[
          styles.messageText,
          type === 'success' && styles.successText,
          type === 'error' && styles.errorText,
        ]}>
        {message}
      </Text>
    </View>
  );
}

function TabButton({active, label, onPress}) {
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={[styles.tabButton, active && styles.tabButtonActive]}>
      <Text style={[styles.tabButtonText, active && styles.tabButtonTextActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f6f7fb',
  },
  appShell: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  screenContent: {
    padding: 20,
    paddingBottom: 28,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#0f172a',
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 20,
    fontSize: 15,
    lineHeight: 22,
    color: '#475569',
  },
  formCard: {
    padding: 16,
    borderRadius: 18,
    backgroundColor: '#ffffff',
    shadowColor: '#0f172a',
    shadowOpacity: 0.08,
    shadowOffset: {width: 0, height: 8},
    shadowRadius: 18,
    elevation: 3,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  input: {
    height: 48,
    marginTop: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#dbe2f0',
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: '#f8fafc',
    color: '#0f172a',
  },
  cameraCard: {
    marginTop: 20,
    padding: 16,
    borderRadius: 18,
    backgroundColor: '#ffffff',
    shadowColor: '#0f172a',
    shadowOpacity: 0.08,
    shadowOffset: {width: 0, height: 8},
    shadowRadius: 18,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  previewWrapper: {
    height: 320,
    marginTop: 14,
    overflow: 'hidden',
    borderRadius: 18,
    backgroundColor: '#dfe7f3',
  },
  cameraPreview: {
    flex: 1,
  },
  cameraFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primaryButton: {
    marginTop: 16,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: '#2563eb',
  },
  buttonDisabled: {
    backgroundColor: '#94a3b8',
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  helperText: {
    marginTop: 10,
    fontSize: 13,
    lineHeight: 19,
    color: '#64748b',
  },
  messageBanner: {
    marginTop: 20,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#e2e8f0',
  },
  successBanner: {
    backgroundColor: '#dcfce7',
  },
  errorBanner: {
    backgroundColor: '#fee2e2',
  },
  messageText: {
    fontSize: 14,
    color: '#1e293b',
  },
  successText: {
    color: '#166534',
  },
  errorText: {
    color: '#991b1b',
  },
  resultCard: {
    marginTop: 20,
    padding: 16,
    borderRadius: 18,
    backgroundColor: '#ffffff',
    shadowColor: '#0f172a',
    shadowOpacity: 0.08,
    shadowOffset: {width: 0, height: 8},
    shadowRadius: 18,
    elevation: 3,
  },
  resultLabel: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    color: '#64748b',
  },
  resultValue: {
    marginTop: 6,
    marginBottom: 16,
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 18,
    borderTopWidth: 1,
    borderTopColor: '#dbe2f0',
    backgroundColor: '#ffffff',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    marginHorizontal: 6,
    borderRadius: 14,
    backgroundColor: '#e2e8f0',
  },
  tabButtonActive: {
    backgroundColor: '#dbeafe',
  },
  tabButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#475569',
  },
  tabButtonTextActive: {
    color: '#1d4ed8',
  },
});

export default App;
