# Contract QA — Conversational Search using RAG

A browser-based application that lets you upload contract documents, ask questions in plain language, and get AI-generated answers with direct citations to the source text. Powered by OpenAI's Responses API and vector store file search.

---

## What It Does

1. **Upload** a contract (PDF, DOCX, or TXT)
2. **Vectorize** — the app creates an OpenAI vector store and attaches your file
3. **Ask** any question about the contract in natural language
4. **Get cited answers** — the AI responds with references to the exact clauses it used

---

## Features

| Feature | Description |
|---|---|
| RAG-powered Q&A | Answers grounded in your document, not hallucinated |
| Clickable citations | Each answer links to the source clause with a text snippet |
| Multi-file upload | Queue and upload multiple contracts at once |
| Document preview | View uploaded PDFs directly in the browser |
| Multi-language support | Ask questions in English, Hindi, Spanish, French, or German |
| Voice input | Speak your question using the microphone button |
| Text-to-speech | Listen to the AI's answer read aloud |
| Sample contracts | Bundled sample files to try immediately without uploading |

---

## Layout

The main page is arranged as a **2×2 grid**:

```
┌─────────────────────┬─────────────────────┐
│   Upload Contract   │  Document Preview   │
├─────────────────────┼─────────────────────┤
│   Ask a Question    │     Citations       │
└─────────────────────┴─────────────────────┘
```

Additional informational pages are accessible via the top navigation bar:
- **User Targeted** — who this tool is built for
- **Features & Problems Solved** — problem/solution breakdown
- **Technical Details** — architecture and API flow
- **User Flow** — step-by-step journey

Navigate using the tab buttons, the **Previous / Next** buttons, or keyboard shortcuts **Alt + ← / →**.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Vanilla HTML, CSS, JavaScript |
| Backend | Python 3 HTTP server |
| AI | OpenAI Responses API (`/v1/responses`) |
| Search | OpenAI `file_search` tool with vector stores |
| File handling | OpenAI Files API (`purpose: assistants`) |

---

## Project Structure

```
.
├── index.html                    # Main UI (all pages)
├── app.js                        # Frontend logic — upload, Q&A, citations, navigation
├── style.css                     # Styling and responsive layout
├── server.py                     # Python HTTP server (port 5000)
├── SampleContract-Shuttle.pdf    # Sample contract for quick testing
└── Indian Contract Law.pdf       # Sample Indian legal context document
```

---

## Getting Started

### Prerequisites

- Python 3.7+
- An [OpenAI API key](https://platform.openai.com/api-keys) with access to the Responses API

### Setup

1. **Clone the repository**
   ```bash
   git clone <repo-url>
   cd contract-qa
   ```

2. **Set your API key**

   - **On Replit**: Add `OPENAI_API_KEY` as a Secret in the Secrets panel
   - **Locally**: Create a `.env` file in the project root:
     ```
     OPENAI_API_KEY=sk-...
     ```

3. **Run the server**
   ```bash
   python server.py
   ```

4. **Open the app**
   Visit `http://localhost:5000` in your browser.

---

## How It Works

```
Browser                          OpenAI API
  │                                  │
  │── POST /v1/vector_stores ────────▶ Create vector store
  │◀─ { id: "vs_..." } ─────────────│
  │                                  │
  │── POST /v1/files ───────────────▶ Upload contract file
  │◀─ { id: "file_..." } ───────────│
  │                                  │
  │── POST /v1/vector_stores/:id/files ▶ Attach file to store
  │◀─ { status: "completed" } ──────│
  │                                  │
  │── POST /v1/responses ───────────▶ Ask question (with file_search tool)
  │◀─ { answer + citations } ───────│
  │                                  │
  │  Render answer + citation links  │
```

The API key is sent directly from the browser to OpenAI — it **never passes through the Python server**.

---

## Using the App

### Step 1 — Upload a Contract
- Enter a name for your vector store (e.g. `Q1 Master Services Agreement`)
- Choose a file or click **Use sample contract** to load the bundled PDF
- Click **Create store + upload** — progress indicators will show each step

### Step 2 — Ask a Question
- Type your question (e.g. *"What are the termination rights?"*)
- Optionally select a language or use voice input
- Click **Ask with citations**

### Step 3 — Read the Answer
- The answer appears in the bottom-left panel
- Citations appear in the bottom-right panel — click any citation to see the exact quoted text

---

## Configuration

The server exposes a `/config` endpoint that safely delivers the API key to the frontend at runtime. Priority order:

1. Replit Secrets / environment variable (`OPENAI_API_KEY`)
2. `.env` file in the project root
3. Manual entry via the in-app overlay

---

## Supported File Types

| Format | Extension |
|---|---|
| PDF | `.pdf` |
| Word Document | `.doc`, `.docx` |
| Plain Text | `.txt` |
| Markdown | `.md` |
| Rich Text | `.rtf` |

---

## License

MIT
