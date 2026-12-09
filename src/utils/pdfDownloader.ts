import jsPDF from 'jspdf';
import { CollegeNotice } from '../types';
import { downloadFileSafely } from './fileBlobHelper';
import { resolveChunkedUrl } from './firebaseSync';

export function downloadFile(url: string, fileName: string) {
  downloadFileSafely(url, fileName);
}

export async function downloadNoticePdf(
  notice: CollegeNotice,
  collegeName: string = 'সান্তাহার সরকারি কলেজ',
  sourceNote?: string
): Promise<void> {
  // 1. If the notice has uploaded PDF attachments, directly download that uploaded PDF
  if (notice.attachments && notice.attachments.length > 0) {
    const uploadedPdf = notice.attachments.find(
      (att) =>
        att.type === 'pdf' ||
        att.name.toLowerCase().endsWith('.pdf') ||
        att.url.startsWith('data:application/pdf') ||
        (att.url.startsWith('chunked://') && att.url.includes('pdf'))
    );
    if (uploadedPdf && uploadedPdf.url && uploadedPdf.url !== '#') {
      const resolvedUrl = await resolveChunkedUrl(uploadedPdf.url);
      downloadFile(resolvedUrl, uploadedPdf.name || `${notice.title}.pdf`);
      return;
    }

    // 2. If the notice has uploaded image / photo attachment, download the uploaded photo
    const uploadedImage = notice.attachments.find(
      (att) =>
        att.type === 'image' ||
        att.url.startsWith('data:image') ||
        /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(att.name)
    );
    if (uploadedImage && uploadedImage.url && uploadedImage.url !== '#') {
      const resolvedUrl = await resolveChunkedUrl(uploadedImage.url);
      downloadFile(resolvedUrl, uploadedImage.name || `${notice.title}.jpg`);
      return;
    }
  }

  // 3. If notice has direct fileUrl
  if (notice.fileUrl && notice.fileUrl !== '#') {
    const resolvedUrl = await resolveChunkedUrl(notice.fileUrl);
    downloadFile(resolvedUrl, notice.fileName || `${notice.title}.pdf`);
    return;
  }

  // 4. Fallback: Generate a clean minimalist A4 PDF document without fake descriptions
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  pdf.setFontSize(18);
  pdf.setTextColor(14, 42, 32);
  pdf.text(collegeName, 105, 25, { align: 'center' });

  pdf.setFontSize(11);
  pdf.setTextColor(100, 100, 100);
  pdf.text('কলেজ নোটিশ শাখা | সান্তাহার, বগুড়া', 105, 33, { align: 'center' });

  pdf.setDrawColor(14, 42, 32);
  pdf.setLineWidth(0.5);
  pdf.line(20, 38, 190, 38);

  pdf.setFontSize(10);
  pdf.setTextColor(60, 60, 60);
  pdf.text(`তারিখ: ${notice.date}`, 20, 46);
  pdf.text(`ক্যাটাগরি: ${notice.category}`, 190, 46, { align: 'right' });

  pdf.setFontSize(14);
  pdf.setTextColor(14, 42, 32);
  pdf.text(`বিজ্ঞপ্তি: ${notice.title}`, 20, 60, { maxWidth: 170 });

  const fileName = `${(notice.fileName || 'Santahar_College_Notice_' + notice.id).replace(/\.pdf$/i, '')}.pdf`;
  pdf.save(fileName);
}
