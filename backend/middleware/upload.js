const multer = require('multer');
const sharp = require('sharp');
const { execFile } = require('child_process');
const os = require('os');
const path = require('path');
const fs = require('fs');

// Store file in memory — never write to disk (Render filesystem is ephemeral)
const storage = multer.memoryStorage();

const ALLOWED_MIME = new Set([
  'application/pdf',
  'application/vnd.ms-powerpoint',                                                    // .ppt
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',        // .pptx
  'text/markdown',                                                                     // .md
  'text/plain',                                                                        // .md (some browsers report this)
]);

// Image MIME types accepted for profile photo uploads
const IMAGE_MIME = new Set([
  'image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif',
  'image/avif', 'image/heic', 'image/heif',
]);

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB hard cap
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype) || IMAGE_MIME.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, PPT, PPTX, Markdown (.md), or image files are allowed'));
    }
  },
});

/**
 * compressFile — Express middleware that compresses the uploaded buffer in-place.
 * Images  → sharp → WebP quality 80, max 1200px wide (withoutEnlargement)
 * PDFs    → Ghostscript /screen preset (falls back to original if gs not found)
 * Non-fatal: any compression error is caught and the original buffer is used.
 */
async function compressFile(req, res, next) {
  if (!req.file) return next();

  const originalSize = req.file.buffer.length;

  try {
    if (req.file.mimetype.startsWith('image/')) {
      // Compress image with sharp: max 1200px wide, WebP quality 80
      const compressed = await sharp(req.file.buffer)
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
      req.file.buffer = compressed;
      req.file.mimetype = 'image/webp';
      req.file.originalname = req.file.originalname.replace(/\.[^.]+$/, '.webp');
      console.log(`[Compression] Image: ${originalSize} → ${compressed.length} bytes`);
    } else if (req.file.mimetype === 'application/pdf') {
      // Try ghostscript PDF compression
      const tmpIn  = path.join(os.tmpdir(), `cc_in_${Date.now()}.pdf`);
      const tmpOut = path.join(os.tmpdir(), `cc_out_${Date.now()}.pdf`);
      await fs.promises.writeFile(tmpIn, req.file.buffer);

      await new Promise((resolve, reject) => {
        execFile('gs', [
          '-dBATCH', '-dNOPAUSE', '-sDEVICE=pdfwrite',
          '-dPDFSETTINGS=/screen', '-dCompatibilityLevel=1.4',
          `-sOutputFile=${tmpOut}`, tmpIn,
        ], { timeout: 30000 }, (err) => {
          if (err) reject(err); else resolve();
        });
      });

      const compressed = await fs.promises.readFile(tmpOut);
      req.file.buffer = compressed;
      console.log(`[Compression] PDF: ${originalSize} → ${compressed.length} bytes`);

      // Cleanup temp files
      await Promise.all([
        fs.promises.unlink(tmpIn).catch(() => {}),
        fs.promises.unlink(tmpOut).catch(() => {}),
      ]);
    }
  } catch (err) {
    // Non-fatal: use original buffer if compression fails
    console.warn(`[Compression] Failed (using original): ${err.message}`);
  }

  next();
}

module.exports = upload;
module.exports.compressFile = compressFile;
