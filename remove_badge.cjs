const fs = require('fs');
let code = fs.readFileSync('src/components/LibraryAdminDashboard.tsx', 'utf8');

code = code.replace(/<Badge\s+variant=\{s\.paymentStatus === 'paid' \? 'outline' : 'destructive'\}\s+className=\{cn\(\s+"rounded-full px-2 py-0\.5 text-\[9px\] font-bold uppercase",\s+s\.paymentStatus === 'paid' \? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50" : \s+s\.paymentStatus === 'verifying' \? "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-50" :\s+s\.paymentStatus === 'rejected' \? "bg-red-50 text-red-700 border-red-200 hover:bg-red-50" :\s+"bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-50"\s+\)\}\s+>\s+Pay: \{s\.paymentStatus === 'paid' \? 'Paid' : \s+s\.paymentStatus === 'verifying' \? 'Verifying' : \s+s\.paymentStatus === 'rejected' \? 'Rejected' : 'Pending'\}\s+<\/Badge>/g, '');

code = code.replace(/<Badge\s+variant=\{s\.paymentStatus === 'paid' \? 'outline' : 'destructive'\}\s+className=\{cn\(\s+"rounded-full px-3 py-0\.5 text-\[10px\] font-bold uppercase w-fit",\s+s\.paymentStatus === 'paid' \? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-50" : \s+s\.paymentStatus === 'verifying' \? "bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-50" :\s+s\.paymentStatus === 'rejected' \? "bg-red-50 text-red-700 border-red-200 hover:bg-red-50" :\s+"bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-50"\s+\)\}\s+>\s+Pay: \{s\.paymentStatus === 'paid' \? 'Paid' : \s+s\.paymentStatus === 'verifying' \? 'Verifying' : \s+s\.paymentStatus === 'rejected' \? 'Rejected' : 'Pending'\}\s+<\/Badge>/g, '');

fs.writeFileSync('src/components/LibraryAdminDashboard.tsx', code);
console.log("Replaced!");
