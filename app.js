const state = {
  apiKey: null,
  vectorStoreId: null,
  lastFileId: null,
  pendingFiles: [],
  uploadedFiles: [],
  model: "gpt-4.1-mini"
};

const overlay = document.getElementById("api-overlay");
const apiKeyForm = document.getElementById("api-key-form");
const apiKeyInput = document.getElementById("api-key-input");

const uploadForm = document.getElementById("upload-form");
const fileInput = document.getElementById("contract-file");
const storeNameInput = document.getElementById("store-name");
const uploadStatus = document.getElementById("upload-status");
const storeIdEl = document.getElementById("store-id");
const stepCreate = document.getElementById("step-create");
const stepUpload = document.getElementById("step-upload");
const stepAttach = document.getElementById("step-attach");
const sampleButton = document.getElementById("sample-button");
const addMoreButton = document.getElementById("add-more-button");
const sampleSelected = document.getElementById("sample-selected");
const indianButton = document.getElementById("indian-button");
const indianSelected = document.getElementById("indian-selected");
const fileListEl = document.getElementById("file-list");

const questionForm = document.getElementById("question-form");
const questionInput = document.getElementById("question-input");
const questionStatus = document.getElementById("question-status");
const answerCard = document.getElementById("answer-card");
const answerText = document.getElementById("answer-text");
const citationsWrap = document.getElementById("citations");
const modelChip = document.getElementById("model-chip");
const toolChip = document.getElementById("tool-chip");
const docFrame = document.getElementById("doc-frame");
const docTextEl = document.getElementById("doc-text");
const snippetBox = document.getElementById("snippet-box");
const askButton = questionForm.querySelector("button[type='submit']");
const langSelect = document.getElementById("lang-select");
const micButton = document.getElementById("mic-button");
const ttsButton = document.getElementById("tts-button");
const previewSelect = document.getElementById("preview-select");

let docTextRaw = "";
let lastUploadedFile = null;
const snippetCache = new Map();
const pdfCdn = window.__PDFJS_FORCE_CDN__ || "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.1.392";
let sampleFileBlob = null;
let indianLawQueued = false;
let lastAnswerText = "";

renderFileList();
renderPreviewSelector();

apiKeyForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const key = apiKeyInput.value.trim();
  if (!key.startsWith("sk-")) {
    alert("Please paste a valid OpenAI API key (sk-...)");
    return;
  }
  state.apiKey = key;
  try {
    localStorage.setItem("openai_key_cached", key);
  } catch (err) {
    console.warn("Could not cache key:", err);
  }
  overlay.classList.add("hidden");
});

// Auto-load API key: prefer server config (Replit Secrets), fallback to cached.
(async function initApiKey() {
  // First, try to get API key from server (Replit Secrets)
  try {
    const res = await fetch("/config", { method: "GET" });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.apiKey && data.apiKey.startsWith("sk-")) {
        state.apiKey = data.apiKey;
        apiKeyInput.value = data.apiKey;
        overlay.classList.add("hidden");
        try {
          localStorage.setItem("openai_key_cached", data.apiKey);
        } catch (err) {
          console.warn("Could not cache key from config:", err);
        }
        return;
      }
    }
  } catch (err) {
    console.warn("Config key fetch failed:", err);
  }

  // Fallback to cached key if server doesn't provide one
  try {
    const cached = localStorage.getItem("openai_key_cached");
    if (cached && cached.startsWith("sk-")) {
      state.apiKey = cached;
      apiKeyInput.value = cached;
      overlay.classList.add("hidden");
      return;
    }
  } catch (err) {
    console.warn("Could not read cached key:", err);
  }
})();

uploadForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!state.apiKey) {
    alert("Enter your API key first.");
    return;
  }
  const queued = state.pendingFiles.slice();
  if (!queued.length) {
    uploadStatus.textContent = "Please add at least one file (or use sample) before uploading.";
    return;
  }

  resetSteps();
  setStatus(uploadStatus, "Creating vector store...");
  setStepStatus(stepCreate, "in_progress");
  try {
    const storeName = storeNameInput.value.trim() || `Contract Store ${new Date().toISOString()}`;
    const vectorStore = await apiPost("/v1/vector_stores", { name: storeName });
    state.vectorStoreId = vectorStore.id;
    storeIdEl.textContent = vectorStore.id;
    setStepStatus(stepCreate, "completed");

    setStatus(uploadStatus, `Uploading ${queued.length} file(s) to OpenAI...`);
    setStepStatus(stepUpload, "in_progress");
    const fileIds = [];
    const uploadedMeta = [];
    for (const f of queued) {
      const fid = await uploadFile(f);
      fileIds.push(fid);
      uploadedMeta.push({ id: fid, name: f.name });
      state.lastFileId = fid;
    }
    setStepStatus(stepUpload, "completed");

    setStatus(uploadStatus, "Attaching file(s) to vector store...");
    setStepStatus(stepAttach, "in_progress");
    for (const fid of fileIds) {
      await apiPost(`/v1/vector_stores/${state.vectorStoreId}/files`, { file_id: fid });
    }
    setStepStatus(stepAttach, "completed");

    setStatus(uploadStatus, `Ready. Vector store: ${vectorStore.id}, files: ${fileIds.join(", ")}`);
    state.pendingFiles = queued; // keep for preview toggling
    state.uploadedFiles = uploadedMeta;
    renderFileList();
  } catch (err) {
    console.error(err);
    setStatus(uploadStatus, `Failed: ${err.message || err}`, true);
    markErrorSteps();
  }
});

questionForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!state.apiKey) {
    alert("Enter your API key first.");
    return;
  }
  if (!state.vectorStoreId) {
    questionStatus.textContent = "Upload a contract first so we know what to search.";
    return;
  }
  const question = questionInput.value.trim();
  if (!question) {
    questionStatus.textContent = "Type a question about the contract.";
    return;
  }
  const lang = langSelect?.value || "English";
  const fileNames =
    (state.uploadedFiles.length ? state.uploadedFiles : state.pendingFiles).map((f) => f.name).join(", ");
  const lawGuard = indianLawQueued
    ? "\n\nApply Indian law only (Indian Contract Act context). If the question is outside Indian law, say so explicitly."
    : "";
  const perFile = fileNames
    ? `\nYou have these files attached: ${fileNames}. Provide a separate summary for each named file (one section per file) and do not reuse the same file for multiple sections.`
    : "";
  const enrichedQuestion = `${question}\n\nUse the file_search tool.${lawGuard}${perFile}\nRespond in ${lang}. For every factual statement, add a file_citation with a short quoted snippet from the source.`;
  askButton.disabled = true;
  askButton.textContent = "Loading...";
  setStatus(questionStatus, "Thinking with file search...");
  answerCard.classList.add("hidden");
  try {
    const payload = {
      model: state.model,
      input: enrichedQuestion,
      tools: [{ type: "file_search", vector_store_ids: [state.vectorStoreId] }],
      metadata: { app: "contract-qa-demo" },
      temperature: 0
    };

    const resp = await apiPost("/v1/responses", payload);
    const text = extractText(resp);
    const refs = extractReferences(resp, text);

    modelChip.textContent = resp.model || state.model;
    toolChip.textContent = `Tool: file_search (vector_store ${state.vectorStoreId})`;
    answerText.innerHTML = toHtml(text);
    lastAnswerText = text;
    renderCitations(refs);
    answerCard.classList.remove("hidden");
    setStatus(questionStatus, "Answered.");
  } catch (err) {
    console.error(err);
    setStatus(questionStatus, `Failed: ${err.message || err}`, true);
  } finally {
    askButton.disabled = false;
    askButton.textContent = "Ask with citations";
  }
});

function setStatus(el, message, isError = false) {
  el.textContent = message;
  el.style.color = isError ? "var(--danger)" : "var(--muted)";
}

function resetSteps() {
  [stepCreate, stepUpload, stepAttach].forEach((el) => {
    el.classList.remove("in_progress", "completed", "error");
  });
}

function setStepStatus(el, status) {
  el.classList.remove("in_progress", "completed", "error");
  if (status === "in_progress") el.classList.add("in_progress");
  if (status === "completed") el.classList.add("completed");
  if (status === "error") el.classList.add("error");
}

function markErrorSteps() {
  [stepCreate, stepUpload, stepAttach].forEach((el) => {
    if (!el.classList.contains("completed")) {
      el.classList.remove("in_progress");
      el.classList.add("error");
    }
  });
}

async function apiPost(path, body) {
  const res = await fetch(`https://api.openai.com${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${state.apiKey}`,
      "Content-Type": "application/json",
      "OpenAI-Beta": "assistants=v2"
    },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data?.error?.message || res.statusText;
    throw new Error(detail);
  }
  return data;
}

