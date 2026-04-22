import { useState, useRef, useEffect, useCallback } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import ChatMessage from './components/ChatMessage';
import ChatInput from './components/ChatInput';
import TypingIndicator from './components/TypingIndicator';
import WelcomeScreen from './components/WelcomeScreen';
import SuggestionChips from './components/SuggestionChips';
import VoiceVisualizer from './components/VoiceVisualizer';
import { useSpeechRecognition, useTextToSpeech } from './hooks/useSpeech';
import {
  getSimulatedResponse,
  suggestions,
  urduSuggestions,
  sindhiSuggestions,
  punjabiSuggestions
} from './data/responses';
import './App.css';

// ─── Suggestion map per language ─────────────────────────────
const suggestionMap = {
  en: suggestions,
  ur: urduSuggestions,
  sd: sindhiSuggestions,
  pa: punjabiSuggestions
};

/**
 * Generates a short title from the first user message in a chat.
 */
function generateChatTitle(messages) {
  const firstUserMsg = messages.find(m => m.role === 'user');
  if (!firstUserMsg) return 'New Chat';
  const text = firstUserMsg.text;
  return text.length > 35 ? text.slice(0, 35) + '…' : text;
}

/**
 * Main Application Component
 * Orchestrates the chatbot UI, handling messages, voice I/O, and language switching.
 * Supports: English, Urdu, Sindhi, Punjabi
 */
