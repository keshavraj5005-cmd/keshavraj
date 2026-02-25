/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Mic, 
  MicOff, 
  Volume2, 
  VolumeX, 
  BookOpen, 
  MessageSquare, 
  Settings, 
  History, 
  Send, 
  Sparkles,
  ChevronRight,
  Languages,
  User,
  Play,
  Square
} from 'lucide-react';
import Markdown from 'react-markdown';
import { cn } from './lib/utils';
import { getGeminiResponse, generateSpeech, transcribeAudio } from './services/geminiService';

type Message = {
  role: 'user' | 'model';
  content: string;
  audio?: string;
  timestamp: number;
};

type VoiceType = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export default function App() {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [selectedVoice, setSelectedVoice] = useState<VoiceType>('Kore');
  const [activeTab, setActiveTab] = useState<'chat' | 'lessons' | 'history'>('chat');
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await handleAudioInput(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Error accessing microphone:", err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  const handleAudioInput = async (blob: Blob) => {
    setIsProcessing(true);
    try {
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onloadend = async () => {
        const base64Audio = (reader.result as string).split(',')[1];
        const transcription = await transcribeAudio(base64Audio, 'audio/webm');
        if (transcription) {
          await sendMessage(transcription);
        }
      };
    } catch (err) {
      console.error("Error processing audio:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const sendMessage = async (text: string) => {
    if (!text.trim()) return;

    const userMessage: Message = {
      role: 'user',
      content: text,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsProcessing(true);

    try {
      const history = messages.map(m => ({
        role: m.role,
        parts: [{ text: m.content }]
      }));

      const response = await getGeminiResponse(text, history);
      const aiContent = response.text || "I'm sorry, I couldn't process that.";
      
      let audioBase64 = undefined;
      if (voiceEnabled) {
        audioBase64 = await generateSpeech(aiContent, selectedVoice);
      }

      const aiMessage: Message = {
        role: 'model',
        content: aiContent,
        audio: audioBase64,
        timestamp: Date.now()
      };

      setMessages(prev => [...prev, aiMessage]);

      if (audioBase64) {
        playAudio(audioBase64);
      }
    } catch (err) {
      console.error("Error sending message:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const playAudio = (base64: string) => {
    const audio = new Audio(`data:audio/mp3;base64,${base64}`);
    audio.play();
  };

  return (
    <div className="flex flex-col h-screen bg-[#fbfbf9]">
      {/* Header */}
      <header className="h-16 border-b border-zinc-200 bg-white/80 backdrop-blur-md flex items-center justify-between px-6 sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-india-saffron rounded-xl flex items-center justify-center shadow-lg shadow-india-saffron/20">
            <Languages className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-zinc-900">India AI helpful teaching</h1>
            <p className="text-[10px] uppercase tracking-widest font-semibold text-zinc-400">Language Assistant</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button 
            onClick={() => setVoiceEnabled(!voiceEnabled)}
            className={cn(
              "p-2 rounded-full transition-all",
              voiceEnabled ? "bg-india-saffron/10 text-india-saffron" : "bg-zinc-100 text-zinc-400"
            )}
          >
            {voiceEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
          <div className="h-8 w-[1px] bg-zinc-200" />
          <div className="flex items-center gap-2 bg-zinc-100 p-1 rounded-lg">
            {(['Kore', 'Puck', 'Zephyr'] as VoiceType[]).map((v) => (
              <button
                key={v}
                onClick={() => setSelectedVoice(v)}
                className={cn(
                  "px-3 py-1 text-xs font-medium rounded-md transition-all",
                  selectedVoice === v ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-700"
                )}
              >
                {v === 'Kore' ? 'Female' : v === 'Puck' ? 'Male' : 'Soft'}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <nav className="w-20 border-r border-zinc-200 bg-white flex flex-col items-center py-8 gap-8">
          <button 
            onClick={() => setActiveTab('chat')}
            className={cn(
              "p-3 rounded-2xl transition-all",
              activeTab === 'chat' ? "bg-zinc-900 text-white shadow-xl" : "text-zinc-400 hover:bg-zinc-50 hover:text-zinc-600"
            )}
          >
            <MessageSquare size={24} />
          </button>
          <button 
            onClick={() => setActiveTab('lessons')}
            className={cn(
              "p-3 rounded-2xl transition-all",
              activeTab === 'lessons' ? "bg-zinc-900 text-white shadow-xl" : "text-zinc-400 hover:bg-zinc-50 hover:text-zinc-600"
            )}
          >
            <BookOpen size={24} />
          </button>
          <button 
            onClick={() => setActiveTab('history')}
            className={cn(
              "p-3 rounded-2xl transition-all",
              activeTab === 'history' ? "bg-zinc-900 text-white shadow-xl" : "text-zinc-400 hover:bg-zinc-50 hover:text-zinc-600"
            )}
          >
            <History size={24} />
          </button>
          <div className="mt-auto">
            <button className="p-3 text-zinc-400 hover:text-zinc-600">
              <Settings size={24} />
            </button>
          </div>
        </nav>

        {/* Content Area */}
        <div className="flex-1 flex flex-col relative bg-zinc-50/30">
          <div 
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth"
          >
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-6">
                <div className="w-20 h-20 bg-white rounded-3xl shadow-2xl flex items-center justify-center animate-pulse">
                  <Sparkles className="text-india-saffron w-10 h-10" />
                </div>
                <div>
                  <h2 className="font-display text-3xl font-bold text-zinc-900">Namaste!</h2>
                  <p className="text-zinc-500 mt-2 leading-relaxed">
                    Main aapka India AI helpful teaching assistant hoon. Aap mujhse English sikh sakte hain ya kisi bhi topic par baat kar sakte hain.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 w-full">
                  <button 
                    onClick={() => sendMessage("Mujhe English sikhni hai, shuru karein?")}
                    className="flex items-center justify-between p-4 bg-white border border-zinc-200 rounded-2xl hover:border-india-saffron hover:bg-india-saffron/5 transition-all group"
                  >
                    <span className="text-sm font-medium text-zinc-700">Start English Learning</span>
                    <ChevronRight size={18} className="text-zinc-400 group-hover:text-india-saffron" />
                  </button>
                  <button 
                    onClick={() => sendMessage("Aaj ka daily lesson kya hai?")}
                    className="flex items-center justify-between p-4 bg-white border border-zinc-200 rounded-2xl hover:border-india-saffron hover:bg-india-saffron/5 transition-all group"
                  >
                    <span className="text-sm font-medium text-zinc-700">Daily Lesson</span>
                    <ChevronRight size={18} className="text-zinc-400 group-hover:text-india-saffron" />
                  </button>
                </div>
              </div>
            )}

            <AnimatePresence mode="popLayout">
              {messages.map((msg) => (
                <motion.div
                  key={msg.timestamp}
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className={cn(
                    "flex w-full",
                    msg.role === 'user' ? "justify-end" : "justify-start"
                  )}
                >
                  <div className={cn(
                    "max-w-[80%] p-4 rounded-2xl shadow-sm",
                    msg.role === 'user' 
                      ? "bg-zinc-900 text-white rounded-tr-none" 
                      : "bg-white border border-zinc-200 text-zinc-800 rounded-tl-none"
                  )}>
                    {msg.role === 'model' && (
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-6 h-6 bg-india-saffron/10 rounded-full flex items-center justify-center">
                          <Sparkles size={12} className="text-india-saffron" />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">India AI helpful teaching</span>
                        {msg.audio && (
                          <button 
                            onClick={() => playAudio(msg.audio!)}
                            className="ml-auto p-1 hover:bg-zinc-100 rounded-md transition-colors"
                          >
                            <Volume2 size={14} className="text-india-saffron" />
                          </button>
                        )}
                      </div>
                    )}
                    <div className="prose prose-sm max-w-none prose-zinc">
                      <Markdown>{msg.content}</Markdown>
                    </div>
                    <div className="mt-2 text-[10px] opacity-50 text-right">
                      {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {isProcessing && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex justify-start"
              >
                <div className="bg-white border border-zinc-200 p-4 rounded-2xl rounded-tl-none shadow-sm flex items-center gap-3">
                  <div className="flex gap-1">
                    <div className="w-1.5 h-1.5 bg-india-saffron rounded-full animate-bounce [animation-delay:-0.3s]" />
                    <div className="w-1.5 h-1.5 bg-india-saffron rounded-full animate-bounce [animation-delay:-0.15s]" />
                    <div className="w-1.5 h-1.5 bg-india-saffron rounded-full animate-bounce" />
                  </div>
                  <span className="text-xs font-medium text-zinc-400">Thinking...</span>
                </div>
              </motion.div>
            )}
          </div>

          {/* Input Area */}
          <div className="p-6 bg-white border-t border-zinc-200">
            <div className="max-w-4xl mx-auto flex items-end gap-4">
              <div className="flex-1 relative">
                <textarea
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage(inputText);
                    }
                  }}
                  placeholder="Type a message or ask for a lesson..."
                  className="w-full bg-zinc-100 border-none rounded-2xl px-4 py-3 pr-12 text-sm focus:ring-2 focus:ring-india-saffron/20 transition-all resize-none min-h-[52px] max-h-32"
                  rows={1}
                />
                <button 
                  onClick={() => sendMessage(inputText)}
                  disabled={!inputText.trim() || isProcessing}
                  className="absolute right-2 bottom-2 p-2 text-india-saffron disabled:text-zinc-300 transition-colors"
                >
                  <Send size={20} />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onMouseDown={startRecording}
                  onMouseUp={stopRecording}
                  onMouseLeave={stopRecording}
                  className={cn(
                    "w-14 h-14 rounded-2xl flex items-center justify-center transition-all shadow-lg",
                    isRecording 
                      ? "bg-red-500 text-white scale-110 shadow-red-500/30" 
                      : "bg-india-saffron text-white hover:bg-orange-600 shadow-india-saffron/30"
                  )}
                >
                  {isRecording ? <Square size={24} /> : <Mic size={24} />}
                </button>
              </div>
            </div>
            
            <div className="mt-4 flex justify-center">
              {isRecording ? (
                <div className="flex items-center gap-3 text-red-500 font-medium text-sm">
                  <div className="audio-visualizer">
                    {[...Array(8)].map((_, i) => (
                      <div 
                        key={i} 
                        className="visualizer-bar bg-red-500" 
                        style={{ animationDelay: `${i * 0.1}s`, height: `${Math.random() * 20 + 10}px` }} 
                      />
                    ))}
                  </div>
                  Listening...
                </div>
              ) : (
                <p className="text-[10px] text-zinc-400 uppercase tracking-widest font-bold">
                  Hold the mic to speak in Hindi or English
                </p>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
