import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCents, formatDate } from "@/lib/format";

export interface PdfInvoiceData {
  invoiceNumber: string;
  status: string;
  issueDate: string;
  dueDate: string;
  subtotalCents: number;
  discountCents: number;
  taxRate: number;
  taxCents: number;
  totalCents: number;
  notes?: string;
  customer: {
    name: string;
    email: string;
    phone?: string;
    company?: string;
    billingAddress?: {
      street?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
    };
  };
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPriceCents: number;
    amountCents: number;
  }>;
}

/**
 * Generates and downloads a formatted PDF invoice using jsPDF + autoTable.
 */
export function downloadInvoicePdf(invoice: PdfInvoiceData) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header brand block
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  doc.text("BillKaro", 40, 52);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("Billing & Subscription Management", 40, 68);

  // Invoice title & number on right
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(15, 23, 42);
  doc.text("INVOICE", pageWidth - 40, 52, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(invoice.invoiceNumber, pageWidth - 40, 68, { align: "right" });
  doc.text(`Status: ${invoice.status}`, pageWidth - 40, 83, { align: "right" });

  // Divider
  doc.setDrawColor(226, 232, 240);
  doc.line(40, 100, pageWidth - 40, 100);

  // Bill To
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("BILL TO", 40, 124);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  let y = 140;
  doc.text(invoice.customer?.name || "Customer", 40, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  if (invoice.customer?.company) {
    y += 14;
    doc.text(invoice.customer.company, 40, y);
  }
  if (invoice.customer?.email) {
    y += 14;
    doc.text(invoice.customer.email, 40, y);
  }
  const addr = invoice.customer?.billingAddress;
  if (addr?.street) {
    y += 14;
    doc.text(addr.street, 40, y);
    y += 14;
    const cityLine = [addr.city, addr.state, addr.postalCode]
      .filter(Boolean)
      .join(", ");
    if (cityLine) doc.text(cityLine, 40, y);
    if (addr.country) {
      y += 14;
      doc.text(addr.country, 40, y);
    }
  }

  // Dates on right
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("ISSUE DATE", pageWidth - 150, 124);
  doc.text("DUE DATE", pageWidth - 150, 160);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(formatDate(invoice.issueDate), pageWidth - 150, 139);
  doc.text(formatDate(invoice.dueDate), pageWidth - 150, 175);

  const tableStartY = Math.max(y + 28, 210);

  autoTable(doc, {
    startY: tableStartY,
    head: [["Description", "Qty", "Unit Price", "Amount"]],
    body: invoice.lineItems.map((item) => [
      item.description,
      String(item.quantity),
      formatCents(item.unitPriceCents),
      formatCents(item.amountCents),
    ]),
    theme: "striped",
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 9,
    },
    styles: {
      fontSize: 9.5,
      cellPadding: 8,
      textColor: [30, 41, 59],
    },
    columnStyles: {
      1: { halign: "right", cellWidth: 50 },
      2: { halign: "right", cellWidth: 90 },
      3: { halign: "right", cellWidth: 90 },
    },
    margin: { left: 40, right: 40 },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? tableStartY + 80;

  const summaryX = pageWidth - 210;
  let sy = finalY + 24;

  const drawSummaryRow = (label: string, value: string, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(bold ? 11 : 10);
    doc.setTextColor(bold ? 15 : 71, bold ? 23 : 85, bold ? 42 : 105);
    doc.text(label, summaryX, sy);
    doc.text(value, pageWidth - 40, sy, { align: "right" });
    sy += 18;
  };

  drawSummaryRow("Subtotal", formatCents(invoice.subtotalCents));
  if (invoice.discountCents > 0) {
    drawSummaryRow("Discount", `-${formatCents(invoice.discountCents)}`);
  }
  if (invoice.taxCents > 0) {
    drawSummaryRow(`Tax (${invoice.taxRate}%)`, formatCents(invoice.taxCents));
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(summaryX, sy - 8, pageWidth - 40, sy - 8);
  sy += 4;
  drawSummaryRow("Total", formatCents(invoice.totalCents), true);

  if (invoice.notes) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text("NOTES", 40, sy + 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(invoice.notes, 40, sy + 27, { maxWidth: pageWidth - 80 });
  }

  doc.save(`${invoice.invoiceNumber}.pdf`);
}