export default function App() {
  // ─── Chat session state ─────────────────────────────────────
  const [messages, setMessages] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null); // null = new empty chat
  const [chatHistory, setChatHistory] = useState([]);      // array of { id, title, date, messages }

  // ─── UI state ───────────────────────────────────────────────
  const [isTyping, setIsTyping] = useState(false);
  const [language, setLanguage] = useState('en');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // ─── Refs ───────────────────────────────────────────────────
  const chatEndRef = useRef(null);
  const chatAreaRef = useRef(null);

  // ─── Custom Hooks ──────────────────────────────────────────
  const { isListening, transcript, startListening, stopListening, setTranscript } = useSpeechRecognition();
  const { isSpeaking, speak, stopSpeaking } = useTextToSpeech();

  // ─── RTL check ─────────────────────────────────────────────
  const isRTL = ['ur', 'sd', 'pa'].includes(language);

  // ─── Auto-scroll to latest message ─────────────────────────
  useEffect(() => {
    if (chatAreaRef.current) {
      chatAreaRef.current.scrollTo({
        top: chatAreaRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages, isTyping]);

  // ─── Get current timestamp ─────────────────────────────────
  const getTimestamp = () => {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // ─── Get today's date label ────────────────────────────────
  const getDateLabel = () => {
    const now = new Date();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (now >= today) return 'Today';
    if (now >= yesterday) return 'Yesterday';
    return now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  // ─── Save current chat to history (if it has messages) ─────
  const saveCurrentChat = useCallback(() => {
    if (messages.length === 0) return null;

    const chatId = activeChatId || Date.now();
    const title = generateChatTitle(messages);
    const date = getDateLabel();

    setChatHistory(prev => {
      // If this chat already exists in history, update it
      const existingIndex = prev.findIndex(c => c.id === chatId);
      const entry = { id: chatId, title, date, messages: [...messages] };

      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = entry;
        return updated;
      }
      // Add to the top
      return [entry, ...prev];
    });

    return chatId;
  }, [messages, activeChatId]);

  // ─── Handle New Chat ───────────────────────────────────────
  const handleNewChat = useCallback(() => {
    // Save current conversation first
    saveCurrentChat();
    // Clear messages and reset active chat
    setMessages([]);
    setActiveChatId(null);
    setIsTyping(false);
    // Close sidebar on mobile
    setSidebarOpen(false);
  }, [saveCurrentChat]);

  // ─── Handle selecting a chat from history ──────────────────
  const handleSelectChat = useCallback((chatId) => {
    // Save current chat before switching
    saveCurrentChat();

    // Find the selected chat
    const selectedChat = chatHistory.find(c => c.id === chatId);
    if (selectedChat) {
      setMessages([...selectedChat.messages]);
      setActiveChatId(chatId);
    }
    // Close sidebar on mobile
    setSidebarOpen(false);
  }, [chatHistory, saveCurrentChat]);

  // ─── Handle sending a message ──────────────────────────────
  const handleSend = useCallback((text) => {
    // If this is a fresh chat, assign it an ID
    if (!activeChatId) {
      setActiveChatId(Date.now());
    }

    // Add user message
    const userMessage = {
      id: Date.now(),
      role: 'user',
      text,
      time: getTimestamp()
    };
    setMessages(prev => [...prev, userMessage]);

    // Show typing indicator
    setIsTyping(true);

    // Simulate AI response delay (1.5–3 seconds for realism)
    const delay = 1500 + Math.random() * 1500;
    setTimeout(() => {
      const responseText = getSimulatedResponse(text, language);
      const aiMessage = {
        id: Date.now() + 1,
        role: 'ai',
        text: responseText,
        time: getTimestamp()
      };
      setMessages(prev => [...prev, aiMessage]);
      setIsTyping(false);
    }, delay);
  }, [language, activeChatId]);

  // ─── Handle suggestion click ───────────────────────────────
  const handleSuggestionSelect = useCallback((query) => {
    handleSend(query);
  }, [handleSend]);

  // ─── Handle TTS for individual messages ────────────────────
  const handleSpeak = useCallback((text) => {
    if (isSpeaking) {
      stopSpeaking();
    } else {
      speak(text, language);
    }
  }, [isSpeaking, speak, stopSpeaking, language]);

  // ─── Clear transcript after inserting ──────────────────────
  const handleTranscriptClear = useCallback(() => {
    setTranscript('');
  }, [setTranscript]);

  // ─── Handle language change ────────────────────────────────
  const handleLanguageChange = useCallback((lang) => {
    setLanguage(lang);
  }, []);

  // ─── Current suggestions based on language ────────────────
  const currentSuggestions = suggestionMap[language] || suggestions;

  return (
    <div className="app" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Background Decoration */}
      <div className="app__bg-decoration">
        <div className="app__bg-circle app__bg-circle--1" />
        <div className="app__bg-circle app__bg-circle--2" />
        <div className="app__bg-circle app__bg-circle--3" />
      </div>

      {/* Sidebar */}
      <Sidebar
        chatHistory={chatHistory}
        activeChatId={activeChatId}
        language={language}
        onLanguageChange={handleLanguageChange}
        onNewChat={handleNewChat}
        onSelectChat={handleSelectChat}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(prev => !prev)}
      />

      {/* Main Chat Area */}
      <main className="app__main">
        {/* Header with language toggle & offline indicator */}
        <Header
          language={language}
          onLanguageChange={handleLanguageChange}
          onMenuToggle={() => setSidebarOpen(prev => !prev)}
          onNewChat={handleNewChat}
          hasMessages={messages.length > 0}
        />

        {/* Chat Messages Area */}
        <div className="app__chat-area" ref={chatAreaRef}>
          {messages.length === 0 ? (
            // Show welcome screen when no messages
            <WelcomeScreen
              language={language}
              suggestions={currentSuggestions}
              onSuggestionSelect={handleSuggestionSelect}
            />
          ) : (
            <div className="app__messages">
              {messages.map((msg) => (
                <ChatMessage
                  key={msg.id}
                  message={msg}
                  onSpeak={handleSpeak}
                  isSpeaking={isSpeaking}
                  language={language}
                />
              ))}

              {/* Show suggestions after a few messages */}
              {messages.length > 0 && messages.length % 4 === 0 && !isTyping && (
                <SuggestionChips
                  suggestions={currentSuggestions}
                  onSelect={handleSuggestionSelect}
                  language={language}
                />
              )}

              {/* Typing Indicator */}
              {isTyping && <TypingIndicator language={language} />}

              {/* Invisible scroll anchor */}
              <div ref={chatEndRef} />
            </div>
          )}
        </div>

        {/* Chat Input */}
        <ChatInput
          onSend={handleSend}
          isListening={isListening}
          onVoiceStart={startListening}
          onVoiceStop={stopListening}
          voiceTranscript={transcript}
          onTranscriptClear={handleTranscriptClear}
          language={language}
          disabled={isTyping}
        />
      </main>

      {/* Voice Visualizer Overlay — now with live transcript */}
      <VoiceVisualizer
        isListening={isListening}
        language={language}
        onClose={stopListening}
        liveTranscript={transcript}
      />
    </div>
  );
}
