const ALLOWED_IMAGES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const ALLOWED_DOCS = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

// Text-based files — read directly as UTF-8
const TEXT_EXTENSIONS = [
  '.html', '.htm', '.css', '.js', '.jsx', '.ts', '.tsx',
  '.json', '.xml', '.svg', '.csv', '.tsv',
  '.md', '.txt', '.log', '.yml', '.yaml', '.toml',
  '.py', '.rb', '.go', '.rs', '.java', '.c', '.cpp', '.h',
  '.sh', '.bash', '.zsh',
  '.sql', '.graphql', '.gql',
  '.ini', '.cfg', '.conf',
  '.env.example', '.gitignore', '.editorconfig',
];

const MAX_IMAGE_SIZE = 4 * 1024 * 1024;
const MAX_DOC_SIZE = 10 * 1024 * 1024;
const MAX_TEXT_SIZE = 1 * 1024 * 1024; // 1MB for text files
const MAX_IMAGE_DIM = 1568;

function getExtension(name) {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot).toLowerCase() : '';
}

function isTextFile(file) {
  if (TEXT_EXTENSIONS.includes(getExtension(file.name))) return true;
  if (file.type.startsWith('text/')) return true;
  return false;
}

export function validateFile(file) {
  if (ALLOWED_IMAGES.includes(file.type)) {
    if (file.size > MAX_IMAGE_SIZE) return { valid: false, error: `${file.name}: too large (max 4MB for images).` };
    return { valid: true };
  }
  if (ALLOWED_DOCS.includes(file.type)) {
    if (file.size > MAX_DOC_SIZE) return { valid: false, error: `${file.name}: too large (max 10MB).` };
    return { valid: true };
  }
  if (isTextFile(file)) {
    if (file.size > MAX_TEXT_SIZE) return { valid: false, error: `${file.name}: too large (max 1MB for text files).` };
    return { valid: true };
  }
  return { valid: false, error: `${file.name}: unsupported file type.` };
}

function resizeImage(dataUrl, mimeType) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const { width, height } = img;
      if (width <= MAX_IMAGE_DIM && height <= MAX_IMAGE_DIM) {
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

async function processTextFile(file) {
  const text = await file.text();
  const ext = getExtension(file.name).replace('.', '') || 'text';

  return {
    id: crypto.randomUUID(),
    name: file.name,
    fileType: 'document',
    size: file.size,
    preview: null,
    contentBlock: {
      type: 'text',
      text: `[Uploaded File: ${file.name}]\n\n\`\`\`${ext}\n${text}\n\`\`\``,
    },
  };
}

export async function processFile(file) {
  if (ALLOWED_IMAGES.includes(file.type)) return processImage(file);
  if (file.type === 'application/pdf') return processPDF(file);
  if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return processDocx(file);
  if (isTextFile(file)) return processTextFile(file);
  throw new Error(`Unsupported file type: ${file.type}`);
}
