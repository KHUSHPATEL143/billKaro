import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/models/User";
import { Customer } from "@/models/Customer";
import { Product } from "@/models/Product";
import { PricingPlan } from "@/models/PricingPlan";
import { Subscription } from "@/models/Subscription";
import { Invoice } from "@/models/Invoice";
import { Payment } from "@/models/Payment";
import { calculateInvoiceTotals } from "@/lib/billing";
import { hashPassword, requireAuth } from "@/lib/auth";

function monthsAgo(months: number, dayOffset = 0): Date {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  d.setDate(d.getDate() + dayOffset);
  return d;
}

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const reset = req.nextUrl.searchParams.get("reset") === "true";

    const existingUsers = await User.countDocuments();
    if (existingUsers > 0) {
      const auth = await requireAuth(["admin"]);
      if (auth.errorResponse) return auth.errorResponse;
    }

    const existingCount = await Customer.countDocuments();
    if (existingCount > 0 && !reset) {
      return NextResponse.json({
        seeded: false,
        message: "Database already contains data. Pass ?reset=true to re-seed.",
      });
    }

    if (reset) {
      await Promise.all([
        Payment.deleteMany({}),
        Invoice.deleteMany({}),
        Subscription.deleteMany({}),
        PricingPlan.deleteMany({}),
        Product.deleteMany({}),
        Customer.deleteMany({}),
      ]);
    }

    if (existingUsers === 0 || reset) {
      await User.deleteMany({});
      const [adminHash, managerHash, viewerHash] = await Promise.all([
        hashPassword("Admin@123"),
        hashPassword("Manager@123"),
        hashPassword("Viewer@123"),
      ]);
      await User.insertMany([
        {
          name: "Alex Rivera",
          email: "admin@billkaro.io",
          passwordHash: adminHash,
          role: "admin",
        },
        {
          name: "Jordan Patel",
          email: "manager@billkaro.io",
          passwordHash: managerHash,
          role: "manager",
        },
        {
          name: "Taylor Brooks",
          email: "viewer@billkaro.io",
          passwordHash: viewerHash,
          role: "viewer",
        },
      ]);
    }

    const customers = await Customer.insertMany([
      {
        name: "Elena Rostova",
        email: "elena@northstarlabs.io",
        phone: "+1 (415) 890-3321",
        company: "Northstar Labs",
        billingAddress: {
          street: "548 Market St, Suite 410",
          city: "San Francisco",
          state: "CA",
          postalCode: "94104",
          country: "United States",
        },
        notes: "Enterprise annual account, net-15 terms.",
      },
      {
        name: "Marcus Vance",
        email: "marcus@vancedigital.co",
        phone: "+1 (212) 644-1198",
        company: "Vance Digital Studio",
        billingAddress: {
          street: "228 Park Ave S",
          city: "New York",
          state: "NY",
          postalCode: "10003",
          country: "United States",
        },
        notes: "Agency partner using Pro Monthly.",
      },
      {
        name: "Priya Nair",
        email: "priya@kinetixhealth.com",
        phone: "+1 (512) 391-8840",
        company: "Kinetix Health",
        billingAddress: {
          street: "901 Congress Ave",
          city: "Austin",
          state: "TX",
          postalCode: "78701",
          country: "United States",
        },
        notes: "Upgraded from Starter to Growth last cycle.",
      },
      {
        name: "Liam O'Connor",
        email: "liam@cloverfreight.ie",
        phone: "+353 1 654 9021",
        company: "Clover Freight",
        billingAddress: {
          street: "14 St Stephen's Green",
          city: "Dublin",
          state: "Leinster",
          postalCode: "D02 Y006",
          country: "Ireland",
        },
        notes: "Paused during Q3 migration.",
      },
      {
        name: "Sofia Chen",
        email: "sofia@ateliercloud.dev",
        phone: "+1 (206) 774-5102",
        company: "Atelier Cloud",
        billingAddress: {
          street: "1201 Third Ave",
          city: "Seattle",
          state: "WA",
          postalCode: "98101",
          country: "United States",
        },
        notes: "One-time onboarding + recurring API tier.",
      },
    ]);

    const products = await Product.insertMany([
      {
        name: "BillKaro Core",
        description:
          "Automated recurring billing, customer portal, and revenue analytics.",
        category: "SaaS Platform",
        isActive: true,
      },
      {
        name: "Metered API Gateway",
        description:
          "High-throughput webhook and usage metering infrastructure.",
        category: "Infrastructure",
        isActive: true,
      },
      {
        name: "White-Glove Onboarding",
        description:
          "Dedicated migration engineer, schema mapping, and historical import.",
        category: "Professional Services",
        isActive: true,
      },
    ]);

    const plans = await PricingPlan.insertMany([
      {
        productId: products[0]._id,
        name: "Starter Monthly",
        description: "For solo founders and early-stage products.",
        priceCents: 4900,
        currency: "USD",
        interval: "monthly",
        features: [
          "Up to 100 active subscribers",
          "Automated PDF invoices",
          "Basic MRR dashboard",
        ],
        isActive: true,
      },
      {
        productId: products[0]._id,
        name: "Growth Monthly",
        description: "For scaling SaaS teams needing full lifecycle control.",
        priceCents: 14900,
        currency: "USD",
        interval: "monthly",
        features: [
          "Unlimited subscribers",
          "Plan upgrades & downgrades",
          "Tax & discount rules",
          "Priority support",
        ],
        isActive: true,
      },
      {
        productId: products[0]._id,
        name: "Enterprise Yearly",
        description: "Annual commitment with 20% savings and SLA.",
        priceCents: 298800,
        currency: "USD",
        interval: "yearly",
        features: [
          "Everything in Growth",
          "Dedicated account manager",
          "Custom invoice branding",
          "99.99% uptime SLA",
        ],
        isActive: true,
      },
      {
        productId: products[1]._id,
        name: "API Pro Monthly",
        description: "Up to 2M metered events/month with webhook retries.",
        priceCents: 9900,
        currency: "USD",
        interval: "monthly",
        features: [
          "2M events / month",
          "Dead-letter queue",
          "Sub-50ms edge routing",
        ],
        isActive: true,
      },
      {
        productId: products[2]._id,
        name: "Migration Package",
        description: "One-time fixed-scope data & billing migration.",
        priceCents: 75000,
        currency: "USD",
        interval: "one_time",
        features: [
          "CSV & Stripe import",
          "2h live architecture review",
          "30-day hypercare",
        ],
        isActive: true,
      },
    ]);

    const subscriptions = await Subscription.insertMany([
      {
        customerId: customers[0]._id,
        productId: products[0]._id,
        planId: plans[2]._id, // Enterprise Yearly ($2,988/yr -> $249/mo MRR)
        status: "Active",
        startDate: monthsAgo(4),
        nextBillingDate: daysFromNow(18),
        history: [
          {
            action: "Created",
            toPlanName: "Enterprise Yearly",
            note: "Initial annual contract",
            timestamp: monthsAgo(4),
          },
        ],
      },
      {
        customerId: customers[1]._id,
        productId: products[0]._id,
        planId: plans[1]._id, // Growth Monthly ($149/mo)
        status: "Active",
        startDate: monthsAgo(3),
        nextBillingDate: daysFromNow(5),
        history: [
          {
            action: "Created",
            toPlanName: "Growth Monthly",
            note: "Started on Growth tier",
            timestamp: monthsAgo(3),
          },
        ],
      },
      {
        customerId: customers[2]._id,
        productId: products[0]._id,
        planId: plans[1]._id, // Growth Monthly ($149/mo)
        status: "Active",
        startDate: monthsAgo(5),
        nextBillingDate: daysFromNow(9),
        history: [
          {
            action: "Created",
            toPlanName: "Starter Monthly",
            timestamp: monthsAgo(5),
          },
          {
            action: "Upgraded",
            fromPlanName: "Starter Monthly",
            toPlanName: "Growth Monthly",
            note: "Team expanded past 100 subscribers",
            timestamp: monthsAgo(2),
          },
        ],
      },
      {
        customerId: customers[3]._id,
        productId: products[0]._id,
        planId: plans[0]._id, // Starter Monthly
        status: "Paused",
        startDate: monthsAgo(4),
        nextBillingDate: daysFromNow(22),
        pausedAt: monthsAgo(1),
        history: [
          {
            action: "Created",
            toPlanName: "Starter Monthly",
            timestamp: monthsAgo(4),
          },
          {
            action: "Paused",
            note: "Customer requested temporary pause during migration",
            timestamp: monthsAgo(1),
          },
        ],
      },
      {
        customerId: customers[4]._id,
        productId: products[1]._id,
        planId: plans[3]._id, // API Pro Monthly ($99/mo)
        status: "Past Due",
        startDate: monthsAgo(2),
        nextBillingDate: daysFromNow(-3),
        history: [
          {
            action: "Created",
            toPlanName: "API Pro Monthly",
            timestamp: monthsAgo(2),
          },
          {
            action: "Marked Past Due",
            note: "Renewal invoice overdue",
            timestamp: daysFromNow(-1),
          },
        ],
      },
    ]);

    const invSpecs = [
      {
        invoiceNumber: "INV-2026-0001",
        customerId: customers[0]._id,
        subscriptionId: subscriptions[0]._id,
        status: "Paid" as const,
        issueDate: monthsAgo(4),
        dueDate: monthsAgo(4, 14),
        paidAt: monthsAgo(4, 2),
        items: [
          {
            description: "BillKaro Core — Enterprise Yearly",
            quantity: 1,
            unitPriceCents: 298800,
          },
        ],
        discountCents: 0,
        taxRate: 8,
        notes: "Thank you for your annual commitment.",
      },
      {
        invoiceNumber: "INV-2026-0002",
        customerId: customers[1]._id,
        subscriptionId: subscriptions[1]._id,
        status: "Paid" as const,
        issueDate: monthsAgo(3),
        dueDate: monthsAgo(3, 14),
        paidAt: monthsAgo(3, 1),
        items: [
          {
            description: "BillKaro Core — Growth Monthly",
            quantity: 1,
            unitPriceCents: 14900,
          },
        ],
        discountCents: 0,
        taxRate: 8.875,
        notes: "Monthly subscription cycle.",
      },
      {
        invoiceNumber: "INV-2026-0003",
        customerId: customers[4]._id,
        subscriptionId: null,
        status: "Paid" as const,
        issueDate: monthsAgo(2),
        dueDate: monthsAgo(2, 14),
        paidAt: monthsAgo(2, 3),
        items: [
          {
            description: "White-Glove Onboarding — Migration Package",
            quantity: 1,
            unitPriceCents: 75000,
          },
          {
            description: "Metered API Gateway — API Pro Monthly",
            quantity: 1,
            unitPriceCents: 9900,
          },
        ],
        discountCents: 5000,
        taxRate: 10,
        notes: "Includes \$50.00 bundle discount.",
      },
      {
        invoiceNumber: "INV-2026-0004",
        customerId: customers[2]._id,
        subscriptionId: subscriptions[2]._id,
        status: "Paid" as const,
        issueDate: monthsAgo(1),
        dueDate: monthsAgo(1, 14),
        paidAt: monthsAgo(1, 2),
        items: [
          {
            description: "BillKaro Core — Growth Monthly",
            quantity: 1,
            unitPriceCents: 14900,
          },
        ],
        discountCents: 0,
        taxRate: 8.25,
        notes: "Upgraded plan renewal.",
      },
      {
        invoiceNumber: "INV-2026-0005",
        customerId: customers[4]._id,
        subscriptionId: subscriptions[4]._id,
        status: "Overdue" as const,
        issueDate: daysFromNow(-18),
        dueDate: daysFromNow(-3),
        paidAt: null,
        items: [
          {
            description: "Metered API Gateway — API Pro Monthly",
            quantity: 1,
            unitPriceCents: 9900,
          },
        ],
        discountCents: 0,
        taxRate: 10,
        notes: "Payment reminder sent.",
      },
      {
        invoiceNumber: "INV-2026-0006",
        customerId: customers[1]._id,
        subscriptionId: subscriptions[1]._id,
        status: "Pending" as const,
        issueDate: daysFromNow(-2),
        dueDate: daysFromNow(12),
        paidAt: null,
        items: [
          {
            description: "BillKaro Core — Growth Monthly",
            quantity: 1,
            unitPriceCents: 14900,
          },
          {
            description: "Additional Team Seats (x2)",
            quantity: 2,
            unitPriceCents: 2500,
          },
        ],
        discountCents: 0,
        taxRate: 8.875,
        notes: "Upcoming monthly cycle.",
      },
    ];

    const invoiceDocs = invSpecs.map((spec) => {
      const totals = calculateInvoiceTotals(
        spec.items,
        spec.discountCents,
        spec.taxRate
      );
      return {
        invoiceNumber: spec.invoiceNumber,
        customerId: spec.customerId,
        subscriptionId: spec.subscriptionId,
        status: spec.status,
        issueDate: spec.issueDate,
        dueDate: spec.dueDate,
        paidAt: spec.paidAt,
        ...totals,
        notes: spec.notes,
      };
    });

    const invoices = await Invoice.insertMany(invoiceDocs);

    await Payment.insertMany([
      {
        invoiceId: invoices[0]._id,
        customerId: customers[0]._id,
        amountCents: invoices[0].totalCents,
        paymentDate: monthsAgo(4, 2),
        method: "Wire",
        status: "Succeeded",
        reference: "WIRE-90412-NS",
        notes: "Annual enterprise settlement",
      },
      {
        invoiceId: invoices[1]._id,
        customerId: customers[1]._id,
        amountCents: invoices[1].totalCents,
        paymentDate: monthsAgo(3, 1),
        method: "Card (Simulated)",
        status: "Succeeded",
        reference: "SIM-48210-VD",
      },
      {
        invoiceId: invoices[2]._id,
        customerId: customers[4]._id,
        amountCents: invoices[2].totalCents,
        paymentDate: monthsAgo(2, 3),
        method: "Bank Transfer",
        status: "Succeeded",
        reference: "ACH-77120-AC",
      },
      {
        invoiceId: invoices[3]._id,
        customerId: customers[2]._id,
        amountCents: invoices[3].totalCents,
        paymentDate: monthsAgo(1, 2),
        method: "Card (Simulated)",
        status: "Succeeded",
        reference: "SIM-55391-KH",
      },
      {
        invoiceId: invoices[4]._id,
        customerId: customers[4]._id,
        amountCents: invoices[4].totalCents,
        paymentDate: daysFromNow(-2),
        method: "Card (Simulated)",
        status: "Failed",
        reference: "SIM-88102-FAIL",
        notes: "Simulated card decline — awaiting retry",
      },
      {
        invoiceId: invoices[5]._id,
        customerId: customers[1]._id,
        amountCents: invoices[5].totalCents,
        paymentDate: new Date(),
        method: "Bank Transfer",
        status: "Pending",
        reference: "ACH-99310-PEND",
        notes: "Clearing in 1-2 business days",
      },
    ]);

    return NextResponse.json({
      seeded: true,
      counts: {
        customers: customers.length,
        products: products.length,
        plans: plans.length,
        subscriptions: subscriptions.length,
        invoices: invoices.length,
      },
    });
  } catch (error) {
    console.error("Seed error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to seed database",
      },
      { status: 500 }
    );
  }
}
