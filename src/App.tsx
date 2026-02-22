import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, 
  Image as ImageIcon, 
  Search, 
  Sparkles, 
  User, 
  Bot, 
  Loader2, 
  Plus, 
  History,
  ExternalLink,
  ChevronRight,
  Globe
} from 'lucide-react';
import Markdown from 'react-markdown';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { chatWithGemini, generateImage } from './services/gemini';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  type: 'text' | 'image';
  timestamp: Date;
  sources?: { uri: string; title: string }[];
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [useSearch, setUseSearch] = useState(false);
  const [mode, setMode] = useState<'chat' | 'image' | 'creator'>('chat');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      type: 'text',
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      if (mode === 'image') {
        const imageUrl = await generateImage(input);
        if (imageUrl) {
          const assistantMessage: Message = {
            id: (Date.now() + 1).toString(),
            role: 'assistant',
            content: imageUrl,
            type: 'image',
            timestamp: new Date(),
          };
          setMessages(prev => [...prev, assistantMessage]);
        } else {
          throw new Error('Failed to generate image');
        }
      } else {
        const history = messages.map(m => ({
          role: m.role === 'user' ? 'user' : 'model',
          parts: [{ text: m.content }]
        }));

        const response = await chatWithGemini(input, history, useSearch, mode);
        
        const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks
          ?.filter(chunk => chunk.web)
          ?.map(chunk => ({
            uri: chunk.web!.uri,
            title: chunk.web!.title || 'Источник'
          }));

        const assistantMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: response.text || 'Произошла ошибка при обработке вашего запроса.',
          type: 'text',
          timestamp: new Date(),
          sources: sources
        };
        setMessages(prev => [...prev, assistantMessage]);
      }
    } catch (error) {
      console.error('Error:', error);
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Извините, произошла ошибка. Пожалуйста, попробуйте еще раз.',
        type: 'text',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen bg-[#fbfbf9] font-sans overflow-hidden">
      {/* Sidebar */}
      <aside className="w-72 border-r border-zinc-200 flex flex-col bg-white hidden md:flex">
        <div className="p-6 flex items-center gap-3">
          <div className="w-8 h-8 bg-zinc-900 rounded-lg flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <h1 className="font-serif italic text-xl font-bold tracking-tight">ШАХ ИИ</h1>
        </div>

        <div className="px-4 mb-4">
          <button 
            onClick={() => setMessages([])}
            className="w-full flex items-center gap-2 px-4 py-2.5 bg-zinc-900 text-white rounded-xl text-sm font-medium hover:bg-zinc-800 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Новая сессия
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 space-y-1">
          <div className="py-2 px-4 text-[10px] uppercase tracking-widest font-bold text-zinc-400">
            История
          </div>
          {messages.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-xs text-zinc-400 italic">История пуста</p>
            </div>
          ) : (
            <div className="group flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-zinc-50 cursor-pointer transition-all border border-transparent hover:border-zinc-100">
              <History className="w-4 h-4 text-zinc-400" />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-zinc-600 truncate font-medium">Текущий диалог</p>
                <p className="text-[10px] text-zinc-400 uppercase tracking-tighter">{messages.length} сообщений</p>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-zinc-100">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center">
              <User className="w-4 h-4 text-zinc-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-zinc-900 truncate">Пользователь</p>
              <p className="text-xs text-zinc-500">Бесплатный тариф</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative min-w-0">
        {/* Header */}
        <header className="h-16 border-b border-zinc-100 bg-white/80 backdrop-blur-md flex items-center justify-between px-6 sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <div className="flex bg-zinc-100 p-1 rounded-xl">
              <button 
                onClick={() => setMode('chat')}
                className={cn(
                  "px-4 py-1.5 rounded-lg text-xs font-semibold transition-all",
                  mode === 'chat' ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-700"
                )}
              >
                Чат
              </button>
              <button 
                onClick={() => setMode('creator')}
                className={cn(
                  "px-4 py-1.5 rounded-lg text-xs font-semibold transition-all",
                  mode === 'creator' ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-700"
                )}
              >
                Создатель
              </button>
              <button 
                onClick={() => setMode('image')}
                className={cn(
                  "px-4 py-1.5 rounded-lg text-xs font-semibold transition-all",
                  mode === 'image' ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-700"
                )}
              >
                Студия
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
             <button 
              onClick={() => setUseSearch(!useSearch)}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border",
                useSearch 
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                  : "bg-white text-zinc-500 border-zinc-200 hover:border-zinc-300"
              )}
            >
              <Globe className={cn("w-3.5 h-3.5", useSearch && "animate-pulse")} />
              Поиск в сети
            </button>
          </div>
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center max-w-2xl mx-auto text-center space-y-6">
              <div className="w-16 h-16 bg-zinc-900 rounded-2xl flex items-center justify-center mb-4">
                <Sparkles className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-4xl font-serif font-bold tracking-tight text-zinc-900">
                {mode === 'creator' ? 'Что мы создадим сегодня?' : 'Чем я могу помочь?'}
              </h2>
              <p className="text-zinc-500 text-lg max-w-md">
                {mode === 'creator' 
                  ? 'Режим Создателя: разработка игр и приложений на HTML, Python и мобильных платформ.' 
                  : 'ШАХ ИИ — ваш универсальный помощник на базе Gemini 3.'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full mt-8">
                {mode === 'creator' ? (
                  <>
                    <button onClick={() => setInput("Создай игру 'Змейка' на одном HTML файле с красивым дизайном")} className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-zinc-200 hover:border-zinc-900 transition-all text-left group">
                      <div className="w-8 h-8 rounded-lg bg-zinc-50 flex items-center justify-center group-hover:bg-zinc-900 group-hover:text-white transition-colors"><Plus className="w-4 h-4" /></div>
                      <span className="text-sm font-medium text-zinc-700">Игра "Змейка" (HTML)</span>
                    </button>
                    <button onClick={() => setInput("Напиши калькулятор на Python с использованием библиотеки Tkinter")} className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-zinc-200 hover:border-zinc-900 transition-all text-left group">
                      <div className="w-8 h-8 rounded-lg bg-zinc-50 flex items-center justify-center group-hover:bg-zinc-900 group-hover:text-white transition-colors"><Plus className="w-4 h-4" /></div>
                      <span className="text-sm font-medium text-zinc-700">Калькулятор (Python)</span>
                    </button>
                    <button onClick={() => setInput("Создай шаблон мобильного приложения для списка дел на React Native")} className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-zinc-200 hover:border-zinc-900 transition-all text-left group">
                      <div className="w-8 h-8 rounded-lg bg-zinc-50 flex items-center justify-center group-hover:bg-zinc-900 group-hover:text-white transition-colors"><Plus className="w-4 h-4" /></div>
                      <span className="text-sm font-medium text-zinc-700">Мобильное приложение (APK/RN)</span>
                    </button>
                    <button onClick={() => setInput("Напиши простую 2D игру на Python с Pygame")} className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-zinc-200 hover:border-zinc-900 transition-all text-left group">
                      <div className="w-8 h-8 rounded-lg bg-zinc-50 flex items-center justify-center group-hover:bg-zinc-900 group-hover:text-white transition-colors"><Plus className="w-4 h-4" /></div>
                      <span className="text-sm font-medium text-zinc-700">2D Игра (Pygame)</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={() => setInput("Последние новости технологий")} className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-zinc-200 hover:border-zinc-900 transition-all text-left group">
                      <div className="w-8 h-8 rounded-lg bg-zinc-50 flex items-center justify-center group-hover:bg-zinc-900 group-hover:text-white transition-colors"><Search className="w-4 h-4" /></div>
                      <span className="text-sm font-medium text-zinc-700">Новости технологий</span>
                    </button>
                    <button onClick={() => { setMode('image'); setInput("Футуристический город в стиле киберпанк, 4k, высокая детализация"); }} className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-zinc-200 hover:border-zinc-900 transition-all text-left group">
                      <div className="w-8 h-8 rounded-lg bg-zinc-50 flex items-center justify-center group-hover:bg-zinc-900 group-hover:text-white transition-colors"><ImageIcon className="w-4 h-4" /></div>
                      <span className="text-sm font-medium text-zinc-700">Генерация арта</span>
                    </button>
                    <button onClick={() => setInput("Напиши стихотворение о космосе")} className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-zinc-200 hover:border-zinc-900 transition-all text-left group">
                      <div className="w-8 h-8 rounded-lg bg-zinc-50 flex items-center justify-center group-hover:bg-zinc-900 group-hover:text-white transition-colors"><Sparkles className="w-4 h-4" /></div>
                      <span className="text-sm font-medium text-zinc-700">Творчество</span>
                    </button>
                    <button onClick={() => setInput("Объясни теорию относительности простыми словами")} className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-zinc-200 hover:border-zinc-900 transition-all text-left group">
                      <div className="w-8 h-8 rounded-lg bg-zinc-50 flex items-center justify-center group-hover:bg-zinc-900 group-hover:text-white transition-colors"><Bot className="w-4 h-4" /></div>
                      <span className="text-sm font-medium text-zinc-700">Обучение</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto w-full space-y-8 pb-32">
              {messages.map((message) => (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={message.id}
                  className={cn(
                    "flex gap-4",
                    message.role === 'user' ? "flex-row-reverse" : "flex-row"
                  )}
                >
                  <div className={cn(
                    "w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center",
                    message.role === 'user' ? "bg-zinc-900 text-white" : "bg-white border border-zinc-200 text-zinc-900"
                  )}>
                    {message.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                  <div className={cn(
                    "flex-1 space-y-2",
                    message.role === 'user' ? "text-right" : "text-left"
                  )}>
                    <div className={cn(
                      "inline-block rounded-2xl px-4 py-3 text-sm max-w-full",
                      message.role === 'user' 
                        ? "bg-zinc-900 text-white" 
                        : "bg-white border border-zinc-100 shadow-sm text-zinc-800"
                    )}>
                      {message.type === 'image' ? (
                        <div className="space-y-3">
                          <img 
                            src={message.content} 
                            alt="Generated" 
                            className="rounded-xl w-full max-w-md shadow-lg"
                            referrerPolicy="no-referrer"
                          />
                          <p className="text-xs text-zinc-400 italic">Сгенерировано ШАХ ИИ</p>
                        </div>
                      ) : (
                        <div className="markdown-body">
                          <Markdown>{message.content}</Markdown>
                        </div>
                      )}
                    </div>
                    
                    {message.sources && message.sources.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {message.sources.map((source, i) => (
                          <a 
                            key={i}
                            href={source.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 px-2 py-1 bg-zinc-100 hover:bg-zinc-200 rounded-md text-[10px] font-medium text-zinc-600 transition-colors"
                          >
                            <ExternalLink className="w-2.5 h-2.5" />
                            {source.title}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
              {isLoading && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex gap-4"
                >
                  <div className="w-8 h-8 rounded-lg bg-white border border-zinc-200 flex items-center justify-center">
                    <Bot className="w-4 h-4 text-zinc-400" />
                  </div>
                  <div className="flex items-center gap-2 text-zinc-400">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-xs font-medium italic">ШАХ ИИ думает...</span>
                  </div>
                </motion.div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-[#fbfbf9] via-[#fbfbf9] to-transparent">
          <div className="max-w-3xl mx-auto">
            <div className="relative group">
              <div className="absolute inset-0 bg-zinc-900/5 blur-xl group-focus-within:bg-zinc-900/10 transition-all rounded-3xl" />
              <div className="relative bg-white border border-zinc-200 rounded-3xl shadow-xl overflow-hidden focus-within:border-zinc-900 transition-all">
                <div className="flex items-end p-2 pl-4">
                  <textarea
                    rows={1}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder={
                      mode === 'chat' ? "Спросите о чем угодно..." : 
                      mode === 'creator' ? "Опишите игру или приложение..." :
                      "Опишите изображение..."
                    }
                    className="flex-1 bg-transparent border-none focus:ring-0 text-sm py-3 resize-none max-h-48"
                  />
                  <div className="flex items-center gap-2 p-2">
                    <button 
                      onClick={() => setMode(mode === 'chat' ? 'creator' : mode === 'creator' ? 'image' : 'chat')}
                      className={cn(
                        "p-2 rounded-xl transition-all",
                        mode !== 'chat' ? "bg-zinc-900 text-white" : "text-zinc-400 hover:bg-zinc-100"
                      )}
                      title="Сменить режим"
                    >
                      {mode === 'chat' ? <Plus className="w-5 h-5" /> : mode === 'creator' ? <ImageIcon className="w-5 h-5" /> : <Bot className="w-5 h-5" />}
                    </button>
                    <button 
                      onClick={handleSend}
                      disabled={!input.trim() || isLoading}
                      className={cn(
                        "p-2 rounded-xl transition-all",
                        input.trim() && !isLoading 
                          ? "bg-zinc-900 text-white shadow-lg shadow-zinc-900/20" 
                          : "bg-zinc-100 text-zinc-300"
                      )}
                    >
                      {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                    </button>
                  </div>
                </div>
                <div className="px-4 py-2 bg-zinc-50 border-t border-zinc-100 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      <Sparkles className="w-3 h-3" />
                      {mode === 'chat' ? 'Gemini 3 Flash' : mode === 'creator' ? 'Режим Создателя' : 'Gemini 2.5 Image'}
                    </div>
                  </div>
                  <div className="text-[10px] text-zinc-400 font-medium">
                    Enter для отправки
                  </div>
                </div>
              </div>
            </div>
            <p className="text-center text-[10px] text-zinc-400 mt-4 uppercase tracking-widest font-bold">
              ШАХ ИИ • Создано на базе Google Gemini
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
