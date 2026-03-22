const path = require('path');
const fs = require('fs');
const express = require('express');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

// Configure OpenAI client if API key is present
let openaiClient = null;
const openaiApiKey = process.env.OPENAI_API_KEY;
const openaiModel = process.env.OPENAI_MODEL || 'gpt-4.1-mini';

if (openaiApiKey) {
  const OpenAI = require('openai');
  openaiClient = new OpenAI({ apiKey: openaiApiKey });
}

// Middleware
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// File upload setup
const upload = multer({
  dest: path.join(__dirname, 'uploads'),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10 MB
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(new Error('Only PDF files are allowed.'));
    }
    cb(null, true);
  }
});

/**
 * Build a prompt for the LLM based on user settings.
 */
function buildSummarizationPrompt(text, options) {
  const { style = 'bullet', length = 'medium' } = options || {};

  const lengthInstruction =
    length === 'short'
      ? 'very brief (3–5 bullet points or short paragraphs)'
      : length === 'long'
      ? 'detailed but still concise (8–12 bullet points or short sections)'
      : 'medium length (5–8 bullet points or short sections)';

  const styleInstruction =
    style === 'outline'
      ? 'Return a structured outline with headings and sub-points suitable for exam revision.'
      : 'Return clear bullet points grouped under short headings, optimized for quick review.';

  return `
You are an expert study coach helping a student prepare from their notes.

TASK:
- Read the notes below.
- Remove repetition and filler.
- Keep all key concepts, definitions, formulas, and examples that help understanding.
- Make the notes clearer and easier to skim.
- Highlight the most important ideas first.

FORMAT:
- Your summary should be ${lengthInstruction}.
- ${styleInstruction}
- Use simple, student-friendly language.

STUDENT NOTES:
""" 
${text}
"""
`;
}

/**
 * Fallback summarizer when no API key is provided.
 * This does not use AI, but gives the user something usable.
 */
function basicFallbackSummarizer(text) {
  const maxChars = 1200;
  const trimmed = text.trim().replace(/\s+/g, ' ');
  if (!trimmed) {
    return 'No content detected in the provided notes.';
  }

  const snippet = trimmed.length > maxChars ? trimmed.slice(0, maxChars) + '…' : trimmed;

  return [
    'AI summarization is not configured yet (no API key found).',
    '',
    'Here is a condensed version of your notes (first part):',
    '',
    snippet
  ].join('\n');
}

/**
 * Call OpenAI (if available) to summarize text.
 */
async function summarizeWithAI(rawText, options) {
  if (!openaiClient) {
    return basicFallbackSummarizer(rawText);
  }

  const prompt = buildSummarizationPrompt(rawText, options);

  const response = await openaiClient.responses.create({
    model: openaiModel,
    input: prompt
  });

  const output = response.output[0]?.content[0]?.text || '';
  return output.trim() || basicFallbackSummarizer(rawText);
}

/**
 * POST /api/summarize-text
 * Body: { text: string, style?: 'bullet' | 'outline', length?: 'short' | 'medium' | 'long' }
 */
app.post('/api/summarize-text', async (req, res) => {
  try {
    const { text, style, length } = req.body || {};

    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Please provide some notes text to summarize.' });
    }

    const summary = await summarizeWithAI(text, { style, length });

    res.json({ summary, sourceType: 'text' });
  } catch (err) {
    console.error('Error summarizing text:', err);
    res.status(500).json({
      error: 'Failed to summarize notes. Please try again.',
      details: process.env.NODE_ENV === 'development' ? String(err) : undefined
    });
  }
});

/**
 * POST /api/summarize-pdf
 * Form-data: file: PDF
 */
app.post('/api/summarize-pdf', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please upload a PDF file.' });
  }

  const filePath = req.file.path;

  try {
    const dataBuffer = fs.readFileSync(filePath);
    const pdfData = await pdfParse(dataBuffer);
    const text = pdfData.text || '';

    if (!text.trim()) {
      return res.status(400).json({ error: 'Could not extract any text from this PDF.' });
    }

    const { style, length } = req.body || {};
    const summary = await summarizeWithAI(text, { style, length });

    res.json({ summary, sourceType: 'pdf', pageCount: pdfData.numpages });
  } catch (err) {
    console.error('Error summarizing PDF:', err);
    res.status(500).json({
      error: 'Failed to process or summarize the PDF. Please try another file.',
      details: process.env.NODE_ENV === 'development' ? String(err) : undefined
    });
  } finally {
    // Clean up uploaded file
    fs.unlink(filePath, () => {});
  }
});

// Fallback route – serve index.html for root
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Study Notes Summarizer running on http://localhost:${PORT}`);
  if (!openaiClient) {
    console.log('No OPENAI_API_KEY configured – using basic fallback summarizer.');
  }
});

