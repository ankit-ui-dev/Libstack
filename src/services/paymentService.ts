export const createRazorpayOrder = async (amount: number, currency: string = "INR", invoiceId?: string, billId?: string, libraryId?: string) => {
  try {
    const response = await fetch("/api/create-order", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ amount, currency, invoiceId, billId, libraryId }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Failed to initialize payment. Please try again.");
    }

    return data;
  } catch (error) {
    console.error("Payment Order Error:", error);
    if (error instanceof TypeError) {
      throw new Error("Network error. Please check your internet connection.");
    }
    throw error;
  }
};

export const verifyRazorpayPayment = async (verificationData: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  invoiceId?: string;
  billId?: string;
  libraryId?: string;
}) => {
  try {
    const response = await fetch("/api/verify-payment", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(verificationData),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Payment verification failed.");
    }

    return data;
  } catch (error) {
    console.error("Payment Verification Error:", error);
    throw error;
  }
};

