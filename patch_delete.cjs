const fs = require('fs');
let code = fs.readFileSync('src/components/SuperAdminDashboard.tsx', 'utf8');

const regex = /const handleDeleteLibrary = async \(libId: string\) => \{[\s\S]*?\n  \};/;

const replacement = `const handleDeleteLibrary = async (libId: string) => {
    setIsDeleting(true);
    try {
      const collections = ["students", "attendance_logs", "student_payments", "inquiries", "bills", "invoices", "users"];
      
      for (const col of collections) {
        const snap = await getDocs(query(collection(db, col), where("libraryId", "==", libId)));
        let batch = writeBatch(db);
        let count = 0;
        for (const docSnapshot of snap.docs) {
          batch.delete(docSnapshot.ref);
          count++;
          if (count === 500) {
            await batch.commit();
            batch = writeBatch(db);
            count = 0;
          }
        }
        if (count > 0) {
          await batch.commit();
        }
      }
      
      await deleteDoc(doc(db, "libraries", libId));
      
      await addDoc(collection(db, "audit_logs"), {
        action: "DELETE_LIBRARY",
        details: { libraryId: libId },
        timestamp: serverTimestamp(),
        userId: user.uid,
        userRole: "super-admin"
      });

      setIsDeleting(false);
      setLibToDelete(null);
      toast.success('Library and all associated data deleted');
    } catch (error) {
      setIsDeleting(false);
      console.error("Delete Error:", error);
      toast.error('Failed to delete library: ' + (error instanceof Error ? error.message : String(error)));
    }
  };`;

if(regex.test(code)){
  fs.writeFileSync('src/components/SuperAdminDashboard.tsx', code.replace(regex, replacement));
  console.log("Success delete library");
} else {
  console.log("Not found delete library!");
}

const generateInvoiceRegex = /const handleGenerateInvoice = async \(\) => \{[\s\S]*?\n  \};/;

const generateInvoiceReplacement = `const handleGenerateInvoice = async () => {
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

if(generateInvoiceRegex.test(code)){
  fs.writeFileSync('src/components/SuperAdminDashboard.tsx', code.replace(generateInvoiceRegex, generateInvoiceReplacement));
  console.log("Success generate invoice");
} else {
  console.log("Not found generate invoice!");
}

