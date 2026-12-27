import React, { useEffect, useRef, useState } from 'react';
import { askBridgeGuide } from '../api/client.js';

function stripForSpeech(text = '') {
  return String(text)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function BridgeGuide({ isOpen, onToggle, repoUrl, repoFullName, issueNumber, issueTitle }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lastQuestion, setLastQuestion] = useState('');
  const [language, setLanguage] = useState('en'); // 'en' | 'hi'
  const [muted, setMuted] = useState(true); // Never speak automatically until user opts in
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');
  const [copiedIdx, setCopiedIdx] = useState(null);

  const recognitionRef = useRef(null);
  const listenTimerRef = useRef(null);
  const heardSpeechRef = useRef(false);
  const baseDraftRef = useRef('');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const speechInputSupported = Boolean(getSpeechRecognitionCtor());
  const speechOutputSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const starterQuestions = issueNumber
    ? [
        `Where should I start for issue #${issueNumber}?`,
        'How do I run the tests for this change?',
        'Is there any special branch or PR convention in CONTRIBUTING.md?',
      ]
    : [
        'How do I run tests in this repository?',
        'What does CONTRIBUTING.md ask before opening a PR?',
        'Which files are a good starting point to read first?',
      ];

  // Clear voice errors/history note when switching repo or issue context
  useEffect(() => {
    setVoiceNote('');
  }, [repoUrl, issueNumber]);

  // Stop speech/recognition on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (speechOutputSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [speechOutputSupported]);

  // Keyboard Escape to close panel
  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        onToggle();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onToggle]);

  useEffect(() => {
    if (isOpen && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'auto', block: 'end' });
    }
  }, [messages, loading, isOpen]);

  function clearListenTimer() {
    if (listenTimerRef.current) {
      clearTimeout(listenTimerRef.current);
      listenTimerRef.current = null;
    }
  }

  function stopVoice() {
    clearListenTimer();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setListening(false);
    if (speechOutputSupported) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }

  function speakText(rawText, replyLang) {
    if (!speechOutputSupported || muted) return;
    const cleaned = stripForSpeech(rawText);
    if (!cleaned) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = replyLang === 'hi' ? 'hi-IN' : 'en-US';
    utterance.rate = 0.98;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  function handleReadAloud(rawText, replyLang) {
    if (!speechOutputSupported) {
      setVoiceNote('Spoken replies are not supported in this browser.');
      return;
    }
    const cleaned = stripForSpeech(rawText);
    if (!cleaned) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = replyLang === 'hi' ? 'hi-IN' : 'en-US';
    utterance.rate = 0.98;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  function handleStartListening() {
    setVoiceNote('');
    clearListenTimer();
    heardSpeechRef.current = false;

    const SpeechRecognition = getSpeechRecognitionCtor();
    if (!SpeechRecognition) {
      setVoiceNote('Speech input is not supported in this browser. Open in Google Chrome or Microsoft Edge, or use text chat.');
      return;
    }

    // Stop any active playback before listening
    if (speechOutputSupported) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }

    const recognition = new SpeechRecognition();
    recognition.lang = language === 'hi' ? 'hi-IN' : 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    baseDraftRef.current = draft.trim() ? `${draft.trim()} ` : '';

    recognition.onstart = () => {
      setListening(true);
      clearListenTimer();
      listenTimerRef.current = setTimeout(() => {
        if (!heardSpeechRef.current) {
          setVoiceNote('No transcript received. Use Google Chrome or Microsoft Edge directly (not Brave or an embedded preview), and check that your mic is unmuted.');
        }
      }, 6000);
    };

    recognition.onresult = (event) => {
      heardSpeechRef.current = true;
      clearListenTimer();
      setVoiceNote('');
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      setDraft(`${baseDraftRef.current}${transcript}`.trimStart());
    };

    recognition.onerror = (event) => {
      clearListenTimer();
      setListening(false);
      recognitionRef.current = null;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setVoiceNote('Microphone access was denied. Allow mic permission in browser settings, or keep using text chat.');
      } else if (event.error === 'audio-capture') {
        setVoiceNote('No microphone detected. Check your Windows input device and mute switch.');
      } else if (event.error === 'network') {
        setVoiceNote('Browser speech service could not connect (common on Brave or blocked networks). Try Google Chrome or text chat.');
      } else if (event.error === 'no-speech') {
        setVoiceNote('No speech was detected. Try speaking closer to the mic, or type your question.');
      } else if (event.error !== 'aborted') {
        setVoiceNote(`Voice input stopped (${event.error}). Text chat still works.`);
      }
    };

    recognition.onend = () => {
      clearListenTimer();
      setListening(false);
      recognitionRef.current = null;
      if (inputRef.current) {
        inputRef.current.focus();
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      clearListenTimer();
      setListening(false);
      setVoiceNote('Could not start speech recognition. Text chat still works.');
    }
  }

  async function sendQuestion(rawQuestion) {
    const question = rawQuestion.trim();
    if (!question || loading) return;

    // Never leave mic running while sending
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setListening(false);
    }

    setError('');
    setLastQuestion(question);
    setDraft('');

    const historyForRequest = messages.slice(-6).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, { role: 'user', text: question }]);
    setLoading(true);

    try {
      const reply = await askBridgeGuide({
        url: repoUrl,
        issueNumber: issueNumber || null,
        question,
        language,
        history: historyForRequest,
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: reply.answer,
          citations: reply.citations || [],
          notFound: Boolean(reply.notFound),
          maintainerQuestion: reply.maintainerQuestion || null,
          language: reply.language || language,
          aiMode: reply.aiMode,
        },
      ]);

      // Only speak if user explicitly unmuted replies
      if (!muted) {
        speakText(reply.answer, reply.language || language);
      }
    } catch (err) {
      setError(err.message || 'Bridge Guide could not answer right now.');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    sendQuestion(draft);
  }

  function handleInputKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendQuestion(draft);
    }
  }

  function handleCopyQuestion(text, idx) {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1800);
    }).catch(() => {});
  }

  const currentStatus = listening
    ? 'Listening'
    : loading
    ? 'Thinking'
    : speaking
    ? 'Speaking'
    : null;

  return (
    <section
      id="bridge-guide-panel"
      className={`guide-dock ${isOpen ? 'guide-dock-open' : 'guide-dock-collapsed'}`}
      aria-label="Bridge Guide assistant"
    >
      <div className="guide-dock-inner">
        {isOpen && (
          <div className="guide-expand-sheet">
            <div className="guide-drawer-header">
              <div>
                <h2 className="guide-drawer-title">Bridge Guide</h2>
                <p className="guide-drawer-subtitle">Ask this repo, by text or voice</p>
                <p className="guide-drawer-context">
                  {repoFullName || 'Repository'}
                  {issueNumber ? ` · #${issueNumber}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopVoice();
                  onToggle();
                }}
                className="guide-close-btn"
                aria-label="Collapse Bridge Guide"
              >
                Collapse
              </button>
            </div>

            <div className="guide-controls-bar">
              <label className="guide-lang-label">
                <span className="sr-only">Reply and voice language</span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="guide-select"
                  aria-label="Language"
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi / Hinglish</option>
                </select>
              </label>

              <button
                type="button"
                onClick={() => {
                  if (!muted && speechOutputSupported) {
                    window.speechSynthesis.cancel();
                    setSpeaking(false);
                  }
                  setMuted((m) => !m);
                }}
                className="guide-ctrl-btn"
                aria-pressed={!muted}
              >
                {muted ? 'Voice replies: Muted' : 'Voice replies: On'}
              </button>

              {speaking && (
                <button type="button" onClick={stopVoice} className="guide-stop-btn">
                  Stop
                </button>
              )}
            </div>

            {currentStatus && (
              <div className="guide-state-bar" role="status" aria-live="polite">
                <span className={`guide-state-dot guide-state-${currentStatus.toLowerCase()}`} aria-hidden="true" />
                <span>{currentStatus}...</span>
              </div>
            )}

            {voiceNote && (
              <p className="guide-voice-note" role="status">
                {voiceNote}
              </p>
            )}

            <div className="guide-messages" role="log" aria-live="polite">
              {messages.length === 0 && (
                <div className="guide-intro">
                  <p className="guide-intro-text">
                    Ask about <span className="code-inline">README.md</span>, <span className="code-inline">CONTRIBUTING.md</span>
                    {issueNumber ? `, or issue #${issueNumber}` : ''}. Every repo fact is cited; if it isn&apos;t in the fetched files, I will draft a question for the maintainer.
                  </p>
                  <p className="guide-starter-heading">Starter questions</p>
                  <div className="guide-starters">
                    {starterQuestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => sendQuestion(q)}
                        className="guide-starter-btn"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`guide-msg ${msg.role === 'user' ? 'guide-msg-user' : 'guide-msg-assistant'}`}
                >
                  <p className="guide-msg-role">
                    {msg.role === 'user' ? 'You' : 'Bridge Guide'}
                  </p>
                  <p className="guide-msg-text">{msg.text}</p>

                  {msg.role === 'assistant' && msg.citations && msg.citations.length > 0 && (
                    <div className="guide-citations">
                      <span className="guide-citations-label">Sources:</span>{' '}
                      {msg.citations.map((cite) => (
                        <code key={cite} className="code-inline guide-cite-chip">
                          {cite}
                        </code>
                      ))}
                    </div>
                  )}

                  {msg.role === 'assistant' && msg.notFound && msg.maintainerQuestion && (
                    <div className="guide-draft-box">
                      <p className="guide-draft-title">Draft question for maintainer</p>
                      <p className="guide-draft-text">{msg.maintainerQuestion}</p>
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => handleCopyQuestion(msg.maintainerQuestion, idx)}
                      >
                        {copiedIdx === idx ? 'Copied' : 'Copy question'}
                      </button>
                    </div>
                  )}

                  {msg.role === 'assistant' && speechOutputSupported && (
                    <div className="guide-msg-actions">
                      <button
                        type="button"
                        onClick={() => handleReadAloud(msg.text, msg.language)}
                        className="text-link guide-read-btn"
                      >
                        Read reply
                      </button>
                      <span className="subtle-note">
                        {msg.aiMode === 'live' ? 'Live AI' : 'Docs fallback'}
                      </span>
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="guide-msg guide-msg-assistant">
                  <p className="guide-msg-role">Bridge Guide</p>
                  <p className="subtle-note">Checking fetched repo docs and issue context...</p>
                </div>
              )}

              {error && (
                <div className="error-note" role="alert">
                  <p>{error}</p>
                  {lastQuestion && (
                    <button
                      type="button"
                      className="text-link guide-retry-btn"
                      onClick={() => sendQuestion(lastQuestion)}
                    >
                      Retry question
                    </button>
                  )}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>
        )}

        {/* Always-visible deep blue ask bar at bottom */}
        <form onSubmit={handleSubmit} className="guide-ask-bar">
          <div className="guide-ask-brand">
            <button
              type="button"
              onClick={onToggle}
              className="guide-expand-toggle"
              aria-expanded={isOpen}
              aria-controls="bridge-guide-panel"
            >
              {isOpen ? 'Hide' : 'Bridge Guide'}
            </button>
            {!isOpen && (
              <span className="guide-bar-subtitle">Ask this repo, by text or voice</span>
            )}
          </div>

          <label htmlFor="bridge-guide-input" className="sr-only">
            Ask Bridge Guide a question
          </label>
          <input
            ref={inputRef}
            id="bridge-guide-input"
            type="text"
            value={draft}
            onFocus={() => {
              if (!isOpen) onToggle();
            }}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder={
              language === 'hi'
                ? 'English, Hindi ya Hinglish mein sawaal poochein...'
                : 'Ask about this repo or issue...'
            }
            className="guide-bar-input"
          />

          <div className="guide-bar-actions">
            <button
              type="button"
              onClick={() => {
                if (!isOpen) onToggle();
                if (listening) {
                  stopVoice();
                } else {
                  handleStartListening();
                }
              }}
              disabled={!speechInputSupported}
              className={`guide-mic-btn ${listening ? 'guide-mic-listening' : ''}`}
              aria-pressed={listening}
              title={speechInputSupported ? 'Start or stop voice input' : 'Voice input unsupported in this browser'}
            >
              {listening ? 'Stop' : 'Speak'}
            </button>
            <button
              type="submit"
              disabled={loading || !draft.trim()}
              onClick={() => {
                if (!isOpen) onToggle();
              }}
              className="guide-send-btn"
            >
              Send
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
