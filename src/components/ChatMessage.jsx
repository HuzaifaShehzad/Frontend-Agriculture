import { useMemo } from 'react';
import { parseMarkdown } from '../utils/parseMarkdown';
import './ChatMessage.css';

// ─── UI text translations ────────────────────────────────────
const UI_TEXT = {
  en: { you: 'You', ai: 'AI Assistant', listen: 'Listen', stop: 'Stop', readAloud: 'Read aloud' },
  ur: { you: 'آپ', ai: 'اے آئی معاون', listen: 'سنیں', stop: 'رکیں', readAloud: 'زور سے پڑھیں' },
  sd: { you: 'توهان', ai: 'اي آئي مددگار', listen: 'ٻڌو', stop: 'بند', readAloud: 'آواز سان پڙهو' },
  pa: { you: 'تسیں', ai: 'اے آئی مددگار', listen: 'سنو', stop: 'رکو', readAloud: 'اچی آواز نال پڑھو' }
};

/**
 * Individual chat message bubble.
 * Supports both user and AI messages with different styling.
 * AI messages render markdown content and include a speaker button for TTS.
 * Fully localized for all 4 languages.
 */
export default function ChatMessage({ message, onSpeak, isSpeaking, language = 'en' }) {
  const isUser = message.role === 'user';
  const t = UI_TEXT[language] || UI_TEXT.en;

  // Parse markdown for AI messages
  const renderedContent = useMemo(() => {
    if (isUser) return null;
    return parseMarkdown(message.text);
  }, [message.text, isUser]);

  return (
    <div className={`chat-message ${isUser ? 'chat-message--user' : 'chat-message--ai'}`}>
      {/* Avatar */}
      <div className={`chat-message__avatar ${isUser ? 'chat-message__avatar--user' : 'chat-message__avatar--ai'}`}>
        {isUser ? (
          // User avatar icon
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
          </svg>
        ) : (
          // AI avatar — leaf/plant icon
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.5S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8z" />
          </svg>
        )}
      </div>

      {/* Message Content */}
      <div className="chat-message__content">
        <div className="chat-message__header">
          <span className="chat-message__sender">{isUser ? t.you : t.ai}</span>
          <span className="chat-message__time">{message.time}</span>
        </div>
        <div className="chat-message__bubble">
          {isUser ? (
            <p className="chat-message__text">{message.text}</p>
          ) : (
            <div
              className="chat-message__markdown"
              dangerouslySetInnerHTML={{ __html: renderedContent }}
            />
          )}
        </div>
        {/* TTS Button for AI messages */}
        {!isUser && (
          <button
            className={`chat-message__speak-btn ${isSpeaking ? 'chat-message__speak-btn--active' : ''}`}
            onClick={() => onSpeak(message.text)}
            title={t.readAloud}
          >
            {isSpeaking ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
              </svg>
            )}
            <span>{isSpeaking ? t.stop : t.listen}</span>
          </button>
        )}
      </div>
    </div>
  );
}
