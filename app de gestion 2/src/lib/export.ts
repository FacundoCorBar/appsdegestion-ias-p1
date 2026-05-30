import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { db } from "./db";

export function exportExcel(rows: Record<string, unknown>[], filename: string, sheet = "Hoja1") {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheet);
  XLSX.writeFile(wb, filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`);
}

export function exportPDF(title: string, head: string[], body: (string | number)[][], filename: string, extra?: string[]) {
  const doc = new jsPDF();
  const business = db.get().settings.businessName;
  doc.setFontSize(16);
  doc.text(business, 14, 16);
  doc.setFontSize(12);
  doc.setTextColor(90);
  doc.text(title, 14, 24);
  doc.setFontSize(9);
  doc.text(`Generado: ${new Date().toLocaleString("es-AR")}`, 14, 30);
  let startY = 36;
  if (extra && extra.length) {
    extra.forEach((line, i) => doc.text(line, 14, 36 + i * 5));
    startY = 36 + extra.length * 5 + 2;
  }
  autoTable(doc, {
    head: [head],
    body,
    startY,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [79, 70, 229] },
  });
  doc.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}

export function readSpreadsheet(file: File): Promise<Record<string, unknown>[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const result = e.target?.result;
        if (file.name.endsWith(".json")) {
          const parsed = JSON.parse(result as string);
          resolve(Array.isArray(parsed) ? parsed : [parsed]);
          return;
        }
        const wb = XLSX.read(result, { type: "binary" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        resolve(XLSX.utils.sheet_to_json(ws, { defval: "" }));
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    if (file.name.endsWith(".json")) reader.readAsText(file);
    else reader.readAsBinaryString(file);
  });
}
