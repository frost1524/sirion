# Contract QA - RAG Application

## Overview
This is a fully functional conversational search application using RAG (Retrieval Augmented Generation) powered by OpenAI's API. Users can upload contract documents (PDF, DOCX, TXT) and ask questions about them with cited answers.

## Purpose
- Upload and vectorize contract documents
- Query documents using natural language
- Get AI-generated answers with citations to source material
- Support for multiple languages (English, Hindi, Spanish, French, German)
- Voice input and text-to-speech features

## Tech Stack
- **Frontend**: Vanilla HTML/CSS/JavaScript
- **Backend**: Python HTTP server (serves static files + config endpoint)
- **AI**: OpenAI Responses API with file_search tool
- **Features**: Vector stores, file uploads, citation tracking, PDF preview

## Project Structure
```
.
├── index.html              # Main UI
├── app.js                  # Frontend logic (file upload, Q&A, citations)
├── style.css               # Styling
├── server.py               # Python HTTP server
├── .env                    # OpenAI API key (not committed)
├── SampleContract-Shuttle.pdf    # Sample contract
└── Indian Contract Law.pdf       # Sample legal context
```

## Recent Changes
- **2025-11-20**: Configured for Replit environment
  - Changed default port from 8000 to 5000 for frontend workflow
  - Added .gitignore for Python
  - Created replit.md documentation
  - Set up workflow for running the server
  - Fixed API key loading to prioritize Replit Secrets over .env file
  - Added required `OpenAI-Beta: assistants=v2` header for vector store API calls
  - **Added multi-page navigation system**:
    - Sticky navigation bar with 5 page tabs
    - Next/Previous button navigation
    - Keyboard shortcuts (Alt+Left/Right arrows)
    - 4 new slide pages documenting users, features, technical details, and user flow
    - Responsive design for mobile and desktop

## How It Works
1. **Create vector store**: POST to OpenAI to create a vector store
2. **Upload file**: Upload contract file to OpenAI (purpose: assistants)
3. **Attach to store**: Link the uploaded file to the vector store
4. **Query**: Use `/v1/responses` with `file_search` tool to ask questions
5. **Display**: Show answers with clickable citations

## Configuration
- The app requires an OpenAI API key
- API key can be provided via:
  1. `.env` file (OPENAI_API_KEY=sk-...)
  2. Browser localStorage (cached)
  3. Manual entry in the UI overlay

## Running Locally
```bash
python server.py
```
Server runs on port 5000 and serves the static frontend files.

## Features
- **Multi-page navigation** with 5 sections:
  - Conversational Search AI (main RAG interface)
  - User Targeted (primary and secondary user personas)
  - Features & Problems Solved (feature overview)
  - Technical Details (architecture and tech stack)
  - User Flow (step-by-step journey)
- Navigation controls: tab buttons, next/previous buttons, keyboard shortcuts (Alt+Arrows)
- Multi-file upload support
- PDF preview in browser
- Citation extraction with quoted snippets
- Multi-language support
- Voice input (speech recognition)
- Text-to-speech for answers
- Sample contract included for testing
