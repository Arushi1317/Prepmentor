import React, { useState, useEffect, useRef, useCallback } from 'react';
import './InterviewPage.css';

const API = 'http://localhost:8000';

// ── AI Avatar ──────────────────────────────────────────────────────────────
function AvatarFace({ speaking, listening }) {
  return (
    <svg viewBox="0 0 120 120" width="100%" height="100%">
      <defs>
        <radialGradient id="avatarBg" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#2a3050" />
          <stop offset="100%" stopColor="#111318" />
        </radialGradient>
        <linearGradient id="avatarAccent" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7c6cff" />
          <stop offset="100%" stopColor="#4ecdc4" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="60" fill="url(#avatarBg)" />
      {speaking && (
        <circle cx="60" cy="60" r="57" fill="none" stroke="rgba(108,99,255,0.5)" strokeWidth="2.5">
          <animate attributeName="r" values="54;59;54" dur="0.9s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.5;1;0.5" dur="0.9s" repeatCount="indefinite" />
        </circle>
      )}
      <ellipse cx="60" cy="108" rx="34" ry="18" fill="url(#avatarAccent)" opacity="0.55" />
      <circle cx="60" cy="52" r="28" fill="url(#avatarAccent)" />
      <circle cx="60" cy="52" r="24" fill="#1a1f2e" />
      <circle cx="51" cy="48" r="5" fill="white" />
      <circle cx="69" cy="48" r="5" fill="white" />
      <circle cx="51" cy="48" r="3" fill="#6c63ff">
        {listening && <animate attributeName="r" values="3;3.8;3" dur="0.7s" repeatCount="indefinite" />}
      </circle>
      <circle cx="69" cy="48" r="3" fill="#6c63ff">
        {listening && <animate attributeName="r" values="3;3.8;3" dur="0.7s" repeatCount="indefinite" />}
      </circle>
      <path d="M46 41 Q51 38 56 41" stroke="rgba(255,255,255,0.7)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <path d="M64 41 Q69 38 74 41" stroke="rgba(255,255,255,0.7)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      {speaking ? (
        <ellipse cx="60" cy="61" rx="7" ry="3.5" fill="#4ecdc4">
          <animate attributeName="ry" values="3.5;5.5;2;4;3.5" dur="0.35s" repeatCount="indefinite" />
        </ellipse>
      ) : (
        <path d="M53 61 Q60 65 67 61" stroke="rgba(255,255,255,0.8)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      )}
      <circle cx="90" cy="25" r="5" fill={speaking ? "#4ecdc4" : listening ? "#ffd93d" : "#4caf8a"}>
        <animate attributeName="opacity" values="1;0.3;1" dur="1.4s" repeatCount="indefinite" />
      </circle>
    </svg>
  );
}

function SoundWave({ active }) {
  const heights = [3, 6, 9, 7, 4, 8, 10, 6, 3, 7, 9, 5];
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2, height: 20 }}>
      {heights.map((h, i) => (
        <div key={i} style={{
          width: 3, borderRadius: 2,
          background: active ? 'var(--accent)' : 'var(--text3)',
          height: active ? h * 1.8 : 3,
          transition: 'height 0.12s ease',
          animation: active ? `waveBar ${0.3 + i * 0.05}s ease-in-out infinite alternate` : 'none',
        }} />
      ))}
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────
export default function InterviewPage({ role, roles, onRoleChange }) {
  const [phase, setPhase] = useState('setup');
  const [questions, setQuestions] = useState([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [avatarState, setAvatarState] = useState('idle');
  const [cameraOn, setCameraOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [toast, setToast] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [questionCount, setQuestionCount] = useState(5);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const streamRef = useRef(null);
  const synthRef = useRef(window.speechSynthesis);
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);

  // ── CAMERA FIX: useCallback ref so srcObject is set as soon as element mounts
  const videoRef = useCallback(node => {
    if (node && streamRef.current) {
      node.srcObject = streamRef.current;
      node.play().catch(() => {});
    }
  }, [cameraOn]); // re-run when cameraOn changes

  const showToast = useCallback((msg, duration = 3500) => {
    setToast(msg);
    setTimeout(() => setToast(null), duration);
  }, []);

  useEffect(() => {
    if (phase === 'interviewing') {
      timerRef.current = setInterval(() => setElapsedTime(t => t + 1), 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [phase]);

  useEffect(() => {
    return () => {
      stopCamera();
      synthRef.current?.cancel();
      recognitionRef.current?.abort();
    };
  }, []); // eslint-disable-line

  const formatTime = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  // ── Camera ────────────────────────────────────────────────────────────────
  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true); // triggers videoRef callback via dependency
    } catch (err) {
      const msg = err.name === 'NotAllowedError'
        ? 'Camera permission denied. Click the camera icon in your address bar and allow access.'
        : err.name === 'NotFoundError'
        ? 'No camera found. Please connect a webcam.'
        : `Camera error: ${err.message}`;
      setCameraError(msg);
      showToast(msg, 5000);
      setCameraOn(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setCameraOn(false);
  };

  const toggleCamera = () => { if (cameraOn) stopCamera(); else startCamera(); };

  // ── Speech recognition ───────────────────────────────────────────────────
  const startRecognition = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      showToast('Speech recognition requires Google Chrome. Please type your answer instead.');
      return;
    }
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';
    rec.maxAlternatives = 1;

    rec.onstart = () => { setIsRecognizing(true); setAvatarState('listening'); setMicOn(true); };
    rec.onend = () => { setIsRecognizing(false); setAvatarState('idle'); setMicOn(false); };
    rec.onerror = (e) => {
      setIsRecognizing(false); setMicOn(false); setAvatarState('idle');
      if (e.error !== 'aborted' && e.error !== 'no-speech') showToast(`Mic error: ${e.error}`);
    };
    rec.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setCurrentAnswer(transcript);
    };

    try { rec.start(); recognitionRef.current = rec; }
    catch { showToast('Could not start microphone. Please type your answer.'); }
  };

  const stopRecognition = () => {
    try { recognitionRef.current?.stop(); } catch {}
    setIsRecognizing(false); setMicOn(false); setAvatarState('idle');
  };

  const toggleMic = () => { if (isRecognizing) stopRecognition(); else startRecognition(); };

  // ── TTS ───────────────────────────────────────────────────────────────────
  const speak = useCallback((text, onEnd) => {
    if (!synthRef.current) { onEnd?.(); return; }
    synthRef.current.cancel();

    const doSpeak = () => {
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.92;
      utter.pitch = 1.05;
      utter.volume = 1;

      const voices = synthRef.current.getVoices();
      const preferred = voices.find(v =>
        v.name.includes('Google US English') ||
        v.name.includes('Samantha') ||
        v.name.includes('Alex') ||
        (v.lang.startsWith('en') && v.name.toLowerCase().includes('female'))
      ) || voices.find(v => v.lang.startsWith('en'));
      if (preferred) utter.voice = preferred;

      utter.onstart = () => setAvatarState('speaking');
      utter.onend = () => { setAvatarState('idle'); onEnd?.(); };
      utter.onerror = () => { setAvatarState('idle'); onEnd?.(); };

      synthRef.current.speak(utter);
    };

    // Voices may not be loaded yet on Windows Chrome — wait if needed
    if (synthRef.current.getVoices().length === 0) {
      synthRef.current.onvoiceschanged = () => { doSpeak(); };
      // Fallback if event never fires
      setTimeout(doSpeak, 500);
    } else {
      doSpeak();
    }
  }, []);

  const speakQuestion = useCallback((qs, idx) => {
    if (!qs[idx]) return;
    setAvatarState('thinking');
    setTimeout(() => speak(`Question ${idx + 1}: ${qs[idx]}`), 200);
  }, [speak]);

  // ── Start interview ────────────────────────────────────────────────────────
  const startInterview = async () => {
    setPhase('ready');
    try {
      const res = await fetch(`${API}/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, count: questionCount }),
      });
      if (!res.ok) throw new Error(`Backend error ${res.status}`);
      const data = await res.json();

      setQuestions(data.questions);
      setAnswers([]);
      setCurrentQ(0);
      setCurrentAnswer('');
      setElapsedTime(0);

      await startCamera();
      setPhase('interviewing');

      const roleName = roles.find(r => r.slug === role)?.name || role;
      setTimeout(() => {
        speak(
          `Hello! I am your AI interviewer today. We will go through ${data.questions.length} questions for the ${roleName} role. You can speak your answers or type them. Take your time. Let us begin.`,
          () => setTimeout(() => speakQuestion(data.questions, 0), 600)
        );
      }, 1000);
    } catch (err) {
      showToast(`Could not start interview: ${err.message}. Is the backend running on port 8000?`);
      setPhase('setup');
    }
  };

  // ── Submit / navigate answers ─────────────────────────────────────────────
  const submitAnswer = () => {
    if (currentAnswer.trim().length < 5) {
      showToast('Please write at least a brief answer before proceeding.');
      return;
    }
    synthRef.current?.cancel();
    stopRecognition();

    const newAnswers = [...answers, { question: questions[currentQ], answer: currentAnswer.trim() }];
    setAnswers(newAnswers);
    setCurrentAnswer('');

    if (currentQ + 1 < questions.length) {
      const next = currentQ + 1;
      setCurrentQ(next);
      setAvatarState('thinking');
      setTimeout(() => {
        speak(`Good. Moving to question ${next + 1}.`, () => {
          setTimeout(() => speakQuestion(questions, next), 400);
        });
      }, 200);
    } else {
      finishInterview(newAnswers);
    }
  };

  const skipQuestion = () => {
    synthRef.current?.cancel();
    stopRecognition();
    const newAnswers = [...answers, { question: questions[currentQ], answer: '(Skipped)' }];
    setAnswers(newAnswers);
    setCurrentAnswer('');
    if (currentQ + 1 < questions.length) {
      const next = currentQ + 1;
      setCurrentQ(next);
      setTimeout(() => speakQuestion(questions, next), 300);
    } else {
      finishInterview(newAnswers);
    }
  };

  // ── Evaluate ──────────────────────────────────────────────────────────────
  const finishInterview = async (finalAnswers) => {
    synthRef.current?.cancel();
    stopRecognition();
    stopCamera();
    setPhase('evaluating');
    speak('Great job completing the interview. I am now analysing your responses. Please wait a moment.');

    try {
      const res = await fetch(`${API}/evaluate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, qa_pairs: finalAnswers }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `Server error ${res.status}`);
      }
      const data = await res.json();
      setEvaluation(data);
      setPhase('results');
      synthRef.current?.cancel();
      setTimeout(() => {
        speak(`Your overall score is ${data.overall_score} out of 10. ${data.summary}`);
      }, 700);
    } catch (err) {
      // FIX: Don't silently reset to setup — show a visible error screen
      // so the user can see the message and decide what to do next.
      setEvaluation(null);
      setPhase('error');
      setToast(`Evaluation failed: ${err.message}`);
    }
  };

  const resetInterview = () => {
    synthRef.current?.cancel();
    stopCamera();
    stopRecognition();
    setPhase('setup');
    setQuestions([]);
    setAnswers([]);
    setCurrentQ(0);
    setCurrentAnswer('');
    setEvaluation(null);
    setElapsedTime(0);
    setCameraError('');
  };

  const scoreColor = s => s >= 8 ? 'var(--green)' : s >= 6 ? 'var(--yellow)' : s >= 4 ? 'var(--orange)' : 'var(--red)';
  const badgeClass = v => {
    if (!v) return 'badge-avg';
    const l = v.toLowerCase();
    if (l.includes('excellent') || l.includes('strong hire')) return 'badge-great';
    if (l.includes('good') || l === 'hire') return 'badge-good';
    return 'badge-avg';
  };

  // ─────────────────────────────────────────────────────────────────────────
  // SETUP
  // ─────────────────────────────────────────────────────────────────────────
  if (phase === 'setup') {
    const roleObj = roles.find(r => r.slug === role) || roles[0];
    return (
      <div className="interview-layout">
        <div className="interview-intro-card">
          <div className="intro-avatar-wrap">
            <AvatarFace speaking={false} listening={false} />
          </div>
          <div className="intro-text">
            <div className="intro-label">AI Mock Interview</div>
            <h2 style={{ marginBottom: '.5rem' }}>
              Video Call Interview<br />
              <span style={{ color: 'var(--accent)' }}>{roleObj.icon} {roleObj.name}</span>
            </h2>
            <p style={{ color: 'var(--text2)', lineHeight: 1.7, fontSize: '.9rem' }}>
              A realistic video-call-style interview. The AI interviewer will speak each question aloud.
              Answer by voice or typing. Your responses are evaluated by Claude AI.
            </p>
            <div className="intro-features">
              <span className="intro-feat">🎥 Live Camera</span>
              <span className="intro-feat">🔊 AI Voice</span>
              <span className="intro-feat">🎤 Speech-to-Text</span>
              <span className="intro-feat">🧠 AI Scoring</span>
            </div>
          </div>
        </div>

        <div className="setup-card">
          <div className="section-title"><div className="dot" />Interview Settings</div>
          <div className="setup-grid">
            <div>
              <label className="setup-label">Target Role</label>
              <select value={role} onChange={e => onRoleChange(e.target.value)}>
                {roles.map(r => <option key={r.slug} value={r.slug}>{r.icon} {r.name}</option>)}
              </select>
            </div>
            <div>
              <label className="setup-label">Number of Questions</label>
              <select value={questionCount} onChange={e => setQuestionCount(Number(e.target.value))}>
                <option value={3}>3 Questions (~5 min)</option>
                <option value={5}>5 Questions (~10 min)</option>
                <option value={8}>8 Questions (~15 min)</option>
                <option value={10}>10 Questions (~20 min)</option>
              </select>
            </div>
          </div>
          <div className="setup-tips">
            <div className="tips-title">💡 Tips for best experience</div>
            <ul>
              <li>Use <strong>Google Chrome</strong> — required for microphone speech recognition</li>
              <li>Click <strong>Allow</strong> when Chrome asks for camera & microphone permissions</li>
              <li>You can type answers if mic isn't available</li>
              <li>Click 🔊 Replay anytime to hear the question again</li>
            </ul>
          </div>
          <button className="btn-start-interview" onClick={startInterview}>
            Start Interview
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M6 3l7 5-7 5V3z" fill="currentColor" />
            </svg>
          </button>
        </div>
        {toast && <div className="toast">{toast}</div>}
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // READY (loading)
  // ─────────────────────────────────────────────────────────────────────────
  if (phase === 'ready') {
    return (
      <div className="interview-layout center-content">
        <div className="spinner" />
        <p style={{ marginTop: '1.25rem', color: 'var(--text2)' }}>Setting up your interview session...</p>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // INTERVIEWING
  // ─────────────────────────────────────────────────────────────────────────
  if (phase === 'interviewing') {
    const roleName = roles.find(r => r.slug === role)?.name || role;
    const progress = (currentQ / questions.length) * 100;

    return (
      <div className="interview-layout">
        {/* Top bar */}
        <div className="call-topbar">
          <div className="call-info">
            <div className="call-dot" />
            <span>Live Interview — {roleName}</span>
          </div>
          <div className="call-timer">{formatTime(elapsedTime)}</div>
          <button className="btn-end-call" onClick={() => {
            // FIX: capture whatever the user has typed/spoken so far
            // so it isn't silently dropped when they click End early
            const finalAnswers = currentAnswer.trim()
              ? [...answers, { question: questions[currentQ], answer: currentAnswer.trim() }]
              : answers;
            finishInterview(finalAnswers);
          }}>End & Evaluate</button>
        </div>

        {/* Progress */}
        <div className="call-progress-bar">
          <div className="call-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.72rem', color: 'var(--text3)', marginBottom: '.75rem' }}>
          <span>Question {currentQ + 1} of {questions.length}</span>
          <span>Answered: {answers.length}</span>
        </div>

        {/* Video panels */}
        <div className="call-grid">
          {/* AI Avatar */}
          <div className="video-panel avatar-panel">
            <div className="avatar-video-wrap">
              <AvatarFace speaking={avatarState === 'speaking'} listening={avatarState === 'listening'} />
            </div>
            <div className="video-label">
              <SoundWave active={avatarState === 'speaking'} />
              <span style={{ marginLeft: '.4rem' }}>AI Interviewer</span>
              <span className={`av-status ${avatarState}`}>
                {avatarState === 'speaking' ? '🔊 Speaking'
                  : avatarState === 'listening' ? '👂 Listening'
                  : avatarState === 'thinking' ? '💭 Thinking'
                  : '● Ready'}
              </span>
            </div>
          </div>

          {/* Candidate camera */}
          <div className="video-panel candidate-panel">
            {cameraOn ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'var(--r)' }}
              />
            ) : (
              <div className="camera-off">
                <div style={{ fontSize: '2.5rem' }}>📷</div>
                <p style={{ fontSize: '.82rem', textAlign: 'center', padding: '0 1rem' }}>
                  {cameraError || 'Camera is off'}
                </p>
                <button className="btn-cam-on" onClick={startCamera}>Turn On Camera</button>
              </div>
            )}
            <div className="video-label">
              <SoundWave active={isRecognizing} />
              <span style={{ marginLeft: '.4rem' }}>You</span>
              {micOn && <span className="mic-live">🔴 Recording</span>}
            </div>
          </div>
        </div>

        {/* Question card */}
        <div className="question-area">
          <div className="q-header">
            <span className="q-badge">Question {currentQ + 1} of {questions.length}</span>
            <button className="btn-icon" onClick={() => speakQuestion(questions, currentQ)} title="Replay question">
              🔊 Replay
            </button>
          </div>
          <div className="q-text">{questions[currentQ]}</div>

          <div className="answer-header">
            <span style={{ fontSize: '.8rem', color: 'var(--text3)' }}>Your Answer</span>
            <button
              className={`btn-mic ${isRecognizing ? 'active' : ''}`}
              onClick={toggleMic}
            >
              {isRecognizing ? '⏹ Stop Recording' : '🎤 Speak Answer'}
            </button>
          </div>
          <textarea
            value={currentAnswer}
            onChange={e => setCurrentAnswer(e.target.value)}
            placeholder="Speak your answer (click Speak Answer) or type here. Be specific and use examples where possible."
            rows={5}
            className="answer-textarea"
          />
          <div className="answer-footer">
            <span style={{ fontSize: '.75rem', color: 'var(--text3)' }}>{currentAnswer.length} characters</span>
            <div style={{ display: 'flex', gap: '.6rem' }}>
              <button className="btn-skip" onClick={skipQuestion}>Skip →</button>
              <button className="btn-submit-answer" onClick={submitAnswer}>
                {currentQ + 1 < questions.length ? 'Submit & Next →' : 'Finish Interview ✓'}
              </button>
            </div>
          </div>
        </div>

        {/* Media controls */}
        <div className="media-controls">
          <button className={`media-btn ${cameraOn ? 'on' : 'off'}`} onClick={toggleCamera}>
            {cameraOn ? '📷 Camera On' : '📷 Camera Off'}
          </button>
          <button className={`media-btn ${micOn ? 'on' : 'off'}`} onClick={toggleMic}>
            {micOn ? '🎤 Mic On' : '🎤 Mic Off'}
          </button>
          <div style={{ flex: 1 }} />
          <button className="btn-end-call" style={{ fontSize: '.78rem', padding: '5px 14px' }} onClick={() => {
            // FIX: same as End & Evaluate — include current in-progress answer
            const finalAnswers = currentAnswer.trim()
              ? [...answers, { question: questions[currentQ], answer: currentAnswer.trim() }]
              : answers;
            finishInterview(finalAnswers);
          }}>
            End Interview
          </button>
        </div>

        {toast && <div className="toast">{toast}</div>}
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // EVALUATING
  // ─────────────────────────────────────────────────────────────────────────
  if (phase === 'evaluating') {
    return (
      <div className="interview-layout center-content">
        <div style={{ width: 100, height: 100, margin: '0 auto' }}>
          <AvatarFace speaking={true} listening={false} />
        </div>
        <div className="spinner" style={{ marginTop: '1.5rem' }} />
        <h3 style={{ marginTop: '1.5rem', fontFamily: 'Syne' }}>Evaluating your interview...</h3>
        <p style={{ color: 'var(--text2)', marginTop: '.5rem', fontSize: '.88rem' }}>
          Mentor is analyzing your answers {answers.length} answers
        </p>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // ERROR  (FIX: new phase so the user sees what went wrong instead of
  //         silently being kicked back to the setup screen)
  // ─────────────────────────────────────────────────────────────────────────
  if (phase === 'error') {
    return (
      <div className="interview-layout center-content">
        <div style={{ fontSize: '3rem' }}>⚠️</div>
        <h3 style={{ marginTop: '1rem', fontFamily: 'Syne', color: 'var(--red)' }}>Evaluation Failed</h3>
        <p style={{ color: 'var(--text2)', marginTop: '.5rem', fontSize: '.88rem', textAlign: 'center', maxWidth: 420 }}>
          {toast || 'Something went wrong while evaluating your answers. This is usually a network or API issue.'}
        </p>
        <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
          <button className="btn-start-interview" onClick={() => {
            // Retry with the same answers that were already collected
            finishInterview(answers);
          }} style={{ maxWidth: 200 }}>
            Retry Evaluation
          </button>
          <button className="btn-skip" onClick={resetInterview} style={{ padding: '.7rem 1.4rem' }}>
            Start Over
          </button>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // RESULTS
  // ─────────────────────────────────────────────────────────────────────────
  if (phase === 'results' && evaluation) {
    const roleName = roles.find(r => r.slug === role)?.name || role;
    const pct = (evaluation.overall_score / 10) * 100;
    const C = 2 * Math.PI * 45;
    const dashOffset = C - (pct / 100) * C;

    return (
      <div className="interview-layout">
        {/* Hero */}
        <div className="results-hero">
          <div className="results-score-ring">
            <svg viewBox="0 0 100 100" width="150" height="150">
              <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(108,99,255,0.12)" strokeWidth="8" />
              <circle cx="50" cy="50" r="45" fill="none"
                stroke="url(#scoreGrad)" strokeWidth="8" strokeLinecap="round"
                strokeDasharray={C} strokeDashoffset={dashOffset}
                transform="rotate(-90 50 50)"
                style={{ transition: 'stroke-dashoffset 1.2s ease' }}
              />
              <defs>
                <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#6c63ff" />
                  <stop offset="100%" stopColor="#4ecdc4" />
                </linearGradient>
              </defs>
            </svg>
            <div className="ring-score">
              <div style={{ fontFamily: 'Syne', fontSize: '1.9rem', fontWeight: 800, color: scoreColor(evaluation.overall_score), lineHeight: 1 }}>
                {evaluation.overall_score}/10
              </div>
              <div style={{ fontSize: '.68rem', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: 1, marginTop: 3 }}>Score</div>
            </div>
          </div>

          <div className="results-overview">
            <div style={{ fontSize: '.72rem', color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: '.4rem' }}>
              Interview Complete — {roleName}
            </div>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '.5rem' }}>{evaluation.overall_verdict}</h2>
            <p style={{ color: 'var(--text2)', lineHeight: 1.7, fontSize: '.88rem' }}>{evaluation.summary}</p>
            <div style={{ marginTop: '.85rem', display: 'flex', alignItems: 'center', gap: '.75rem', flexWrap: 'wrap' }}>
              <span className={`hire-badge ${badgeClass(evaluation.hire_recommendation)}`}>
                {evaluation.hire_recommendation}
              </span>
              <span style={{ fontSize: '.78rem', color: 'var(--text3)' }}>
                Duration: {formatTime(elapsedTime)} · {answers.length} questions answered
              </span>
            </div>
          </div>
        </div>

        {/* Per-question breakdown */}
        <div className="section-title" style={{ marginTop: '2rem' }}><div className="dot" />Question Breakdown</div>
        <div className="questions-breakdown">
          {evaluation.per_question?.map((pq, i) => (
            <div key={i} className="pq-card">
              <div className="pq-header">
                <div className="pq-num">{pq.question_number || i + 1}</div>
                <div className="pq-question">{answers[i]?.question || `Question ${i + 1}`}</div>
                <div className="pq-score-badge" style={{ color: scoreColor(pq.score) }}>{pq.score}/10</div>
                <span className={`verdict-badge ${badgeClass(pq.verdict)}`}>{pq.verdict}</span>
              </div>
              <div className="pq-answer-box">
                <div style={{ fontSize: '.7rem', color: 'var(--text3)', marginBottom: '.3rem', textTransform: 'uppercase', letterSpacing: '.5px' }}>Your answer</div>
                <div style={{ fontSize: '.82rem', color: 'var(--text2)', lineHeight: 1.6 }}>
                  {answers[i]?.answer === '(Skipped)' ? <em style={{ color: 'var(--text3)' }}>Skipped</em> : (answers[i]?.answer || '—')}
                </div>
              </div>
              {pq.positives?.length > 0 && (
                <ul className="pq-points pq-pos">
                  {pq.positives.map((p, j) => <li key={j}>{p}</li>)}
                </ul>
              )}
              {pq.improvements?.length > 0 && (
                <>
                  <div style={{ fontSize: '.7rem', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.5px', marginTop: '.6rem', marginBottom: '.3rem' }}>To improve</div>
                  <ul className="pq-points pq-imp">
                    {pq.improvements.map((p, j) => <li key={j}>{p}</li>)}
                  </ul>
                </>
              )}
              {pq.ideal_answer_hints && (
                <div className="ideal-hint">💡 {pq.ideal_answer_hints}</div>
              )}
            </div>
          ))}
        </div>

        {/* Strengths / Growth / Next Steps */}
        <div className="results-bottom-grid">
          <div className="card">
            <div className="section-title"><div className="dot" />Strengths</div>
            <ul className="result-list result-pos">
              {evaluation.strengths?.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </div>
          <div className="card">
            <div className="section-title"><div className="dot" />Growth Areas</div>
            <ul className="result-list result-imp">
              {evaluation.growth_areas?.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </div>
          <div className="card">
            <div className="section-title"><div className="dot" />Next Steps</div>
            <ul className="result-list result-steps">
              {evaluation.next_steps?.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </div>
        </div>

        <div style={{ textAlign: 'center', margin: '2.5rem 0 3rem' }}>
          <button className="btn-start-interview" onClick={resetInterview} style={{ maxWidth: 280 }}>
            Start New Interview
          </button>
        </div>

        {toast && <div className="toast">{toast}</div>}
      </div>
    );
  }

  return null;
}