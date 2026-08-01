const fs = require('fs');
let code = fs.readFileSync('src/components/SuperAdminDashboard.tsx', 'utf8');

const regex = /const handleGenerateInvoice = async \(\) => \{[\s\S]*?\n  \};/;

const replacement = `const handleGenerateInvoice = async () => {
    setIsGenerating(true);
    try {
      if (!invoiceLibraryId || !invoiceMonth) throw new Error("Missing required fields");
      
      const libRef = doc(db, "libraries", invoiceLibraryId);
      const libDoc = await getDoc(libRef);
      if (!libDoc.exists()) throw new Error("Library not found");
      const library = libDoc.data();

      const invQuery = query(collection(db, "invoices"), where("libraryId", "==", invoiceLibraryId), where("billingMonth", "==", invoiceMonth));
      const existingInvoices = await getDocs(invQuery);
      if (!existingInvoices.empty && !invoiceForce) {
        toast.error("Invoice already exists for this month. Check force overwrite if you want to regenerate.");
        return;
      }

      const studentsSnap = await getDocs(query(collection(db, "students"), where("libraryId", "==", invoiceLibraryId), where("status", "==", "active")));
      const activeCount = studentsSnap.size;
      const costPerStudent = library.perStudentMonthlyCharge || 10;
      const totalAmount = Math.round(activeCount * costPerStudent);
      let discountAmount = 0;
      
      if (library.discountValue) {
        if (library.discountType === "percent") {
          discountAmount = Math.round((totalAmount * library.discountValue) / 100);
        } else {
          discountAmount = Math.round(library.discountValue);
        }
      }
      
      const taxableAmount = Math.max(0, totalAmount - discountAmount);
      const gstAmount = Math.round((taxableAmount * 18) / 100);
      const finalAmount = taxableAmount + gstAmount;
      
      const invoiceNumber = \`INV-\${invoiceMonth.replace(" ", "-")}-\${invoiceLibraryId.substring(0, 5).toUpperCase()}\`;
      const dueDate = new Date();
      
      const invData = {
        libraryId: invoiceLibraryId,
        libraryName: library.name,
        billingMonth: invoiceMonth,
        activeStudentCount: activeCount,
        costPerStudent,
        totalAmount,
        discountAmount,
        gstPercentage: 18,
        gstAmount,
        finalAmount,
        status: "pending",
        invoiceNumber,
        dueDate: Timestamp.fromDate(dueDate),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        version: 1
      };

      if (!existingInvoices.empty) {
        await updateDoc(existingInvoices.docs[0].ref, { ...invData, version: (existingInvoices.docs[0].data().version || 1) + 1 });
      } else {
        await addDoc(collection(db, "invoices"), invData);
      }

      const staffSnap = await getDocs(query(collection(db, "users"), where("libraryId", "==", invoiceLibraryId)));
      for (const staffDoc of staffSnap.docs) {
        await addDoc(collection(db, "notifications"), {
          user_uid: staffDoc.id,
          title: "New Bill Generated",
          message: \`Platform invoice of ₹\${finalAmount.toFixed(2)} for \${invoiceMonth} is due.\`,
          type: "bill",
          read: false,
          created_at: serverTimestamp()
        });
      }

      await addDoc(collection(db, "audit_logs"), {
        action: "INVOICE_GENERATED",
        details: { libraryId: invoiceLibraryId, billingMonth: invoiceMonth, amount: finalAmount, invoiceNumber },
        timestamp: serverTimestamp(),
        userId: user.uid,
        userRole: "super-admin"
      });

      setInvoiceDialogOpen(false);
      setInvoiceForce(false);
      toast.success('Invoice generated successfully');
    } catch (error: any) {
      console.error(error);
      toast.error('Failed to generate invoice: ' + error.message);
    } finally {
      setIsGenerating(false);
    }
  };`;

const code1 = code.replace(/const handleGenerateInvoice = async \(\) => \{[\s\S]*?toast\.success\('Invoice generated successfully'\);\n    \} catch \(error\) \{[\s\S]*?setIsGenerating\(false\);\n    \}\n  \};/, replacement);
fs.writeFileSync('src/components/SuperAdminDashboard.tsx', code1);
console.log("Success invoice");
