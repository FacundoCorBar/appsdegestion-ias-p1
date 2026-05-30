import * as XLSX from "xlsx";

export function exportToExcel(rows: any[], filename: string, sheetName = "Datos") {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export function parseFile(file: File): Promise<{ rows: any[]; columns: string[] }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      try {
        const name = file.name.toLowerCase();
        if (name.endsWith(".json")) {
          const text = reader.result as string;
          const data = JSON.parse(text);
          const arr = Array.isArray(data) ? data : [data];
          const cols = arr.length > 0 ? Object.keys(arr[0]) : [];
          resolve({ rows: arr, columns: cols });
          return;
        }
        const buf = reader.result as ArrayBuffer;
        const wb = XLSX.read(buf, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows: any[] = XLSX.utils.sheet_to_json(ws, { defval: "" });
        const cols = rows.length > 0 ? Object.keys(rows[0]) : [];
        resolve({ rows, columns: cols });
      } catch (e) {
        reject(e);
      }
    };
    if (file.name.toLowerCase().endsWith(".json")) {
      reader.readAsText(file);
    } else {
      reader.readAsArrayBuffer(file);
    }
  });
}
