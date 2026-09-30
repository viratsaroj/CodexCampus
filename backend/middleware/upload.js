const multer = require('multer');

// Store file in memory — never write to disk (Render filesystem is ephemeral)
const storage = multer.memoryStorage();

const ALLOWED_MIME = new Set([
  'application/pdf',
  'application/vnd.ms-powerpoint',                                                    // .ppt
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',        // .pptx
  'text/markdown',                                                                     // .md
  'text/plain',                                                                        // .md (some browsers report this)
]);

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB hard cap
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, PPT, PPTX, or Markdown (.md) files are allowed'));
    }
  },
});

module.exports = upload;
