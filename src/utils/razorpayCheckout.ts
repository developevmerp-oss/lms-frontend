import { loadRazorpayScript } from "@/utils/razorpay";

/**
 * Opens Razorpay checkout for an order the SERVER already created (the server set the price).
 * Used by 1:1 bookings. Course payments keep using processRazorpayPayment in utils/razorpay.ts.
 */
export type CheckoutOrder = {
  orderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  description?: string;
};

export type CheckoutProof = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayInstance = { open(): void; on(event: string, cb: (resp: { error?: { description?: string } }) => void): void };
type RazorpayCtor = new (options: Record<string, unknown>) => RazorpayInstance;

export async function openCheckout(opts: {
  order: CheckoutOrder;
  name?: string;
  email?: string;
  phone?: string;
  onPaid: (proof: CheckoutProof) => void;
  onDismiss: () => void;
  onFailed: (message: string) => void;
}): Promise<void> {
  const loaded = await loadRazorpayScript();
  const Razorpay = typeof window !== "undefined" ? (window as unknown as { Razorpay?: RazorpayCtor }).Razorpay : undefined;
  if (!loaded || !Razorpay) {
    opts.onFailed("Could not open the payment window. Please check your internet and try again.");
    return;
  }

  const rzp = new Razorpay({
    key: opts.order.keyId,
    amount: opts.order.amountPaise,
    currency: opts.order.currency || "INR",
    order_id: opts.order.orderId,
    name: "Ravishing Art Hub",
    description: opts.order.description || "1:1 session",
    prefill: {
      name: opts.name || "",
      email: opts.email || "",
      contact: opts.phone && opts.phone.replace(/\D/g, "").length >= 10 ? opts.phone : "",
    },
    theme: { color: "#c4431d" },
    modal: { ondismiss: () => opts.onDismiss() },
    handler: (response: CheckoutProof) => {
      if (!response?.razorpay_payment_id) {
        opts.onFailed("The payment window did not return a payment. If money was taken it will be confirmed automatically.");
        return;
      }
      opts.onPaid(response);
    },
  });
  rzp.on("payment.failed", (resp) => {
    opts.onFailed(resp?.error?.description || "The payment failed. You were not charged. Please try again.");
  });
  rzp.open();
}
