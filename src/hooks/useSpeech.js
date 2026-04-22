import { useState, useCallback, useRef } from 'react';

// ─── Language code mapping for Speech-to-Text ───────────────
// We try native Pakistani codes first. If the browser doesn't support
// sd-PK or pa-PK (Punjabi Shahmukhi), we provide fallback chains.
// The startListening function will attempt each code in order.
const STT_LANG_CODES = {
  en: ['en-US'],
  ur: ['ur-PK', 'ur'],
  sd: ['sd-PK', 'sd', 'ur-PK'],       // Sindhi Pakistani → generic Sindhi → Urdu fallback
  pa: ['pa-PK', 'pa-Arab-PK', 'ur-PK'] // Punjabi Shahmukhi → Arabic-script Punjabi → Urdu fallback
};

// For TTS we can try the native code first (voices may exist)
const TTS_LANG_CODES = {
  en: 'en-US',
  ur: 'ur-PK',
  sd: 'sd-PK',
  pa: 'pa-PK'
};

/**
 * Custom hook for Speech-to-Text using the Web Speech API.
 * Provides voice input functionality with language support.
 * Supports: en, ur, sd, pa
 *
 * IMPORTANT: `transcript` always holds the COMPLETE recognised text so far
 * (all finalised segments + the latest interim segment). Consumers should
 * treat it as the full replacement value, NOT something to append.
 */
export function useSpeechRecognition() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const recognitionRef = useRef(null);
  // Accumulates text from finalised result segments so we never lose them
  // when a new interim result arrives.
  const finalTranscriptRef = useRef('');

  const startListening = useCallback((language = 'en') => {
    // Check browser support
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in your browser. Please use Chrome or Edge.');
      return;
    }

    // Reset accumulated final text for the new session
    finalTranscriptRef.current = '';
    setTranscript('');

    // Get the ordered list of language codes to try
    const langCodes = STT_LANG_CODES[language] || STT_LANG_CODES.en;
    // We'll use the first code; if it fails with language-not-supported
    // we retry with the next code in the chain.
    let codeIndex = 0;

    const attemptRecognition = (idx) => {
      const recognition = new SpeechRecognition();
      recognition.lang = langCodes[idx];
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;

      recognition.onstart = () => setIsListening(true);

      recognition.onresult = (event) => {
        // Separate final and interim results to avoid duplication.
        let finalPart = '';
        let interimPart = '';

        for (let i = 0; i < event.results.length; i++) {
          const resultText = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalPart += resultText;
          } else {
            interimPart += resultText;
          }
        }

        // Store finalised text so far
        if (finalPart) {
          finalTranscriptRef.current = finalPart;
        }

        // Expose the combined clean transcript (finals + latest interim)
        const combined = (finalTranscriptRef.current + ' ' + interimPart).trim();
        setTranscript(combined);
      };

      recognition.onerror = (event) => {
        console.error(`Speech recognition error (${langCodes[idx]}):`, event.error);
        // If language not supported, try next fallback code
        if (event.error === 'language-not-supported' && idx + 1 < langCodes.length) {
          console.log(`Falling back to ${langCodes[idx + 1]} for speech recognition`);
          attemptRecognition(idx + 1);
          return;
        }
        setIsListening(false);
      };

      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      recognition.start();
    };

    attemptRecognition(codeIndex);
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  }, []);

  return { isListening, transcript, startListening, stopListening, setTranscript };
}

/**
 * Strips markdown formatting from text so TTS sounds natural.
 * Removes: tables, bold/italic markers, links, headers, blockquotes,
 * horizontal rules, emojis (optional), and extra whitespace.
 */
function cleanTextForSpeech(text) {
  let clean = text;

  // Remove full markdown table rows (lines with | delimiters)
  // This catches header rows, separator rows (|---|---|), and data rows
  clean = clean.replace(/^\|.*\|$/gm, '');

  // Remove table separator lines (e.g., |--------|---------|)
  clean = clean.replace(/^[\s|:-]+$/gm, '');

  // Remove markdown headers (##, ###, etc.)
  clean = clean.replace(/^#{1,6}\s*/gm, '');

  // Remove bold markers (**text** or __text__)
  clean = clean.replace(/\*\*(.+?)\*\*/g, '$1');
  clean = clean.replace(/__(.+?)__/g, '$1');

  // Remove italic markers (*text* or _text_)
  clean = clean.replace(/\*(.+?)\*/g, '$1');
  clean = clean.replace(/_(.+?)_/g, '$1');

  // Remove inline code backticks
  clean = clean.replace(/`(.+?)`/g, '$1');

  // Remove markdown links [text](url)
  clean = clean.replace(/\[(.+?)\]\(.+?\)/g, '$1');

  // Remove blockquote markers
  clean = clean.replace(/^>\s*/gm, '');

  // Remove horizontal rules (---, ***, ___)
  clean = clean.replace(/^[-*_]{3,}$/gm, '');

  // Remove list markers (-, *, numbered)
  clean = clean.replace(/^[\s]*[-*]\s+/gm, '');
  clean = clean.replace(/^[\s]*\d+\.\s+/gm, '');

  // Remove checkboxes
  clean = clean.replace(/\[[ x✅]\]\s*/gi, '');

  // Remove leftover pipe characters from partially removed tables
  clean = clean.replace(/\|/g, '');

  // Collapse multiple newlines into a single pause
  clean = clean.replace(/\n{2,}/g, '. ');
  clean = clean.replace(/\n/g, '. ');

  // Remove multiple spaces
  clean = clean.replace(/\s{2,}/g, ' ');

  // Remove leading/trailing dots and spaces
  clean = clean.replace(/^[\s.]+/, '').replace(/[\s.]+$/, '');

  return clean.trim();
}

/**
 * Custom hook for Text-to-Speech using the Web Speech API.
 * Reads AI responses aloud with language support.
 * Cleans markdown/tables from text before speaking.
 * Attempts to find a native voice for the selected language.
 * Supports: en, ur, sd, pa
 */
export function useTextToSpeech() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const utteranceRef = useRef(null);

  const speak = useCallback((text, language = 'en') => {
    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    // Clean markdown/tables so TTS doesn't say "dash dash dash"
    const cleanedText = cleanTextForSpeech(text);
    if (!cleanedText) return; // nothing to speak

    const langCode = TTS_LANG_CODES[language] || TTS_LANG_CODES.en;
    const utterance = new SpeechSynthesisUtterance(cleanedText);
    utterance.lang = langCode;

    // Try to find a voice that matches the language
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      // First try exact match (e.g., "ur-PK")
      let voice = voices.find(v => v.lang === langCode);

      // Then try prefix match (e.g., "ur")
      if (!voice) {
        const prefix = langCode.split('-')[0];
        voice = voices.find(v => v.lang.startsWith(prefix));
      }

      // For Sindhi/Punjabi: fall back to Urdu voice if no native voice available
      if (!voice && (language === 'sd' || language === 'pa')) {
        voice = voices.find(v => v.lang === 'ur-PK') ||
                voices.find(v => v.lang.startsWith('ur'));
      }

      // For Hindi fallback for Punjabi (Hindi is closer than English)
      if (!voice && language === 'pa') {
        voice = voices.find(v => v.lang.startsWith('hi'));
      }

      if (voice) {
        utterance.voice = voice;
      }
    }

    // Slower rate for regional languages (clearer for farmers)
    utterance.rate = language === 'en' ? 0.9 : 0.85;
    utterance.pitch = 1;
    utterance.volume = 1;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  }, []);

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, []);

  return { isSpeaking, speak, stopSpeaking };
}
