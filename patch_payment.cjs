const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(
  'app.post("/api/verify-payment", async (req, res) => {',
  'app.post("/api/verify-payment", verifyAuth, async (req: any, res: any) => {'
);

const verifyPaymentLogicOld = `      const database = getDb();
      const batch = database.batch();

      if (invoiceId) {
        const invRef = database.collection("invoices").doc(invoiceId);
        batch.update(invRef, {
          status: "paid",
          paidAt: FieldValue.serverTimestamp(),
          paymentId: razorpay_payment_id,
          paymentMethod: "razorpay"
        });
      }

      if (billId) {
        const billRef = database.collection("bills").doc(billId);
        batch.update(billRef, {
          status: "paid",
          paidAt: FieldValue.serverTimestamp(),
          paymentId: razorpay_payment_id,
          paymentMethod: "razorpay"
        });`;

const verifyPaymentLogicNew = `      const database = getDb();
      const batch = database.batch();

      if (invoiceId) {
        const invRef = database.collection("invoices").doc(invoiceId);
        const invDoc = await invRef.get();
        if (!invDoc.exists || invDoc.data()?.razorpayOrderId !== razorpay_order_id) {
           return res.status(400).json({ error: "Order ID mismatch or Invoice not found" });
        }
        batch.update(invRef, {
          status: "paid",
          paidAt: FieldValue.serverTimestamp(),
          paymentId: razorpay_payment_id,
          paymentMethod: "razorpay"
        });
      }

      if (billId) {
        const billRef = database.collection("bills").doc(billId);
        const billDoc = await billRef.get();
        if (!billDoc.exists || billDoc.data()?.razorpayOrderId !== razorpay_order_id) {
           return res.status(400).json({ error: "Order ID mismatch or Bill not found" });
        }
        batch.update(billRef, {
          status: "paid",
          paidAt: FieldValue.serverTimestamp(),
          paymentId: razorpay_payment_id,
          paymentMethod: "razorpay"
        });`;

code = code.replace(verifyPaymentLogicOld, verifyPaymentLogicNew);

const webhookLogicOld = `      if (secret) {
        const expectedSignature = crypto.createHmac('sha256', secret).update(rawBody.toString()).digest('hex');
        if (expectedSignature !== signature) {
          console.warn("Webhook signature mismatch.");
          return res.status(400).json({ error: "Invalid signature" });
        }
      } else {
        console.warn("No webhook secret found, skipping signature verification");
      }`;

const webhookLogicNew = `      if (!secret) {
        console.warn("No webhook secret found, rejecting webhook.");
        return res.status(400).json({ error: "Webhook secret missing" });
      }

      const expectedSignature = crypto.createHmac('sha256', secret).update(rawBody.toString()).digest('hex');
      if (expectedSignature !== signature) {
        console.warn("Webhook signature mismatch.");
        return res.status(400).json({ error: "Invalid signature" });
      }`;

code = code.replace(webhookLogicOld, webhookLogicNew);

fs.writeFileSync('server.ts', code);
