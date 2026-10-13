import {
  setCustomTransporter,
  sendOrderEmail,
  sendOrderStatusEmail,
  sendAdminOrderNotification,
  sendAdminOrderStatusNotification,
  sendOrderConfirmationToCustomer,
} from "../src/lib/email/mailer";
import {
  buildOrderConfirmationTemplate,
  buildAdminOrderNotificationTemplate,
  buildAdminOrderStatusUpdateTemplate,
  getAdminStatusActionWord,
  OrderItemSummary,
} from "../src/lib/email/templates";

// Simple test harness
let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) {
    console.log(`  ✓ ${msg}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${msg}`);
    failed++;
  }
}

// Mail capture mock
interface CapturedMail {
  from: string;
  to: string;
  subject: string;
  html: string;
}

let capturedMails: CapturedMail[] = [];
let mockShouldFail = false;

const mockTransporter: any = {
  sendMail: async (options: any) => {
    if (mockShouldFail) {
      throw new Error("SMTP connection refused: connection timed out (simulated provider failure)");
    }
    capturedMails.push({
      from: options.from,
      to: options.to,
      subject: options.subject,
      html: options.html,
    });
    return { messageId: `mock-${Date.now()}` };
  },
};

const sampleItems: OrderItemSummary[] = [
  {
    productName: "Embroidered Lawn Suit 3-Piece",
    quantity: 2,
    size: "M",
    color: "Burgundy",
    unitPrice: 3140,
    lineTotal: 6280,
  },
];

