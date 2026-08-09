import React from 'react';
import { Invoice, Library } from '../types';
import { format } from 'date-fns';
import { IndianRupee, Download, CheckCircle2, Clock, XCircle, Printer } from 'lucide-react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { cn } from '../lib/utils';

interface InvoiceModernViewProps {
  invoice: Invoice;
  library: Library;
  onDownload?: () => void;
  onClose?: () => void;
}

export function InvoiceModernView({ invoice, library, onDownload, onClose }: InvoiceModernViewProps) {
  const fC = (num: any) => {
    const val = Number(num) || 0;
    return val.toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2
    });
  };

  const statusColors: Record<string, string> = {
    paid: "bg-green-100 text-green-700 border-green-200",
    pending: "bg-orange-100 text-orange-700 border-orange-200",
    overdue: "bg-red-100 text-red-700 border-red-200",
    verifying: "bg-blue-100 text-blue-700 border-blue-200",
    cancelled: "bg-slate-100 text-slate-700 border-slate-200",
    processing: "bg-indigo-100 text-indigo-700 border-indigo-200",
    failed: "bg-red-100 text-red-700 border-red-200",
    refunded: "bg-purple-100 text-purple-700 border-purple-200",
    partially_refunded: "bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200",
  };

  const statusIcons: Record<string, any> = {
    paid: <CheckCircle2 className="w-3 h-3" />,
    pending: <Clock className="w-3 h-3" />,
    overdue: <XCircle className="w-3 h-3" />,
    verifying: <Clock className="w-3 h-3" />,
    cancelled: <XCircle className="w-3 h-3" />,
    processing: <Clock className="w-3 h-3" />,
    failed: <XCircle className="w-3 h-3" />,
    refunded: <CheckCircle2 className="w-3 h-3" />,
    partially_refunded: <CheckCircle2 className="w-3 h-3" />,
  };

  return (
    <div className="bg-slate-50 p-4 sm:p-8 rounded-3xl max-w-2xl mx-auto shadow-2xl border border-white/50 backdrop-blur-sm">
      <div className="bg-white rounded-1xl shadow-sm border border-slate-100 overflow-hidden">
        {/* Receipt Header */}
        <div className="p-8 text-center space-y-2 border-b border-dashed border-slate-200">
          <p className="text-[10px] uppercase font-black tracking-[0.2em] text-slate-400">LibStack Platform Services</p>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Invoice Receipt</h2>
          <div className="flex justify-center pt-2">
            <Badge variant="outline" className={cn("rounded-full px-3 py-1 font-bold text-[10px] uppercase gap-1.5 shadow-sm", statusColors[invoice.status || 'pending'])}>
              {statusIcons[invoice.status || 'pending']}
              {invoice.status}
            </Badge>
          </div>
        </div>

        {/* Invoice Info */}
        <div className="p-8 grid grid-cols-2 gap-8 text-sm">
          <div className="space-y-4">
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Bill To</p>
              <p className="font-black text-slate-900 mt-1">{library.name}</p>
              <p className="text-xs text-slate-500 leading-relaxed mt-1">{library.address || 'Address not provided'}</p>
              {library.gstNumber && <p className="text-[10px] font-mono text-slate-400 mt-2">GST: {library.gstNumber}</p>}
            </div>
          </div>
          <div className="text-right space-y-4">
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Invoice Details</p>
              <p className="font-bold text-slate-700 mt-1">#{invoice.invoiceNumber || invoice.id.substring(0, 8).toUpperCase()}</p>
              <p className="text-xs text-slate-500 mt-1">{invoice.billingMonth}</p>
              <p className="text-xs text-slate-500 mt-1">Date: {format(new Date(), 'dd MMM yyyy')}</p>
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="px-8 pb-8">
          <div className="overflow-hidden border border-slate-100 rounded-xl">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                <tr>
                  <th className="px-4 py-3">Service Description</th>
                  <th className="px-4 py-3 text-center">Qty</th>
                  <th className="px-4 py-3 text-right">Unit Price</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                <tr>
                  <td className="px-4 py-4">
                    <p className="font-bold text-slate-900">{invoice.subscriptionPlanName || 'Subscription Plan'} - {invoice.billingMonth}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Includes up to {invoice.seatLimit || library.totalSeats || 50} active student seats & full dashboard access
                    </p>
                  </td>
                  <td className="px-4 py-4 text-center text-slate-600 font-medium">1</td>
                  <td className="px-4 py-4 text-right text-slate-600 font-medium">{fC(invoice.planPrice || invoice.totalAmount)}</td>
                  <td className="px-4 py-4 text-right font-bold text-slate-900">{fC(invoice.totalAmount)}</td>
                </tr>
                <tr>
                  <td className="px-4 py-4">
                    <p className="font-bold text-slate-900">Premium Support & Maintenance</p>
                  </td>
                  <td className="px-4 py-4 text-center text-slate-600 font-medium">1</td>
                  <td className="px-4 py-4 text-right text-slate-600 font-medium italic text-[10px]">Included</td>
                  <td className="px-4 py-4 text-right font-bold text-slate-900">{fC(0)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex justify-end">
            <div className="w-full sm:w-64 space-y-2">
              <div className="flex justify-between items-center text-sm">
                <p className="text-slate-500 font-medium">Subtotal</p>
                <p className="font-bold text-slate-900">{fC(invoice.totalAmount)}</p>
              </div>
              
              {invoice.discountAmount > 0 && (
                <div className="flex justify-between items-center text-sm text-red-500 font-bold">
                  <p>Discount ({library.discountType === 'percent' ? library.discountValue + '%' : 'Flat'})</p>
                  <p>- {fC(invoice.discountAmount)}</p>
                </div>
              )}

              {invoice.gstAmount && invoice.gstAmount > 0 && (
                <div className="flex justify-between items-center text-sm text-slate-500 font-medium">
                  <p>GST ({invoice.gstPercentage || 18}%)</p>
                  <p>{fC(invoice.gstAmount)}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Total Highlight */}
        <div className="bg-slate-900 p-8 text-white flex justify-between items-center">
          <div>
            <p className="text-[10px] uppercase font-black tracking-widest text-white/50">Amount Payable</p>
            <h3 className="text-3xl font-black tracking-tighter mt-1">{fC(invoice.finalAmount)}</h3>
          </div>
          {invoice.status === 'paid' ? (
            <div className="text-right">
              <p className="text-[10px] uppercase font-black tracking-widest text-emerald-400">Transaction Success</p>
              <p className="text-xs font-bold text-white/70 mt-1">Fully Settled</p>
            </div>
          ) : (
            <div className="text-right">
              <p className="text-[10px] uppercase font-black tracking-widest text-orange-400">Payment Due</p>
              <p className="text-xs font-bold text-white/70 mt-1">Pending Clearance</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-8 bg-slate-50/50 text-center">
          <p className="text-[10px] text-slate-400 font-bold uppercase leading-relaxed">
            Thank you for choosing LibStack for your library management.<br/>
            This is a computer-generated receipt.
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="mt-8 flex gap-3">
        <Button 
          onClick={onDownload}
          className="flex-1 bg-white hover:bg-slate-50 text-slate-900 border border-slate-200 rounded-1xl h-12 font-black shadow-sm transition-all flex items-center justify-center gap-2"
        >
          <Download className="w-4 h-4" />
          Download PDF
        </Button>
        <Button 
          variant="ghost"
          onClick={onClose}
          className="px-6 rounded-1xl h-12 font-bold text-slate-400 hover:text-slate-600"
        >
          Close
        </Button>
      </div>
    </div>
  );
}
