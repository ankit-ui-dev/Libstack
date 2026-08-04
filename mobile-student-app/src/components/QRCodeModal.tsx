import React from 'react';
import { View, Text, Modal, TouchableOpacity } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { X, QrCode as QrIcon } from 'lucide-react-native';
import { StudentProfile } from '../types';
import { Button } from './Button';

interface QRCodeModalProps {
  visible: boolean;
  onClose: () => void;
  student: StudentProfile | null;
}

export const QRCodeModal: React.FC<QRCodeModalProps> = ({ visible, onClose, student }) => {
  if (!student) return null;

  const qrValue = JSON.stringify({
    type: 'LIBSTACK_STUDENT_PASS',
    studentId: student.id,
    studentUid: student.uid || student.id,
    libraryId: student.libraryId,
    name: student.name,
    seatNumber: student.seatNumber
  });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-black/80 items-center justify-center p-5">
        <View className="w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 items-center shadow-2xl">
          <TouchableOpacity onPress={onClose} className="absolute top-4 right-4 p-2 rounded-full bg-slate-800">
            <X size={20} color="#cbd5e1" />
          </TouchableOpacity>

          <View className="w-12 h-12 rounded-2xl bg-primary/20 items-center justify-center mb-3">
            <QrIcon size={24} color="#3b82f6" />
          </View>

          <Text className="text-white font-bold text-xl mb-1">Student Digital Pass</Text>
          <Text className="text-slate-400 text-xs text-center mb-6">
            Show this QR code at the library entrance scanner or scan to mark attendance
          </Text>

          <View className="bg-white p-4 rounded-2xl mb-6 shadow-md items-center justify-center">
            <QRCode
              value={qrValue}
              size={180}
              color="#0f172a"
              backgroundColor="#ffffff"
            />
          </View>

          <View className="w-full bg-slate-800/60 rounded-xl p-3 mb-5 border border-slate-700/50">
            <View className="flex-row justify-between mb-1.5">
              <Text className="text-slate-400 text-xs font-medium">Student Name:</Text>
              <Text className="text-white text-xs font-bold">{student.name}</Text>
            </View>
            <View className="flex-row justify-between mb-1.5">
              <Text className="text-slate-400 text-xs font-medium">Seat Number:</Text>
              <Text className="text-primary-light text-xs font-bold">Seat #{student.seatNumber || 'N/A'}</Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-slate-400 text-xs font-medium">Status:</Text>
              <Text className="text-emerald-400 text-xs font-bold uppercase">{student.status}</Text>
            </View>
          </View>

          <Button title="Close Pass" onPress={onClose} variant="secondary" className="w-full" />
        </View>
      </View>
    </Modal>
  );
};