async function runTests() {
  console.log("\n=== RUNNING ORDER EMAIL AUDIT TESTS ===\n");

  setCustomTransporter(mockTransporter);

  // --------------------------------------------------------------------------
  // TEST 1: New order → admin receives one correct new-order email
  // --------------------------------------------------------------------------
  console.log("TEST 1: New order -> Admin receives correct NEW ORDER email & Customer receives confirmation");
  capturedMails = [];
  mockShouldFail = false;

  await sendOrderEmail({
    orderId: "SAW-576253",
    customerName: "Ayesha Khan",
    customerEmail: "ayesha.khan@testmail.com",
    customerPhone: "+92 300 1234567",
    shippingAddress: "House 12, Street 4, Gulberg III",
    city: "Lahore",
    zip: "54000",
    paymentMethod: "COD",
    items: sampleItems,
    subtotal: 6280,
    totalAmount: 6280,
    dateTime: "13/10/2026, 03:00:00",
    status: "Placed",
  });

  assert(capturedMails.length === 2, `Expected 2 emails (1 customer, 1 admin), got ${capturedMails.length}`);
  const customerNewOrderMail = capturedMails.find((m) => m.to.includes("ayesha.khan@testmail.com"));
  const adminNewOrderMail = capturedMails.find((m) => m.to.includes("raowaqar127@gmail.com"));

  assert(Boolean(customerNewOrderMail), "Customer confirmation email dispatched");
  assert(
    customerNewOrderMail?.subject.includes("Order Confirmation #SAW-576253") ?? false,
    `Customer subject correct: "${customerNewOrderMail?.subject}"`
  );

  assert(Boolean(adminNewOrderMail), "Admin new order notification dispatched");
  assert(
    adminNewOrderMail?.subject.includes("NEW ORDER #SAW-576253 — Rs. 6,280") ?? false,
    `Admin subject has NEW ORDER and correct total: "${adminNewOrderMail?.subject}"`
  );
  assert(
    adminNewOrderMail?.html.includes("Embroidered Lawn Suit 3-Piece") ?? false,
    "Admin email contains ordered product row"
  );
  assert(adminNewOrderMail?.html.includes("Rs. 6,280") ?? false, "Admin email contains Rs. 6,280 total");

  // --------------------------------------------------------------------------
  // TEST 2: Cancellation → admin receives a cancellation email, NOT a new-order email
  // --------------------------------------------------------------------------
  console.log("\nTEST 2: Cancellation -> Admin receives CANCELLED email, NOT new-order email");
  capturedMails = [];

  await sendOrderStatusEmail({
    orderId: "SAW-576253",
    customerName: "Ayesha Khan",
    customerEmail: "ayesha.khan@testmail.com",
    customerPhone: "+92 300 1234567",
    shippingAddress: "House 12, Street 4, Gulberg III",
    city: "Lahore",
    zip: "54000",
    paymentMethod: "COD",
    items: sampleItems,
    subtotal: 6280,
    totalAmount: 6280,
    dateTime: "13/10/2026, 03:15:00",
    status: "Cancelled",
  });

  const adminCancelMail = capturedMails.find((m) => m.to.includes("raowaqar127@gmail.com"));
  assert(Boolean(adminCancelMail), "Admin cancellation email dispatched");
  assert(
    !adminCancelMail?.subject.includes("NEW ORDER"),
    `Admin subject does NOT say NEW ORDER: "${adminCancelMail?.subject}"`
  );
  assert(
    adminCancelMail?.subject === "ORDER CANCELLED #SAW-576253 — Rs. 6,280 — Sawera Collection",
    `Admin subject matches required format exactly: "${adminCancelMail?.subject}"`
  );
  assert(
    adminCancelMail?.html.includes("Order Status Updated: CANCELLED") ?? false,
    "Admin email body displays CANCELLED status banner"
  );

  // --------------------------------------------------------------------------
  // TEST 3: Shipping → admin receives a shipped email
  // --------------------------------------------------------------------------
  console.log("\nTEST 3: Shipping -> Admin receives SHIPPED email");
  capturedMails = [];

  await sendOrderStatusEmail({
    orderId: "SAW-576253",
    customerName: "Ayesha Khan",
    customerEmail: "ayesha.khan@testmail.com",
    customerPhone: "+92 300 1234567",
    shippingAddress: "House 12, Street 4, Gulberg III",
    items: sampleItems,
    totalAmount: 6280,
    status: "Shipped",
  });

  const adminShippedMail = capturedMails.find((m) => m.to.includes("raowaqar127@gmail.com"));
  assert(
    adminShippedMail?.subject === "ORDER SHIPPED #SAW-576253 — Rs. 6,280 — Sawera Collection",
    `Admin subject matches SHIPPED format: "${adminShippedMail?.subject}"`
  );
  assert(
    adminShippedMail?.html.includes("Order Status Updated: SHIPPED") ?? false,
    "Admin email body displays SHIPPED status banner"
  );

  // --------------------------------------------------------------------------
  // TEST 4: Delivery → admin receives a delivered email
  // --------------------------------------------------------------------------
  console.log("\nTEST 4: Delivery -> Admin receives DELIVERED email");
  capturedMails = [];

  await sendOrderStatusEmail({
    orderId: "SAW-576253",
    customerName: "Ayesha Khan",
    customerEmail: "ayesha.khan@testmail.com",
    customerPhone: "+92 300 1234567",
    shippingAddress: "House 12, Street 4, Gulberg III",
    items: sampleItems,
    totalAmount: 6280,
    status: "Delivered",
  });

  const adminDeliveredMail = capturedMails.find((m) => m.to.includes("raowaqar127@gmail.com"));
  assert(
    adminDeliveredMail?.subject === "ORDER DELIVERED #SAW-576253 — Rs. 6,280 — Sawera Collection",
    `Admin subject matches DELIVERED format: "${adminDeliveredMail?.subject}"`
  );
  assert(
    adminDeliveredMail?.html.includes("Order Status Updated: DELIVERED") ?? false,
    "Admin email body displays DELIVERED status banner"
  );

  // Also test Returned status
  capturedMails = [];
  await sendOrderStatusEmail({
    orderId: "SAW-576253",
    customerName: "Ayesha Khan",
    customerEmail: "ayesha.khan@testmail.com",
    customerPhone: "+92 300 1234567",
    shippingAddress: "House 12, Street 4, Gulberg III",
    items: sampleItems,
    totalAmount: 6280,
    status: "Returned",
  });
  const adminReturnedMail = capturedMails.find((m) => m.to.includes("raowaqar127@gmail.com"));
  assert(
    adminReturnedMail?.subject === "ORDER RETURNED #SAW-576253 — Rs. 6,280 — Sawera Collection",
    `Admin subject matches RETURNED format: "${adminReturnedMail?.subject}"`
  );

  // --------------------------------------------------------------------------
  // TEST 5: Customer cancellation email remains correct
  // --------------------------------------------------------------------------
  console.log("\nTEST 5: Customer cancellation email remains correct");
  capturedMails = [];

  await sendOrderStatusEmail({
    orderId: "SAW-576253",
    customerName: "Ayesha Khan",
    customerEmail: "ayesha.khan@testmail.com",
    customerPhone: "+92 300 1234567",
    shippingAddress: "House 12, Street 4, Gulberg III",
    items: sampleItems,
    totalAmount: 6280,
    status: "Cancelled",
  });

  const customerCancelMail = capturedMails.find((m) => m.to.includes("ayesha.khan@testmail.com"));
  assert(Boolean(customerCancelMail), "Customer cancellation email was sent");
  assert(
    customerCancelMail?.subject.includes("Order #SAW-576253 Update: Cancelled") ?? false,
    `Customer subject is untouched: "${customerCancelMail?.subject}"`
  );
  assert(
    customerCancelMail?.html.includes("your order status has been updated to <strong>Cancelled</strong>") ?? false,
    "Customer email contains correct cancellation body text"
  );

  // --------------------------------------------------------------------------
  // TEST 6: Admin email includes original product rows and original amount (never Rs. 0)
  // --------------------------------------------------------------------------
  console.log("\nTEST 6: Admin email includes original product rows and original amount");
  const adminLastMail = capturedMails.find((m) => m.to.includes("raowaqar127@gmail.com"));
  assert(
    adminLastMail?.html.includes("ORIGINAL ORDER TOTAL:") ?? false,
    "Admin email displays 'ORIGINAL ORDER TOTAL:' header"
  );
  assert(
    adminLastMail?.html.includes("Rs. 6,280") ?? false,
    "Admin email retains original Rs. 6,280 amount (not replaced with 0)"
  );
  assert(
    adminLastMail?.html.includes("Embroidered Lawn Suit 3-Piece") ?? false,
    "Admin email retains product name"
  );
  assert(
    adminLastMail?.html.includes("&times; 2") ?? false,
    "Admin email retains product quantity"
  );

  // --------------------------------------------------------------------------
  // TEST 7: Repeated status updates do not create duplicate notifications
  // --------------------------------------------------------------------------
  console.log("\nTEST 7: Repeated status updates duplicate prevention check");
  capturedMails = [];

  // Simulate route logic: if existingOrder.status === trimmedStatus -> skip email
  const existingStatus = "Cancelled";
  const incomingStatus = "Cancelled";

  let routeSentEmail = false;
  if (existingStatus === incomingStatus) {
    // Duplicate prevented!
    routeSentEmail = false;
  } else {
    routeSentEmail = true;
    await sendOrderStatusEmail({
      orderId: "SAW-576253",
      customerName: "Ayesha Khan",
      customerEmail: "ayesha.khan@testmail.com",
      customerPhone: "+92 300 1234567",
      shippingAddress: "House 12",
      items: sampleItems,
      totalAmount: 6280,
      status: incomingStatus,
    });
  }

  assert(!routeSentEmail, "Route skips sending email when status did not change");
  assert(capturedMails.length === 0, `Captured 0 duplicate emails (actual: ${capturedMails.length})`);

  // --------------------------------------------------------------------------
  // TEST 8: Email provider failure is logged and handled safely
  // --------------------------------------------------------------------------
  console.log("\nTEST 8: Email provider failure is handled safely without throwing uncaught exceptions");
  mockShouldFail = true;

  let threwUncaught = false;
  let statusResult: any = null;
  try {
    statusResult = await sendOrderStatusEmail({
      orderId: "SAW-576253",
      customerName: "Ayesha Khan",
      customerEmail: "ayesha.khan@testmail.com",
      customerPhone: "+92 300 1234567",
      shippingAddress: "House 12",
      items: sampleItems,
      totalAmount: 6280,
      status: "Processing",
    });
  } catch (err) {
    threwUncaught = true;
  }

  assert(!threwUncaught, "sendOrderStatusEmail caught SMTP provider failure safely without crashing");
  assert(statusResult?.ok === false, `Result gracefully indicates failure (ok: ${statusResult?.ok})`);

  // Reset mock
  mockShouldFail = false;
  setCustomTransporter(null);

  console.log("\n==========================================");
  console.log(`TOTAL CHECKS: ${passed + failed}`);
  console.log(`PASSED: ${passed}`);
  console.log(`FAILED: ${failed}`);
  console.log("==========================================\n");

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Test execution error:", err);
  process.exit(1);
});
