import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { db } from "@/db/database";
import { money, fmtDateTime, getConfig } from "@/utils/format";

export function generateReceiptPDF(saleId: number) {
  const sale = db.findById("sales", saleId);
  if (!sale) return;
  const items = db.find("sale_items", (i) => i.sale_id === saleId);
  const cfg = getConfig();

  const doc = new jsPDF({ unit: "mm", format: [80, 200] });
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text(cfg.business_name || "Mi Negocio", 40, 8, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  if (cfg.business_address) doc.text(cfg.business_address, 40, 12, { align: "center" });
  if (cfg.business_phone) doc.text(`Tel: ${cfg.business_phone}`, 40, 15, { align: "center" });

  doc.setLineWidth(0.2);
  doc.line(4, 18, 76, 18);

  doc.setFontSize(8);
  doc.text(`Comprobante #${sale.id}`, 4, 23);
  doc.text(fmtDateTime(sale.created_at), 4, 27);
  doc.text(`Cajero: ${sale.username}`, 4, 31);
  if (sale.customer_name) doc.text(`Cliente: ${sale.customer_name}`, 4, 35);

  let y = sale.customer_name ? 40 : 36;
  doc.line(4, y, 76, y);
  y += 4;

  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.text("Producto", 4, y);
  doc.text("Cant", 50, y);
  doc.text("Total", 76, y, { align: "right" });
  y += 3;
  doc.setFont("helvetica", "normal");

  items.forEach((it) => {
    const name = it.product_name.length > 28 ? it.product_name.slice(0, 28) : it.product_name;
    doc.text(name, 4, y);
    doc.text(String(it.qty), 50, y);
    doc.text(money(it.subtotal), 76, y, { align: "right" });
    y += 3.5;
    doc.setTextColor(120);
    doc.text(`  ${money(it.price)} c/u`, 4, y);
    doc.setTextColor(0);
    y += 4;
  });

  doc.line(4, y, 76, y);
  y += 4;
  doc.text("Subtotal:", 4, y);
  doc.text(money(sale.subtotal), 76, y, { align: "right" });
  y += 4;
  if (sale.total_discount > 0) {
    doc.text("Descuento:", 4, y);
    doc.text(`-${money(sale.total_discount)}`, 76, y, { align: "right" });
    y += 4;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("TOTAL:", 4, y);
  doc.text(money(sale.total), 76, y, { align: "right" });
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`Pago: ${sale.payment_method.toUpperCase()}`, 4, y);
  y += 6;

  doc.line(4, y, 76, y);
  y += 4;
  doc.setFontSize(7);
  doc.text(cfg.receipt_footer || "¡Gracias por su compra!", 40, y, { align: "center" });

  doc.save(`comprobante-${sale.id}.pdf`);
}

export function exportTablePDF(title: string, columns: string[], rows: (string | number)[][], filename: string) {
  const doc = new jsPDF();
  const cfg = getConfig();
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(cfg.business_name || "GestionPro", 14, 15);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text(title, 14, 22);
  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text(`Generado: ${new Date().toLocaleString("es-AR")}`, 14, 27);
  doc.setTextColor(0);

  autoTable(doc, {
    startY: 32,
    head: [columns],
    body: rows,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [99, 102, 241] },
  });

  doc.save(`${filename}.pdf`);
}
