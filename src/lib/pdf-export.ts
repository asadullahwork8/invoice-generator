import html2canvas from "html2canvas-pro";
import { jsPDF } from "jspdf";

export async function exportElementToPdf(
  element: HTMLElement,
  fileName: string
): Promise<void> {
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: "#FFFFFF",
    logging: false,
    windowWidth: element.scrollWidth,
    windowHeight: element.scrollHeight,
  });

  const imgData = canvas.toDataURL("image/png", 1.0);
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pageWidthMm = pdf.internal.pageSize.getWidth();
  const pageHeightMm = pdf.internal.pageSize.getHeight();
  const imgHeightMm = (canvas.height * pageWidthMm) / canvas.width;

  let heightLeft = imgHeightMm;
  let positionY = 0;

  pdf.addImage(imgData, "PNG", 0, positionY, pageWidthMm, imgHeightMm, undefined, "FAST");
  heightLeft -= pageHeightMm;

  while (heightLeft > 1) {
    positionY = heightLeft - imgHeightMm;
    pdf.addPage();
    pdf.addImage(imgData, "PNG", 0, positionY, pageWidthMm, imgHeightMm, undefined, "FAST");
    heightLeft -= pageHeightMm;
  }

  const safeName = fileName.replace(/[^a-zA-Z0-9-_]+/g, "-").replace(/^-|-$/g, "");
  pdf.save(`${safeName || "invoice"}.pdf`);
}
