## Study Notes Summarizer

This is a small web app with an AI agent that helps students study more efficiently by turning long, messy notes into brief, structured summaries.

You can either:

- **Paste / type** your notes directly, or
- **Upload a PDF** file (lecture slides, handouts, textbook chapters)

The app then generates **concise, organized summaries** with bullet points or outlines, tailored for revision.

---

### 1. Features

- **Text notes**: Paste or type notes and get a compact, cleaned-up summary.
- **PDF notes**: Upload a PDF (up to 10 MB); the app extracts the text and summarizes it.
- **Configurable output**:
  - Summary length: **Short / Medium / Detailed**
  - Structure: **Bulleted list** or **Outline with headings**
- **Student-friendly design**:
  - Modern, distraction-free UI
  - Clear separation between input and summarized output
  - Works locally on your machine

If no AI API key is configured, the backend falls back to a simple, local text truncation mode so you still see a condensed version of your notes.

---

### 2. Folder layout

At the root of your project:

- `server.js` – Node/Express backend (file upload, PDF extraction, AI calls)
- `study-notes-summarizer-package.json` – Dependencies and scripts for this app
- `public/`
  - `index.html` – Main UI
  - `style.css` – Styling
  - `app.js` – Frontend logic

This app is independent from your existing Pomodoro timer files.

---

### 3. Setup

1. Make sure you have **Node.js** (v18+ recommended) installed.
2. Open a terminal in your project folder:

```bash
cd "c:\Users\Shriraj\Desktop\Cursor Projects"
npm install --prefix . --package-lock-only=false --ignore-scripts=false --foreground-scripts=false --loglevel=error --silent
```

If your npm version does not like the flags above, you can simply run:

```bash
cd "c:\Users\Shriraj\Desktop\Cursor Projects"
npm install
```

This will install the server dependencies defined in `study-notes-summarizer-package.json`.

> If you prefer, you can rename `study-notes-summarizer-package.json` to `package.json` before running `npm install` so this app is the main Node project in this folder.

---

### 4. Configure AI (optional but recommended)

To use real AI summaries instead of the basic fallback:

1. Create a file named `.env` in the project root (`c:\Users\Shriraj\Desktop\Cursor Projects`).
2. Add your OpenAI API key:

```bash
OPENAI_API_KEY=sk-YOUR-KEY-HERE
OPENAI_MODEL=gpt-4.1-mini
```

- `OPENAI_API_KEY` – your API key from OpenAI (keep this secret, do not commit it).
- `OPENAI_MODEL` – optional; defaults to `gpt-4.1-mini` if omitted.

If `OPENAI_API_KEY` is **not** set, the server will:

- Log a message that it is using the basic fallback summarizer.
- Return a trimmed, condensed snippet of your notes instead of a true AI-generated summary.

---

### 5. Run the app

From the project root:

```bash
cd "c:\Users\Shriraj\Desktop\Cursor Projects"
node server.js
```

or, if you renamed the package file and set up scripts:

```bash
npm start
```

Then open this URL in your browser:

```text
http://localhost:4000
```

You’ll see the **Study Notes Summarizer** UI with:

- A **text** tab for typing/pasting notes
- A **PDF** tab for upload
- Options to choose summary **length** and **structure**
- A right-hand panel showing the AI-generated summary

---

### 6. How to use it effectively

- Paste a single lecture’s notes or one chapter at a time for best results.
- Use **Short** summaries for quick revision sessions.
- Use **Medium / Detailed** summaries when preparing for exams and you need more coverage.
- Start with **Bulleted lists**; switch to **Outline** when you want a more hierarchical structure of topics.

You can always edit the AI-generated summary afterwards, highlighting, adding, or removing details to match your learning style.

---

### 7. Where to customize

- **Change prompt / behavior**: edit the prompt inside `buildSummarizationPrompt` in `server.js`.
- **Change UI look & feel**: adjust colors, spacing, or layout in `public/style.css`.
- **Add export features** (e.g., download as PDF/Markdown): extend `public/app.js` and add new buttons and endpoints.

This gives you a solid starting point to grow into a full study assistant tailored to your workflow.

