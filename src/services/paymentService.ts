export const createRazorpayOrder = async (amount: number, currency: string = "INR") => {
  try {
    const response = await fetch("/api/create-order", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ amount, currency }),
    });

    const data = await response.json();

    if (!response.ok) {
      // Throw specific error message from server or a default
      throw new Error(data.error || "Failed to initialize payment. Please try again.");
    }

    return data;
  } catch (error) {
    console.error("Payment Order Error:", error);
    
    // Check if it's a TypeError (Network failure)
    if (error instanceof TypeError) {
      throw new Error("Network error. Please check your internet connection.");
    }
    
    // Rethrow other errors to be handled by the calling component
    throw error;
  }
};
