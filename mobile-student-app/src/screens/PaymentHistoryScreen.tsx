import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, RefreshControl, TouchableOpacity, Alert, Image } from 'react-native';
import { CreditCard, Upload, CheckCircle2, AlertCircle, Clock, FileText } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { StudentApiService } from '../services/api';
import { BillRecord, PaymentRecord } from '../types';
import { Header } from '../components/Header';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { StatusBadge } from '../components/StatusBadge';

export const PaymentHistoryScreen: React.FC = () => {
  const { student, library } = useAuth();
  const [bills, setBills] = useState<BillRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'bills' | 'history'>('bills');

  // Payment upload state
  const [selectedBill, setSelectedBill] = useState<BillRecord | null>(null);
  const [transactionId, setTransactionId] = useState('');
  const [uploading, setUploading] = useState(false);

  const fetchPaymentsData = async () => {
    if (student) {
      const uid = student.uid || student.id;
      const bList = await StudentApiService.getStudentBills(uid);
      setBills(bList);

      const pList = await StudentApiService.getStudentPayments(uid);
      setPayments(pList);
    }
  };

  useEffect(() => {
    fetchPaymentsData();
  }, [student]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchPaymentsData();
    setRefreshing(false);
  };

  const handleUploadProof = async () => {
    if (!selectedBill || !student) return;
    if (!transactionId.trim()) {
      Alert.alert('Required', 'Please enter the UPI Transaction ID or UTR Reference Number.');
      return;
    }

    setUploading(true);
    const success = await StudentApiService.uploadPaymentProof(
      selectedBill.id,
      student.uid || student.id,
      student.libraryId,
      '', // Optional screenshot image URI
      transactionId.trim()
    );
    setUploading(false);

    if (success) {
      Alert.alert('Payment Submitted', 'Your payment reference has been submitted for admin verification.');
      setSelectedBill(null);
      setTransactionId('');
      await fetchPaymentsData();
    } else {
      Alert.alert('Error', 'Failed to submit payment reference. Please try again.');
    }
  };

  return (
    <View className="flex-1 bg-dark-900">
      <Header title="Payments & Dues" subtitle="Bills, UPI Dues & Receipts" />

      {/* Tab Selector */}
      <View className="flex-row mx-5 mt-4 p-1 bg-slate-900 border border-slate-800 rounded-xl">
        <TouchableOpacity 
          onPress={() => setActiveTab('bills')}
          className={`flex-1 py-2.5 rounded-lg items-center ${activeTab === 'bills' ? 'bg-primary' : 'bg-transparent'}`}
        >
          <Text className={`font-bold text-xs ${activeTab === 'bills' ? 'text-white' : 'text-slate-400'}`}>
            Pending Dues ({bills.filter(b => b.status === 'pending').length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={() => setActiveTab('history')}
          className={`flex-1 py-2.5 rounded-lg items-center ${activeTab === 'history' ? 'bg-primary' : 'bg-transparent'}`}
        >
          <Text className={`font-bold text-xs ${activeTab === 'history' ? 'text-white' : 'text-slate-400'}`}>
            Payment History
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView 
        className="flex-1 px-5 pt-5 pb-8"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#3b82f6" />}
      >
        {activeTab === 'bills' ? (
          <>
            {/* Library UPI Payment Info */}
            <Card className="mb-5 p-4 bg-slate-900 border-slate-800">
              <Text className="text-white font-bold text-sm mb-2">Library UPI ID for Payment</Text>
              <View className="bg-slate-800 p-3 rounded-xl flex-row items-center justify-between mb-2 border border-slate-700">
                <Text className="text-primary-light font-mono font-bold text-sm">
                  {library?.upiId || 'libstack.pay@upi'}
                </Text>
                <Text className="text-slate-400 text-[10px] uppercase font-bold">UPI ID</Text>
              </View>
              <Text className="text-slate-400 text-xs">
                Pay your bill using GPay, PhonePe or Paytm to the UPI ID above, then submit your transaction ID below for verification.
              </Text>
            </Card>

            {/* Bill Upload Form Modal */}
            {selectedBill && (
              <Card className="mb-5 p-4 bg-primary/10 border-primary/40">
                <View className="flex-row items-center justify-between mb-3">
                  <Text className="text-white font-bold text-sm">Pay Bill: ₹{selectedBill.amount}</Text>
                  <TouchableOpacity onPress={() => setSelectedBill(null)}>
                    <Text className="text-slate-400 text-xs font-bold">Cancel</Text>
                  </TouchableOpacity>
                </View>

                <Input
                  label="UPI Transaction ID / UTR Number"
                  placeholder="e.g. 421893012938"
                  value={transactionId}
                  onChangeText={setTransactionId}
                  icon={<FileText size={18} color="#64748b" />}
                />

                <Button 
                  title="Submit Reference for Verification"
                  onPress={handleUploadProof}
                  loading={uploading}
                  icon={<Upload size={18} color="#ffffff" />}
                  className="w-full"
                />
              </Card>
            )}

            {/* Pending Bills List */}
            {bills.length === 0 ? (
              <Card className="p-6 items-center">
                <CheckCircle2 size={36} color="#10b981" className="mb-2" />
                <Text className="text-white font-bold text-base">No Dues Outstanding!</Text>
                <Text className="text-slate-400 text-xs text-center mt-1">All your library membership invoices are clear.</Text>
              </Card>
            ) : (
              bills.map((bill) => (
                <Card key={bill.id} className="mb-3 p-4 border-slate-800">
                  <View className="flex-row items-center justify-between mb-2">
                    <Text className="text-white font-bold text-base">₹{bill.amount}</Text>
                    <StatusBadge status={bill.status} />
                  </View>

                  <Text className="text-slate-400 text-xs mb-1">Billing Month: {bill.billingMonth || 'Membership Fee'}</Text>
                  
                  {bill.rejectionReason && (
                    <Text className="text-rose-400 text-xs my-1 font-semibold">
                      Reason: {bill.rejectionReason}
                    </Text>
                  )}

                  {bill.status === 'pending' && (
                    <Button 
                      title="Submit Payment Reference"
                      onPress={() => setSelectedBill(bill)}
                      variant="outline"
                      className="w-full h-10 mt-3"
                    />
                  )}
                </Card>
              ))
            )}
          </>
        ) : (
          /* Payment History Tab */
          payments.length === 0 ? (
            <Card className="p-6 items-center">
              <Clock size={36} color="#64748b" className="mb-2" />
              <Text className="text-white font-bold text-base">No Payment History Yet</Text>
              <Text className="text-slate-400 text-xs text-center mt-1">Your past payments will be listed here.</Text>
            </Card>
          ) : (
            payments.map((p) => {
              const dateStr = p.createdAt?.toDate ? p.createdAt.toDate().toLocaleDateString('en-IN') : 'Recent';
              return (
                <Card key={p.id} className="mb-3 p-4 border-slate-800 flex-row items-center justify-between">
                  <View>
                    <Text className="text-white font-bold text-base">₹{p.amount || 0}</Text>
                    <Text className="text-slate-400 text-xs mt-0.5">Method: {p.method?.toUpperCase()} • {dateStr}</Text>
                    {p.transactionId ? (
                      <Text className="text-slate-500 font-mono text-[10px] mt-1">Ref: {p.transactionId}</Text>
                    ) : null}
                  </View>
                  <StatusBadge status={p.status} size="sm" />
                </Card>
              );
            })
          )
        )}
      </ScrollView>
    </View>
  );
};
