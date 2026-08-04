import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Camera, CameraView, useCameraPermissions } from 'expo-camera';
import { QrCode, Camera as CameraIcon, CheckCircle2, User } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { StudentApiService } from '../services/api';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';

export const QRCodeScreen: React.FC = () => {
  const { student } = useAuth();
  const [mode, setMode] = useState<'pass' | 'scanner'>('pass');
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [loading, setLoading] = useState(false);

  const qrPassValue = JSON.stringify({
    type: 'LIBSTACK_STUDENT_PASS',
    studentId: student?.id,
    studentUid: student?.uid || student?.id,
    libraryId: student?.libraryId,
    name: student?.name,
    seatNumber: student?.seatNumber
  });

  const handleBarcodeScanned = async ({ data }: { data: string }) => {
    if (scanned || loading) return;
    setScanned(true);
    setLoading(true);

    try {
      if (student) {
        const res = await StudentApiService.recordAttendanceScan(student, 'auto');
        Alert.alert(res.success ? 'Gate Attendance Logged' : 'Scan Notice', res.message, [
          { text: 'OK', onPress: () => setScanned(false) }
        ]);
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to process QR Code scan');
      setScanned(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="flex-1 bg-dark-900">
      <Header title="QR Code & Gate Access" subtitle="Digital Pass & Gate Scanner" />

      {/* Mode Switcher */}
      <View className="flex-row mx-5 mt-4 p-1 bg-slate-900 border border-slate-800 rounded-xl">
        <TouchableOpacity 
          onPress={() => setMode('pass')}
          className={`flex-1 py-2.5 rounded-lg items-center ${mode === 'pass' ? 'bg-primary' : 'bg-transparent'}`}
        >
          <Text className={`font-bold text-xs ${mode === 'pass' ? 'text-white' : 'text-slate-400'}`}>My Digital Pass</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={() => setMode('scanner')}
          className={`flex-1 py-2.5 rounded-lg items-center ${mode === 'scanner' ? 'bg-primary' : 'bg-transparent'}`}
        >
          <Text className={`font-bold text-xs ${mode === 'scanner' ? 'text-white' : 'text-slate-400'}`}>Scan Library QR</Text>
        </TouchableOpacity>
      </View>

      {mode === 'pass' ? (
        <ScrollView className="flex-1 px-5 pt-6 pb-8">
          <Card className="items-center p-6 bg-slate-900 border-slate-800">
            <View className="w-12 h-12 rounded-2xl bg-primary/20 items-center justify-center mb-2">
              <QrCode size={24} color="#3b82f6" />
            </View>

            <Text className="text-white text-xl font-bold mb-1">Student Entry Pass</Text>
            <Text className="text-slate-400 text-xs text-center mb-6">
              Show this QR code to the library scanner desk or staff
            </Text>

            <View className="bg-white p-5 rounded-2xl mb-6 shadow-xl items-center justify-center">
              <QRCode
                value={qrPassValue}
                size={200}
                color="#0f172a"
                backgroundColor="#ffffff"
              />
            </View>

            <View className="w-full bg-slate-800/60 rounded-xl p-3 border border-slate-700/50">
              <View className="flex-row justify-between mb-1.5">
                <Text className="text-slate-400 text-xs">Student:</Text>
                <Text className="text-white text-xs font-bold">{student?.name}</Text>
              </View>
              <View className="flex-row justify-between mb-1.5">
                <Text className="text-slate-400 text-xs">Seat Assigned:</Text>
                <Text className="text-primary-light text-xs font-bold">Seat #{student?.seatNumber || 'N/A'}</Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-slate-400 text-xs">Library Branch ID:</Text>
                <Text className="text-slate-300 text-xs font-mono">{student?.libraryId}</Text>
              </View>
            </View>
          </Card>
        </ScrollView>
      ) : (
        <View className="flex-1 p-5 items-center justify-center">
          {!permission ? (
            <Text className="text-slate-400 text-xs">Requesting camera permissions...</Text>
          ) : !permission.granted ? (
            <Card className="p-6 items-center">
              <CameraIcon size={40} color="#f59e0b" className="mb-3" />
              <Text className="text-white font-bold text-base mb-2">Camera Permission Required</Text>
              <Text className="text-slate-400 text-xs text-center mb-4">
                We need access to your camera to scan the library entrance gate QR code.
              </Text>
              <Button title="Grant Permission" onPress={requestPermission} className="w-full" />
            </Card>
          ) : (
            <View className="w-full h-96 rounded-3xl overflow-hidden border-2 border-primary relative items-center justify-center">
              <CameraView
                style={{ width: '100%', height: '100%' }}
                onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
                barcodeScannerSettings={{
                  barcodeTypes: ['qr']
                }}
              />
              <View className="absolute inset-0 border-2 border-dashed border-primary/60 rounded-3xl m-8 pointer-events-none" />
              <Text className="absolute bottom-4 text-white text-xs bg-black/70 px-3 py-1 rounded-full font-semibold">
                {scanned ? 'Processing Scan...' : 'Align QR code inside frame'}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
};
