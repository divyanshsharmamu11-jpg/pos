import React from "react";
import { jsPDF } from "jspdf";


const loadLogoDataUrl = () => new Promise((resolve) => {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    try {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth || 240;
      c.height = img.naturalHeight || 80;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0);
      resolve({ dataUrl: c.toDataURL("image/png"), w: c.width, h: c.height });
    } catch { resolve(null); }
  };
  img.onerror = () => resolve(null);
  img.src = "/brandcart-logo.png";
});

export default function ReceiptPrint({ invoice, onClose }) {
  if (!invoice) return null;

  const STORE_NAME = "Brand Cart";
  const STORE_ADDR = "Store Address Line 1";
  const STORE_GST  = "08AABCT1234F1Z5";
  const STORE_PH   = "+91 98765 43210";

  const buildInvoicePDF = () => {
    const height = Math.max(150, 105 + invoice.items.length * 12);
    const doc = new jsPDF({ unit: "mm", format: [80, height] });
    let y = 8;

    doc.setFont("courier", "bold");
    doc.setFontSize(11);
    doc.text(STORE_NAME, 40, y, { align: "center" }); y += 4.5;

    doc.setFont("courier", "normal");
    doc.setFontSize(8);
    doc.text(STORE_ADDR, 40, y, { align: "center" }); y += 4;
    doc.text("GSTIN: " + STORE_GST, 40, y, { align: "center" }); y += 4;
    doc.text("Ph: " + STORE_PH, 40, y, { align: "center" }); y += 4;
    doc.text("------------------------------------------", 40, y, { align: "center" }); y += 4.5;

    doc.setFont("courier", "bold");
    doc.text("Bill No: " + invoice.invoiceNumber, 4, y); y += 4;
    doc.text("Return Ref: " + invoice.invoiceNumber.replace(/^INV-/, "CN-"), 4, y); y += 4;
    doc.setFont("courier", "normal");
    doc.text("Date: " + new Date(invoice.createdAt).toLocaleString("en-IN"), 4, y); y += 4;
    if (invoice.customer) {
      doc.text("Cust: " + (invoice.customer.name || "Customer") + " (" + invoice.customer.phone + ")", 4, y);
      y += 4;
    }
    doc.text("------------------------------------------", 40, y, { align: "center" }); y += 4;

    doc.setFont("courier", "bold");
    doc.text("Item (Size)", 4, y);
    doc.text("Qty", 48, y, { align: "right" });
    doc.text("Amt", 76, y, { align: "right" }); y += 4;
    doc.setFont("courier", "normal");

    invoice.items.forEach((item) => {
      const label = (item.variant.product.name + " (" + item.variant.size + ")").slice(0, 24);
      doc.text(label, 4, y);
      doc.text(String(item.quantity), 48, y, { align: "right" });
      doc.text("Rs." + item.totalAmount.toFixed(2), 76, y, { align: "right" });
      y += 3.5;
      doc.setFontSize(7);
      doc.text("HSN:" + item.variant.product.hsnCode + " | GST:" + item.gstRate + "% | Rate:" + item.unitPrice, 4, y);
      doc.setFontSize(8);
      y += 4.5;
    });

    doc.text("------------------------------------------", 40, y, { align: "center" }); y += 4;
    doc.text("Taxable Value:", 4, y); doc.text("Rs." + invoice.subtotal.toFixed(2), 76, y, { align: "right" }); y += 4;
    doc.text("CGST:", 4, y); doc.text("Rs." + invoice.cgstTotal.toFixed(2), 76, y, { align: "right" }); y += 4;
    doc.text("SGST:", 4, y); doc.text("Rs." + invoice.sgstTotal.toFixed(2), 76, y, { align: "right" }); y += 4;
    if (invoice.discountAmount > 0) {
      doc.text("Discount/Credit:", 4, y);
      doc.text("-Rs." + invoice.discountAmount.toFixed(2), 76, y, { align: "right" });
      y += 4;
    }
    doc.setFont("courier", "bold");
    doc.setFontSize(10);
    doc.text("GRAND TOTAL:", 4, y); doc.text("Rs." + invoice.grandTotal.toFixed(2), 76, y, { align: "right" }); y += 4.5;

    doc.setFont("courier", "normal");
    doc.setFontSize(7.5);
    doc.text("Paid via: " + invoice.paymentMode, 76, y, { align: "right" }); y += 5;
    doc.text("------------------------------------------", 40, y, { align: "center" }); y += 4;
    doc.text("Exchange within 7 days with tag & bill.", 40, y, { align: "center" }); y += 4;
    doc.setFont("courier", "bold");
    doc.text("Thank You! Visit Again.", 40, y, { align: "center" });

    return doc;
  };

  const downloadPDFOnly = async () => {
    const doc = buildInvoicePDF();
    try { const logo = await loadLogoDataUrl(); if (logo && typeof doc.addImage === "function") { const pdfW = 28; const pdfH = Math.min(14, (pdfW * logo.h) / Math.max(1, logo.w)); doc.addImage(logo.dataUrl, "PNG", 26, 4, pdfW, pdfH); } } catch {}
    doc.save(invoice.invoiceNumber + ".pdf");
  };

  const sendPDFOnWhatsApp = () => {
    let rawPhone = invoice.customer?.phone || window.prompt("Enter customer 10-digit WhatsApp mobile number:", "") || "";
    let digits = rawPhone.replace(/\D/g, "");
    if (digits.length === 10) digits = "91" + digits;
    if (digits.length < 10) return alert("Please enter a valid 10-digit mobile number.");

    const doc = buildInvoicePDF();
    doc.save(invoice.invoiceNumber + ".pdf");

    const msg =
      "Hello" +
      (invoice.customer?.name ? " " + invoice.customer.name : "") +
      ", thank you for shopping at *" +
      STORE_NAME +
      "*! Please find your Tax Invoice PDF (*" +
      invoice.invoiceNumber +
      "* — Total: Rs." +
      invoice.grandTotal.toFixed(2) +
      ") attached.";

    const url = "https://wa.me/" + digits + "?text=" + encodeURIComponent(msg);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-white p-6 rounded-lg shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-4 no-print">
          <h3 className="font-bold text-lg">Invoice Ready</h3>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={sendPDFOnWhatsApp}
              className="bg-emerald-600 text-white px-4 py-2 rounded font-semibold hover:bg-emerald-700"
            >
              Send PDF on WhatsApp
            </button>
            <button
              onClick={downloadPDFOnly}
              className="bg-gray-800 text-white px-3 py-2 rounded font-semibold hover:bg-gray-900"
            >
              Download PDF
            </button>
            <button
              onClick={() => window.print()}
              className="bg-blue-600 text-white px-4 py-2 rounded font-semibold hover:bg-blue-700"
            >
              Print Receipt (Cmd+P)
            </button>
            <button
              onClick={onClose}
              className="bg-gray-200 px-3 py-2 rounded hover:bg-gray-300"
            >
              Close
            </button>
          </div>
        </div>
        <div id="printable-area" className="thermal-receipt mx-auto border border-gray-200">
          <div className="text-center border-b border-dashed border-black pb-2 mb-2">
<div className="flex justify-center mb-1.5"><img src="/brandcart-logo.png" alt="BrandCart" className="h-10 w-auto object-contain" onError={(e)=>{e.currentTarget.style.display="none"}} /></div>
            <div className="font-bold text-base">{STORE_NAME}</div>
            <div>{STORE_ADDR}</div>
            <div>GSTIN: {STORE_GST}</div>
            <div>Ph: {STORE_PH}</div>
          </div>
          <div className="text-[11px] mb-2">
            <div>Bill No: <strong>{invoice.invoiceNumber}</strong></div>
            <div>Return Ref: <strong>{invoice.invoiceNumber.replace(/^INV-/, "CN-")}</strong></div>
            <div>Date: {new Date(invoice.createdAt).toLocaleString("en-IN")}</div>
            {invoice.customer && (
              <div>Cust: {invoice.customer.name} ({invoice.customer.phone})</div>
            )}
          </div>
          <table className="w-full text-[11px] border-t border-b border-dashed border-black py-1">
            <thead>
              <tr className="border-b border-black text-left">
                <th>Item / Size</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Rate</th>
                <th className="text-right">Amt</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-1 pr-1">
                    {item.variant.product.name} ({item.variant.size})
                    <div className="text-[9px]">
                      HSN:{item.variant.product.hsnCode} | GST:{item.gstRate}%
                    </div>
                  </td>
                  <td className="text-right align-top py-1">{item.quantity}</td>
                  <td className="text-right align-top py-1">{item.unitPrice}</td>
                  <td className="text-right align-top py-1">{item.totalAmount.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-2 text-[11px] space-y-1">
            <div className="flex justify-between"><span>Taxable Value:</span><span>₹{invoice.subtotal.toFixed(2)}</span></div>
            <div className="flex justify-between"><span>CGST:</span><span>₹{invoice.cgstTotal.toFixed(2)}</span></div>
            <div className="flex justify-between"><span>SGST:</span><span>₹{invoice.sgstTotal.toFixed(2)}</span></div>
            {invoice.discountAmount > 0 && (
              <div className="flex justify-between font-semibold">
                <span>Discount / Credit:</span>
                <span>-₹{invoice.discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold text-sm border-t border-black pt-1">
              <span>GRAND TOTAL:</span>
              <span>₹{invoice.grandTotal.toFixed(2)}</span>
            </div>
            <div className="text-right text-[10px]">Paid via: {invoice.paymentMode}</div>
          </div>
          <div className="text-center border-t border-dashed border-black mt-3 pt-2 text-[10px]">
            <div>Exchange within 7 days with original tag & bill.</div>
            <div className="font-bold mt-1">Thank You! Visit Again.</div>
          </div>
        </div>
      </div>
    </div>
  );
}