async function uploadFile(file) {
  const form = new FormData();
  form.append("purpose", "assistants");
  form.append("file", file);
  const res = await fetch("https://api.openai.com/v1/files", {
    method: "POST",
    headers: { Authorization: `Bearer ${state.apiKey}` },
    body: form
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data?.error?.message || res.statusText;
    throw new Error(detail);
  }
  return data.id;
}

function extractText(resp) {
  if (resp.output_text) return resp.output_text;
  if (Array.isArray(resp.output)) {
    const texts = [];
    resp.output.forEach((chunk) => {
      const parts = chunk?.content || [];
      parts.forEach((p) => {
        if (p.type === "output_text" && p.text) texts.push(p.text);
        if (typeof p.text === "string" && !p.type) texts.push(p.text);
      });
    });
    if (texts.length) return texts.join("\n\n");
  }
  return JSON.stringify(resp, null, 2);
}

function extractReferences(resp, answerText = "") {
  const refs = [];
  // Prefer annotations in the output content
  if (Array.isArray(resp.output)) {
    resp.output.forEach((chunk) => {
      const content = chunk?.content || [];
      content.forEach((c) => {
        const anns = c.annotations || [];
        anns.forEach((ann) => {
          if (ann.type === "file_citation") {
            let quote = ann.quote;
            if (!quote && typeof ann.start_index === "number" && typeof ann.end_index === "number" && answerText) {
              quote = answerText.slice(ann.start_index, ann.end_index);
            }
            refs.push({
              file_id: ann.file_id,
              filename: ann.filename,
              index: ann.index,
              quote
            });
          }
        });
      });
    });
  }
  if (Array.isArray(resp.references)) {
    resp.references.forEach((r) => {
      refs.push({
        file_id: r.file_id || r.id,
        quote: r.quote || r.content || "",
        filename: r.filename,
        index: r.index
      });
    });
  }
  return refs;
}

function renderCitations(refs) {
  citationsWrap.innerHTML = "";
  if (!refs.length) {
    citationsWrap.innerHTML = '<p class="hint">No explicit citations were returned.</p>';
    snippetBox?.classList.add("hidden");
    return;
  }
  snippetBox?.classList.add("hidden");
  // Keep snippet box after the list by default
  if (snippetBox && citationsWrap.nextSibling !== snippetBox) {
    citationsWrap.parentNode.insertBefore(snippetBox, citationsWrap.nextSibling);
  }
  refs.forEach((ref, idx) => {
    const div = document.createElement("div");
    div.className = "citation";
    const label = ref.filename || ref.file_id || "file";
    const loc = typeof ref.index === "number" ? ` (chunk ${ref.index})` : "";
    const body = ref.quote || "Referenced by the model in this answer.";
    div.innerHTML = `<strong>Source ${idx + 1}</strong><span class="muted">${label}${loc}</span><p>${body}</p>`;
    ref._el = div;
    div.addEventListener("click", () => handleCitationClick(ref));
    citationsWrap.appendChild(div);
  });
}

fileInput.addEventListener("change", () => {
  const files = Array.from(fileInput.files || []);
  if (files.length) {
    addFilesToQueue(files);
    const latest = files[files.length - 1];
    lastUploadedFile = latest;
    renderPreview(latest);
    sampleFileBlob = null;
    sampleSelected?.classList.add("hidden");
  }
  fileInput.value = "";
});

sampleButton?.addEventListener("click", async () => {
  try {
    setStatus(uploadStatus, "Loading sample PDF...");
    const res = await fetch("SampleContract-Shuttle.pdf");
    if (!res.ok) throw new Error("Could not load sample contract.");
    const blob = await res.blob();
    const file = new File([blob], "SampleContract-Shuttle.pdf", { type: blob.type || "application/pdf" });
    addFilesToQueue([file]);
    lastUploadedFile = file;
    renderPreview(file);
    setStatus(uploadStatus, "Sample contract ready. Click create/upload to proceed.");
    if (sampleSelected) {
      sampleSelected.textContent = "Queued: SampleContract-Shuttle.pdf";
      sampleSelected.classList.remove("hidden");
    }
  } catch (err) {
    console.error(err);
    setStatus(uploadStatus, `Failed to load sample: ${err.message || err}`, true);
  }
});

addMoreButton?.addEventListener("click", () => {
  fileInput.click();
});

indianButton?.addEventListener("click", async () => {
  try {
    setStatus(uploadStatus, "Loading Indian Contract Law context...");
    const res = await fetch("Indian Contract Law.pdf");
    if (!res.ok) throw new Error("Could not load Indian law PDF.");
    const blob = await res.blob();
    const file = new File([blob], "Indian Contract Law.pdf", { type: blob.type || "application/pdf" });
    addFilesToQueue([file]);
    indianLawQueued = true;
    lastUploadedFile = file;
    renderPreview(file);
    setStatus(uploadStatus, "Indian Contract Law queued. Click create/upload to proceed.");
    if (indianSelected) {
      indianSelected.textContent = "Queued: Indian Contract Law.pdf";
      indianSelected.classList.remove("hidden");
    }
  } catch (err) {
    console.error(err);
    setStatus(uploadStatus, `Failed to load Indian law PDF: ${err.message || err}`, true);
  }
});

previewSelect?.addEventListener("change", () => {
  const idx = parseInt(previewSelect.value, 10);
  const file = state.pendingFiles[idx];
  if (file) {
    renderPreview(file);
  }
});

function renderPreview(file) {
  const url = URL.createObjectURL(file);
  docFrame.src = url;
  docFrame.title = file.name;
  docTextEl.textContent = "PDF loaded. Ask a question, then click a citation to see the referenced text.";
}

function renderDocText(highlightSnippet) {
  if (!highlightSnippet) {
    docTextEl.textContent = "Click a citation to preview the referenced text.";
    return;
  }
  snippetBox?.classList.remove("hidden");
  docTextEl.innerHTML = escapeHtml(highlightSnippet);
}

function handleCitationClick(ref) {
  const snippet = ref.quote;
  // Move snippet box just after the clicked citation
  if (snippetBox && ref._el) {
    ref._el.insertAdjacentElement("afterend", snippetBox);
  }
  if (snippet) {
    renderDocText(snippet);
  } else {
    renderDocText("Fetching snippet for this citation...");
    fetchCitationSnippet(ref)
      .then((text) => {
        if (text) {
          renderDocText(text);
        } else {
          renderDocText("No snippet available for this citation.");
        }
      })
      .catch((err) => {
        console.error(err);
        renderDocText("Failed to fetch snippet.");
      });
  }
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function toHtml(text) {
  const escaped = escapeHtml(text);
  return escaped.replace(/\n{2,}/g, "</p><p>").replace(/\n/g, "<br>");
}

async function fetchCitationSnippet(ref) {
  const key = `${ref.file_id || "file"}:${ref.index ?? "idx"}`;
  if (snippetCache.has(key)) return snippetCache.get(key);
  const prompt = `Return the verbatim text for chunk ${ref.index ?? "unknown"} from the attached contract. Include 1-2 sentences of the exact source passage. Use the file_search tool.`;
  const payload = {
    model: state.model,
    input: prompt,
    tools: [{ type: "file_search", vector_store_ids: [state.vectorStoreId] }],
    max_output_tokens: 200,
    temperature: 0
  };
  const resp = await apiPost("/v1/responses", payload);
  const snippet = extractText(resp);
  snippetCache.set(key, snippet);
  return snippet;
}

// Speech: text-to-speech for answers
ttsButton?.addEventListener("click", () => {
  if (!lastAnswerText) return;
  speak(lastAnswerText, langSelect?.value || "en-US");
});

// Speech: voice input to fill the question box
micButton?.addEventListener("click", () => {
  startVoiceInput();
});

function speak(text, lang = "en-US") {
  if (!("speechSynthesis" in window)) {
    alert("Text-to-speech not supported in this browser.");
    return;
  }
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = langMap(lang);
  speechSynthesis.cancel();
  speechSynthesis.speak(utter);
}

function langMap(label) {
  const map = {
    English: "en-US",
    Hindi: "hi-IN",
    Spanish: "es-ES",
    French: "fr-FR",
    German: "de-DE"
  };
  return map[label] || label || "en-US";
}

function startVoiceInput() {
  const recog = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!recog) {
    alert("Speech recognition not supported in this browser.");
    return;
  }
  const r = new recog();
  r.lang = langMap(langSelect?.value || "en-US");
  r.interimResults = false;
  r.maxAlternatives = 1;
  r.onresult = (ev) => {
    const transcript = ev.results[0][0].transcript;
    questionInput.value = transcript;
  };
  r.onerror = (ev) => {
    console.error("Speech recognition error", ev);
  };
  r.start();
}

function addFilesToQueue(files) {
  files.forEach((f) => state.pendingFiles.push(f));
  renderFileList();
}

function renderFileList() {
  if (!fileListEl) return;
  fileListEl.innerHTML = "";
  if (!state.pendingFiles.length) {
    fileListEl.innerHTML = '<li class="hint">No files queued.</li>';
    return;
  }
  state.pendingFiles.forEach((f, idx) => {
    const li = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = `${idx + 1}. ${f.name} (${Math.round(f.size / 1024)} KB)`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "remove-btn";
    btn.textContent = "Remove";
    btn.addEventListener("click", () => {
      state.pendingFiles.splice(idx, 1);
      if (previewSelect && Number(previewSelect.value) === idx) {
        const nextIdx = Math.max(0, Math.min(idx, state.pendingFiles.length - 1));
        const nextFile = state.pendingFiles[nextIdx];
        if (nextFile) {
          renderPreview(nextFile);
          previewSelect.value = String(nextIdx);
        } else {
          docFrame.src = "";
          docFrame.title = "";
          docTextEl.textContent = "No file selected.";
        }
      }
      renderFileList();
      renderPreviewSelector();
    });
    li.append(label, btn);
    fileListEl.appendChild(li);
  });
  renderPreviewSelector();
  // default preview to the last added file
  const last = state.pendingFiles[state.pendingFiles.length - 1];
  if (last) {
    renderPreview(last);
    if (previewSelect) {
      previewSelect.value = String(state.pendingFiles.length - 1);
    }
  }
}

function renderPreviewSelector() {
  if (!previewSelect) return;
  previewSelect.innerHTML = "";
  if (!state.pendingFiles.length) {
    const opt = document.createElement("option");
    opt.textContent = "No files loaded";
    opt.disabled = true;
    opt.selected = true;
    previewSelect.appendChild(opt);
    return;
  }
  state.pendingFiles.forEach((f, idx) => {
    const opt = document.createElement("option");
    opt.value = String(idx);
    opt.textContent = f.name;
    previewSelect.appendChild(opt);
  });
}

// Multi-page navigation system - Initialize after DOM is ready
document.addEventListener("DOMContentLoaded", function() {
  const pages = ["conversational-search", "user-targeted", "features", "technical", "user-flow"];
  let currentPageIndex = 0;

  function switchToPage(pageId) {
    // Hide all pages
    document.querySelectorAll(".page-container").forEach((page) => {
      page.classList.remove("active");
    });

    // Show selected page
    const targetPage = document.getElementById(pageId);
    if (targetPage) {
      targetPage.classList.add("active");
      currentPageIndex = parseInt(targetPage.dataset.pageIndex, 10);
    }

    // Update nav tabs
    document.querySelectorAll(".nav-tab").forEach((tab) => {
      tab.classList.remove("active");
      if (tab.dataset.page === pageId) {
        tab.classList.add("active");
      }
    });

    // Update prev/next button states
    updateNavButtons();

    // Scroll to top
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateNavButtons() {
    const prevBtn = document.getElementById("prev-page");
    const nextBtn = document.getElementById("next-page");

    if (prevBtn) {
      prevBtn.disabled = currentPageIndex === 0;
    }

    if (nextBtn) {
      nextBtn.disabled = currentPageIndex === pages.length - 1;
    }
  }

  // Tab click handlers
  document.querySelectorAll(".nav-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const pageId = tab.dataset.page;
      switchToPage(pageId);
    });
  });

  // Prev/Next button handlers
  const prevBtn = document.getElementById("prev-page");
  const nextBtn = document.getElementById("next-page");

  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      if (currentPageIndex > 0) {
        switchToPage(pages[currentPageIndex - 1]);
      }
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      if (currentPageIndex < pages.length - 1) {
        switchToPage(pages[currentPageIndex + 1]);
      }
    });
  }

  // Keyboard navigation (optional enhancement)
  document.addEventListener("keydown", (e) => {
    // Alt/Option + Left Arrow = Previous page
    if (e.altKey && e.key === "ArrowLeft" && currentPageIndex > 0) {
      e.preventDefault();
      switchToPage(pages[currentPageIndex - 1]);
    }
    // Alt/Option + Right Arrow = Next page
    if (e.altKey && e.key === "ArrowRight" && currentPageIndex < pages.length - 1) {
      e.preventDefault();
      switchToPage(pages[currentPageIndex + 1]);
    }
  });

  // Initialize: sync with the initially active page and update button states
  const activePage = document.querySelector(".page-container.active");
  if (activePage) {
    currentPageIndex = parseInt(activePage.dataset.pageIndex, 10);
  }
  updateNavButtons();
});
