import { useState, useEffect, useRef, useCallback } from 'react';
import { placeholderTexts, quickReplyChips } from '../data/responses';
import './ChatInput.css';

// ─── UI text translations ────────────────────────────────────
const UI_TEXT = {
  en: { listening: 'Listening...', imageNotice: 'Image received — analyzing for crop disease...', disclaimer: 'AI Assistant provides general guidance. Consult experts for critical decisions.', uploadTitle: 'Upload crop image' },
  ur: { listening: 'سن رہا ہے...', imageNotice: 'تصویر موصول ہوئی — تجزیہ کیا جا رہا ہے...', disclaimer: 'اے آئی معاون مشورہ فراہم کرتا ہے۔ اہم فیصلوں کے لیے ماہر سے مشورہ کریں۔', uploadTitle: 'تصویر بھیجیں' },
  sd: { listening: 'ٻڌي رهيو آهي...', imageNotice: 'تصوير ملي وئي — فصل جي بيماري جو تجزيو ٿي رهيو آهي...', disclaimer: 'اي آئي مددگار عمومي صلاح ڏئي ٿو۔ اهم فيصلن لاءِ ماهر سان صلاح ڪريو۔', uploadTitle: 'فصل جي تصوير موڪليو' },
  pa: { listening: 'سن رہیا اے...', imageNotice: 'تصویر مل گئی — فصل دی بیماری دا تجزیہ ہو رہیا اے...', disclaimer: 'اے آئی مددگار عمومی صلاح دیندا اے۔ اہم فیصلیاں لئی ماہر نال صلاح کرو۔', uploadTitle: 'فصل دی تصویر بھیجو' }
};

/**
 * Enhanced chat input bar with:
 * - Rotating contextual placeholder text
 * - Quick reply chip buttons above input
 * - Voice recording button with waveform trigger
 * - Image upload (camera/clip) icon
 * - Send button with animations
 * Supports all 4 languages.
 */
export default function ChatInput({
  onSend,
  isListening,
  onVoiceStart,
  onVoiceStop,
  voiceTranscript,
  onTranscriptClear,
  language,
  disabled
}) {
  const [input, setInput] = useState('');
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [placeholderFading, setPlaceholderFading] = useState(false);
  const [showFileNotice, setShowFileNotice] = useState(false);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);

  const t = UI_TEXT[language] || UI_TEXT.en;
  const isRTL = ['ur', 'sd', 'pa'].includes(language);

  // Rotate placeholder text every 4 seconds
  useEffect(() => {
    const placeholders = placeholderTexts[language] || placeholderTexts.en;
    const interval = setInterval(() => {
      setPlaceholderFading(true);
      setTimeout(() => {
        setPlaceholderIndex(prev => (prev + 1) % placeholders.length);
        setPlaceholderFading(false);
      }, 300);
    }, 4000);
    return () => clearInterval(interval);
  }, [language]);

  // Keep a snapshot of whatever was typed before voice started
  const preVoiceTextRef = useRef('');

  // When voice starts, save the current input text
  useEffect(() => {
    if (isListening) {
      preVoiceTextRef.current = input;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isListening]);

  // While listening, replace the input with pre-voice text + live transcript.
  // When listening stops and there's a final transcript, commit it and clear.
  useEffect(() => {
    if (isListening && voiceTranscript) {
      // Live preview: show whatever was typed before + speech result
      const prefix = preVoiceTextRef.current;
      setInput(prefix ? prefix + ' ' + voiceTranscript : voiceTranscript);
    } else if (!isListening && voiceTranscript) {
      // Listening just stopped — commit final transcript and clear
      const prefix = preVoiceTextRef.current;
      setInput(prefix ? prefix + ' ' + voiceTranscript : voiceTranscript);
      onTranscriptClear();
    }
  }, [voiceTranscript, isListening, onTranscriptClear]);

  // Handle send
  const handleSend = useCallback(() => {
    const trimmed = input.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setInput('');
    inputRef.current?.focus();
  }, [input, disabled, onSend]);

  // Send on Enter (Shift+Enter for newline)
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Toggle voice input
  const toggleVoice = () => {
    if (isListening) {
      onVoiceStop();
    } else {
      onVoiceStart(language);
    }
  };

  // Handle image upload button click
  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  // Handle file selection
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setShowFileNotice(true);
      setTimeout(() => setShowFileNotice(false), 3000);
      // Reset the file input
      e.target.value = '';
    }
  };

  // Quick reply chip click
  const handleChipClick = (query) => {
    if (!disabled) {
      onSend(query);
    }
  };

  // Current placeholder text
  const placeholders = placeholderTexts[language] || placeholderTexts.en;
  const currentPlaceholder = isListening
    ? t.listening
    : placeholders[placeholderIndex % placeholders.length];

  // Current quick reply chips
  const chips = quickReplyChips[language] || quickReplyChips.en;

  return (
    <div className="chat-input">
      {/* Quick Reply Chips */}
      <div className="chat-input__chips" dir={isRTL ? 'rtl' : 'ltr'}>
        {chips.map((chip, i) => (
          <button
            key={i}
            className="chat-input__chip"
            onClick={() => handleChipClick(chip.query)}
            disabled={disabled}
            title={chip.query}
          >
            <span className="chat-input__chip-icon">{chip.icon}</span>
            <span className="chat-input__chip-label">{chip.label}</span>
          </button>
        ))}
      </div>

      {/* File upload notice */}
      {showFileNotice && (
        <div className="chat-input__file-notice">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
          </svg>
          {t.imageNotice}
        </div>
      )}

      {/* Main Input Container */}
      <div className="chat-input__container">
        {/* Voice Input Button */}
        <button
          className={`chat-input__voice-btn ${isListening ? 'chat-input__voice-btn--active' : ''}`}
          onClick={toggleVoice}
          title={isListening ? 'Stop recording' : 'Start voice input'}
          type="button"
        >
          {isListening ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 14c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.48 6-3.3 6-6.72h-1.7z" />
            </svg>
          )}
          {isListening && <span className="chat-input__recording-ring" />}
          {isListening && (
            <div className="chat-input__mini-waveform">
              <span /><span /><span /><span /><span />
            </div>
          )}
        </button>

        {/* Image Upload Button */}
        <button
          className="chat-input__image-btn"
          onClick={handleImageClick}
          title={t.uploadTitle}
          type="button"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z" />
          </svg>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />

        {/* Text Input */}
        <div className="chat-input__textarea-wrapper">
          <textarea
            ref={inputRef}
            className={`chat-input__textarea ${placeholderFading ? 'chat-input__textarea--fading' : ''}`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={currentPlaceholder}
            rows={1}
            disabled={disabled}
            dir={isRTL ? 'rtl' : 'ltr'}
          />
        </div>

        {/* Send Button */}
        <button
          className={`chat-input__send-btn ${input.trim() ? 'chat-input__send-btn--active' : ''}`}
          onClick={handleSend}
          disabled={!input.trim() || disabled}
          title="Send message"
          type="button"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
          </svg>
        </button>
      </div>

      {/* Footer Disclaimer */}
      <p className="chat-input__disclaimer">{t.disclaimer}</p>
    </div>
  );
}
