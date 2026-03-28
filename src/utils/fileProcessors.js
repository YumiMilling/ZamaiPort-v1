const ALLOWED_IMAGES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const ALLOWED_DOCS = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
const MAX_IMAGE_SIZE = 4 * 1024 * 1024; // 4MB
const MAX_DOC_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_IMAGE_DIM = 1568; // Claude's recommended max dimension

export function validateFile(file) {
  const allAllowed = [...ALLOWED_IMAGES, ...ALLOWED_DOCS];
  if (!allAllowed.includes(file.type)) {
    return { valid: false, error: `${file.name}: unsupported file type. Use PNG, JPG, GIF, WebP, PDF, or DOCX.` };
  }
  const maxSize = ALLOWED_IMAGES.includes(file.type) ? MAX_IMAGE_SIZE : MAX_DOC_SIZE;
  if (file.size > maxSize) {
    const mb = (maxSize / 1024 / 1024).toFixed(0);
    return { valid: false, error: `${file.name}: file too large (max ${mb}MB).` };
  }
  return { valid: true };
}

function resizeImage(dataUrl, mimeType) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const { width, height } = img;
      if (width <= MAX_IMAGE_DIM && height <= MAX_IMAGE_DIM) {
        // No resize needed, strip the data URL prefix
        resolve(dataUrl.split(',')[1]);
        return;
      }
      const scale = Math.min(MAX_IMAGE_DIM / width, MAX_IMAGE_DIM / height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const resized = canvas.toDataURL(mimeType, 0.85);
      resolve(resized.split(',')[1]);
    };
    img.src = dataUrl;
  });
}

async function processImage(file) {
  const dataUrl = await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });

  const base64 = await resizeImage(dataUrl, file.type);

  return {
    id: crypto.randomUUID(),
    name: file.name,
    fileType: 'image',
    size: file.size,
    preview: dataUrl,
    contentBlock: {
      type: 'image',
      source: { type: 'base64', media_type: file.type, data: base64 },
    },
  };
}

async function processPDF(file) {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).href;

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pages = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const text = textContent.items.map((item) => item.str).join(' ');
    if (text.trim()) pages.push(`--- Page ${i} ---\n${text}`);
  }

  const extracted = pages.join('\n\n') || '(No extractable text found in PDF)';

  return {
    id: crypto.randomUUID(),
    name: file.name,
    fileType: 'document',
    size: file.size,
    preview: null,
    contentBlock: {
      type: 'text',
      text: `[Uploaded PDF: ${file.name}]\n\n${extracted}`,
    },
  };
}

async function processDocx(file) {
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });

  return {
    id: crypto.randomUUID(),
    name: file.name,
    fileType: 'document',
    size: file.size,
    preview: null,
    contentBlock: {
      type: 'text',
      text: `[Uploaded Document: ${file.name}]\n\n${result.value || '(No extractable text found)'}`,
    },
  };
}

export async function processFile(file) {
  if (ALLOWED_IMAGES.includes(file.type)) return processImage(file);
  if (file.type === 'application/pdf') return processPDF(file);
  if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return processDocx(file);
  throw new Error(`Unsupported file type: ${file.type}`);
}
