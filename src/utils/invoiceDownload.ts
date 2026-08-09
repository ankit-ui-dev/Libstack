import { Invoice, Library } from '../types';
import { format } from 'date-fns';

export function downloadInvoicePDF(invoice: Invoice, library: Library) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Please allow popups to download invoice PDF');
    return;
  }
  
  const fC = (num: any) => {
    const val = Number(num) || 0;
    return val.toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2
    });
  };

  const status = (invoice.status || 'pending').toLowerCase();

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Invoice - ${invoice.invoiceNumber || invoice.id}</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <style>
          @media print {
            body { print-color-adjust: exact; -webkit-print-color-adjust: exact; background-color: #f8fafc !important; }
          }
        </style>
      </head>
      <body class="bg-slate-50 p-6 flex items-center justify-center min-h-screen font-sans">
        <div class="bg-slate-50 p-4 sm:p-8 rounded-3xl max-w-2xl w-full mx-auto shadow-2xl border border-white/50">
          <div class="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <!-- Receipt Header -->
            <div class="p-8 text-center space-y-2 border-b border-dashed border-slate-200">
              <p class="text-[10px] uppercase font-black tracking-[0.2em] text-slate-400">LibStack Platform Services</p>
              <h2 class="text-2xl font-black text-slate-900 tracking-tight">Invoice Receipt</h2>
              <div class="flex justify-center pt-2">
                <span class="inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold uppercase gap-1.5 ${
                  status === 'paid' ? 'bg-green-100 text-green-700 border border-green-200' :
                  status === 'pending' ? 'bg-orange-100 text-orange-700 border border-orange-200' :
                  status === 'overdue' ? 'bg-red-100 text-red-700 border border-red-200' :
                  status === 'verifying' ? 'bg-blue-100 text-blue-700 border border-blue-200' :
                  'bg-slate-100 text-slate-700 border border-slate-200'
                }">
                  ${status}
                </span>
              </div>
            </div>

            <!-- Invoice Info -->
            <div class="p-8 grid grid-cols-2 gap-8 text-sm">
              <div class="space-y-4">
                <div>
                  <p class="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Bill To</p>
                  <p class="font-black text-slate-900 mt-1">${library.name}</p>
                  <p class="text-xs text-slate-500 leading-relaxed mt-1">${library.address || 'Address not provided'}</p>
                  ${library.gstNumber ? `<p class="text-[10px] font-mono text-slate-400 mt-2">GST: ${library.gstNumber}</p>` : ''}
                </div>
              </div>
              <div class="text-right space-y-4">
                <div>
                  <p class="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Invoice Details</p>
                  <p class="font-bold text-slate-700 mt-1">#${invoice.invoiceNumber || invoice.id.substring(0, 8).toUpperCase()}</p>
                  <p class="text-xs text-slate-500 mt-1">${invoice.billingMonth}</p>
                  <p class="text-xs text-slate-500 mt-1">Date: ${format(new Date(), 'dd MMM yyyy')}</p>
                </div>
              </div>
            </div>

            <!-- Line Items Table -->
            <div class="px-8 pb-8">
              <div class="overflow-hidden border border-slate-100 rounded-xl">
                <table class="w-full text-left text-sm">
                  <thead class="bg-slate-50 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                    <tr>
                      <th class="px-4 py-3">Service Description</th>
                      <th class="px-4 py-3 text-center">Qty</th>
                      <th class="px-4 py-3 text-right">Unit Price</th>
                      <th class="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-50">
                    <tr>
                      <td class="px-4 py-4">
                        <p class="font-bold text-slate-900">${invoice.subscriptionPlanName || 'Subscription Plan'} - ${invoice.billingMonth}</p>
                        <p class="text-[10px] text-slate-500 mt-0.5">
                          Includes up to ${invoice.seatLimit || library.totalSeats || 50} active student seats & full dashboard access
                        </p>
                      </td>
                      <td class="px-4 py-4 text-center text-slate-600 font-medium">1</td>
                      <td class="px-4 py-4 text-right text-slate-600 font-medium">${fC(invoice.planPrice || invoice.totalAmount)}</td>
                      <td class="px-4 py-4 text-right font-bold text-slate-900">${fC(invoice.totalAmount)}</td>
                    </tr>
                    <tr>
                      <td class="px-4 py-4">
                        <p class="font-bold text-slate-900">Premium Support & Maintenance</p>
                      </td>
                      <td class="px-4 py-4 text-center text-slate-600 font-medium">1</td>
                      <td class="px-4 py-4 text-right text-slate-600 font-medium italic text-[10px]">Included</td>
                      <td class="px-4 py-4 text-right font-bold text-slate-900">${fC(0)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div class="mt-6 flex justify-end">
                <div class="w-64 space-y-2">
                  <div class="flex justify-between items-center text-sm">
                    <p class="text-slate-500 font-medium">Subtotal</p>
                    <p class="font-bold text-slate-900">${fC(invoice.totalAmount)}</p>
                  </div>
                  
                  ${invoice.discountAmount > 0 ? `
                    <div class="flex justify-between items-center text-sm text-red-500 font-bold">
                      <p>Discount (${library.discountType === 'percent' ? library.discountValue + '%' : 'Flat'})</p>
                      <p>- ${fC(invoice.discountAmount)}</p>
                    </div>
                  ` : ''}

                  ${invoice.gstAmount && invoice.gstAmount > 0 ? `
                    <div class="flex justify-between items-center text-sm text-slate-500 font-medium">
                      <p>GST (${invoice.gstPercentage || 18}%)</p>
                      <p>${fC(invoice.gstAmount)}</p>
                    </div>
                  ` : ''}
                </div>
              </div>
            </div>

            <!-- Total Highlight -->
            <div class="bg-slate-900 p-8 text-white flex justify-between items-center">
              <div>
                <p class="text-[10px] uppercase font-black tracking-widest text-white/50">Amount Payable</p>
                <h3 class="text-3xl font-black tracking-tighter mt-1">${fC(invoice.finalAmount)}</h3>
              </div>
              <div class="text-right">
                <p class="text-[10px] uppercase font-black tracking-widest ${status === 'paid' ? 'text-emerald-400' : 'text-orange-400'}">
                  ${status === 'paid' ? 'Transaction Success' : 'Payment Due'}
                </p>
                <p class="text-xs font-bold text-white/70 mt-1">${status === 'paid' ? 'Fully Settled' : 'Pending Clearance'}</p>
              </div>
            </div>

            <!-- Footer -->
            <div class="p-8 bg-slate-50/50 text-center">
              <p class="text-[10px] text-slate-400 font-bold uppercase leading-relaxed">
                Thank you for choosing LibStack for your library management.<br/>
                This is a computer-generated receipt.
              </p>
            </div>
          </div>
        </div>
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 600);
          };
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();
}
