# PrepMentor — AI Interview Feature
## Complete Setup Guide (Zero Errors)

---

## WHAT THIS DOES

A full video-call-style AI mock interview:
- **Live camera** feed (your face)
- **Animated AI avatar** that speaks questions aloud using your browser's TTS
- **Speech-to-text** — speak your answers (or type them)
- **Claude AI evaluation** — scores every answer + gives overall verdict
- Works for 8 technical roles: Backend, Frontend, Data Science, DevOps, ML Engineer, Mobile, Cloud, Security

**Cost: $0** — Uses Anthropic API (free tier available), Web Speech API (browser built-in), no paid services.

---

## PREREQUISITES

Install these before starting:

1. **Python 3.9+** → https://python.org/downloads
2. **Node.js 18+** → https://nodejs.org (LTS version)
3. **Google Chrome** (required for speech recognition)
4. **Anthropic API key** → https://console.anthropic.com (free tier works)

---

## PROJECT STRUCTURE

```
prepmentor/
├── backend/
│   ├── main.py           ← FastAPI server
│   └── requirements.txt  ← Python deps
└── frontend/
    ├── package.json
    ├── public/
    │   └── index.html
    └── src/
        ├── index.js
        ├── App.jsx
        ├── global.css
        └── components/
            ├── InterviewPage.jsx
            └── InterviewPage.css
```

---

## STEP-BY-STEP SETUP

### STEP 1 — Get your Anthropic API Key

1. Go to https://console.anthropic.com
2. Sign up / log in
3. Click **API Keys** in the left sidebar
4. Click **Create Key**, name it "prepmentor", copy the key
5. It looks like: `sk-ant-api03-...`

---

### STEP 2 — Set up the Backend

Open a terminal and run:

```bash
# Navigate to backend folder
cd prepmentor/backend

# Create a virtual environment (recommended)
python -m venv venv

# Activate it:
# On Mac/Linux:
source venv/bin/activate
# On Windows:
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Set your API key (replace YOUR_KEY_HERE with actual key)
# On Mac/Linux:
export ANTHROPIC_API_KEY="sk-ant-api03-YOUR_KEY_HERE"
# On Windows Command Prompt:
set ANTHROPIC_API_KEY=sk-ant-api03-YOUR_KEY_HERE
# On Windows PowerShell:
$env:ANTHROPIC_API_KEY="sk-ant-api03-YOUR_KEY_HERE"

# Start the backend server
uvicorn main:app --reload --port 8000
```

✅ You should see:
```
INFO:     Uvicorn running on http://127.0.0.1:8000
INFO:     Application startup complete.
```

**Keep this terminal open.** The backend must stay running.

---

### STEP 3 — Set up the Frontend

Open a **second terminal** and run:

```bash
# Navigate to frontend folder
cd prepmentor/frontend

# Install Node dependencies (takes 1-2 minutes)
npm install

# Start the React dev server
npm start
```

✅ This will automatically open http://localhost:3000 in your browser.

**Keep this terminal open too.**

---

### STEP 4 — Use the Interview Feature

1. Browser opens at **http://localhost:3000**
2. Select your target role from the dropdown in the nav bar
3. Choose number of questions (3, 5, 8, or 10)
4. Click **Start Interview**
5. **Allow camera and microphone** when Chrome asks
6. The AI avatar will speak the first question
7. Click **🎤 Speak** to answer by voice, OR just type in the text box
8. Click **Next Question** after each answer
9. After all questions → AI evaluates your performance with scores, feedback per question, hire recommendation

---

## TIPS

- **Voices not working?** Chrome speech synthesis needs a moment to load voices. Wait 2 seconds after the page loads before starting.
- **Mic not working?** Make sure Chrome has microphone permission (click 🔒 in address bar → Microphone → Allow)
- **Camera black?** Click "Turn On" button in the candidate panel, allow camera when prompted
- **API error?** Double-check your ANTHROPIC_API_KEY is set in the backend terminal

---

## RUNNING BOTH SERVERS (Quick Reference)

**Terminal 1 — Backend:**
```bash
cd prepmentor/backend
source venv/bin/activate   # (Mac/Linux)
export ANTHROPIC_API_KEY="your-key-here"
uvicorn main:app --reload --port 8000
```

**Terminal 2 — Frontend:**
```bash
cd prepmentor/frontend
npm start
```

Then open: **http://localhost:3000**

---

## ROLES AVAILABLE

| Role | Slug |
|------|------|
| Backend Developer | backend |
| Frontend Developer | frontend |
| Data Scientist | data_science |
| DevOps Engineer | devops |
| ML Engineer | ml_engineer |
| Mobile Developer | mobile |
| Cloud Architect | cloud |
| Security Engineer | security |

---

## ADDING MORE QUESTIONS

Open `backend/main.py`, find the `QUESTION_BANK` dictionary, and add questions to any role's list. Each question is just a string.

---

## TROUBLESHOOTING

**"Backend not running" toast in browser:**
→ Make sure uvicorn is running on port 8000

**"Module not found" on npm start:**
→ Run `npm install` again in the frontend folder

**CORS error in browser console:**
→ Make sure the backend's CORS allows `http://localhost:3000` (already configured in main.py)

**Speech recognition greyed out:**
→ Must use Google Chrome. Firefox/Safari don't support webkitSpeechRecognition.




---------------------------------------------------------------------------------------------------------------------------------------------------------




What was wrong and what's fixed
Bug 1 — 400 Bad Request on /evaluate
The root cause was two things: all answers marked (Skipped) triggered the empty-answers check, AND the AI was sometimes returning JSON wrapped in markdown fences which broke json.loads. Fixed by:

Proper QAPair Pydantic model with typed fields (not loose dict)
Aggressive code fence stripping + JSON boundary extraction with raw[start:end]
Switched to claude-haiku-4-5-20251001 (faster, cheaper, same quality for structured JSON)
Added full logging so you can see exactly what the AI returned if it fails again

Bug 2 — Camera not showing
On Windows Chrome, setting video.srcObject before the element is in the DOM does nothing. Fixed with a useCallback ref that fires the moment the <video> element mounts, and calls .play() explicitly. Also added proper error messages for "permission denied" vs "no camera found".
Bug 3 — Full UI with navigation
The prototype_modified.html is your complete original UI unchanged, with the Interview page replaced by an <iframe src="http://localhost:3000"> with allow="camera;microphone". So you open the HTML file normally, navigate through Dashboard/Roadmap/Quiz/etc as before, and when you click Interview it loads the React interview inside the iframe seamlessly.

Exact steps (replace old files)
Step 1: Copy prototype_modified.html to your Desktop (use this instead of the original)
Step 2: Replace backend/main.py with the new one
Step 3: Replace all 3 frontend files: App.jsx, InterviewPage.jsx, InterviewPage.css
Step 4: Stop the old backend, restart it:
bashcd prepmentor/backend
venv\Scripts\activate
set ANTHROPIC_API_KEY=sk-ant-api03-YOUR_KEY
uvicorn main:app --reload --port 8000
Step 5: Stop old frontend, restart:
bashcd prepmentor/frontend
npm start
Step 6: Open prototype_modified.html in Chrome → click Interview in the nav → it loads the full video-call interview inside the page.