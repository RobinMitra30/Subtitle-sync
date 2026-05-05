import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Upload, 
  FileVideo, 
  Settings2, 
  Download, 
  Copy, 
  Check, 
  AlertCircle, 
  Loader2, 
  Trash2, 
  Subtitles as SubIcon, 
  Play, 
  Monitor, 
  Globe, 
  Zap, 
  CheckCircle2,
  History,
  LayoutDashboard,
  Clock,
  ChevronRight,
} from 'lucide-react';
import { generateSubtitles, parseSRT, Subtitle } from './services/geminiService';
import { cn } from './lib/utils';

type View = 'dashboard' | 'history' | 'settings';

interface HistoryItem {
  id: string;
  filename: string;
  srt: string;
  timestamp: number;
  language: string;
}

export default function App() {
  const [activeView, setActiveView] = useState<View>('dashboard');
  const [file, setFile] = useState<File | null>(null);
  const [processing, setProcessing] = useState(false);
  const [srt, setSrt] = useState<string>('');
  const [subtitles, setSubtitles] = useState<Subtitle[]>([]);
  const [language, setLanguage] = useState('English');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [autoSave, setAutoSave] = useState(true);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load history and settings from localStorage on mount
  useEffect(() => {
    const savedHistory = localStorage.getItem('substream_history');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error('Failed to parse history', e);
      }
    }

    const savedSettings = localStorage.getItem('substream_settings');
    if (savedSettings) {
      try {
        const { autoSave: savedAutoSave, language: savedLang } = JSON.parse(savedSettings);
        if (typeof savedAutoSave === 'boolean') setAutoSave(savedAutoSave);
        if (savedLang) setLanguage(savedLang);
      } catch (e) {}
    }
  }, []);

  // Save settings when they change
  useEffect(() => {
    localStorage.setItem('substream_settings', JSON.stringify({ autoSave, language }));
  }, [autoSave, language]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && droppedFile.type.startsWith('video/')) {
      setFile(droppedFile);
      setError(null);
    } else {
      setError('Please upload a valid video file.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setError(null);
    }
  };

  const startProcessing = async () => {
    if (!file) return;
    setProcessing(true);
    setSrt('');
    setSubtitles([]);
    setError(null);

    try {
      const result = await generateSubtitles(file, language);
      setSrt(result);
      setSubtitles(parseSRT(result));
      
      if (autoSave) {
        saveToHistory(file.name, result, language);
      }
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Transcription failed. Please try again.');
    } finally {
      setProcessing(false);
    }
  };

  const saveToHistory = (filename: string, srtContent: string, lang: string) => {
    const newItem: HistoryItem = {
      id: crypto.randomUUID(),
      filename,
      srt: srtContent,
      timestamp: Date.now(),
      language: lang
    };
    const updatedHistory = [newItem, ...history].slice(0, 50); // Keep last 50 items
    setHistory(updatedHistory);
    localStorage.setItem('substream_history', JSON.stringify(updatedHistory));
  };

  const deleteHistoryItem = (id: string) => {
    const updatedHistory = history.filter(item => item.id !== id);
    setHistory(updatedHistory);
    localStorage.setItem('substream_history', JSON.stringify(updatedHistory));
    if (file?.name === history.find(i => i.id === id)?.filename) {
      reset();
    }
  };

  const loadFromHistory = (item: HistoryItem) => {
    setSrt(item.srt);
    setSubtitles(parseSRT(item.srt));
    setLanguage(item.language);
    setActiveView('dashboard');
    // Mock a file object for the UI display
    setFile(new File([], item.filename, { type: 'video/mp4' })); 
  };

  const downloadSRT = (content: string = srt, filename: string = file?.name || 'subtitles') => {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename.split('.')[0]}.srt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const copyToClipboard = (content: string = srt) => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const reset = () => {
    setFile(null);
    setSrt('');
    setSubtitles([]);
    setError(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 font-sans text-slate-200 overflow-hidden">
      {/* Header Navigation */}
      <nav className="h-16 border-b border-slate-800 flex items-center justify-between px-8 bg-slate-900/50 shrink-0 z-50">
        <div className="flex items-center gap-3">
          <div 
            className="w-8 h-8 bg-indigo-500 flex items-center justify-center rounded-sm font-bold text-white shadow-lg shadow-indigo-500/20 cursor-pointer"
            onClick={() => setActiveView('dashboard')}
          >
            S
          </div>
          <span 
            className="text-lg font-semibold tracking-tight uppercase cursor-pointer"
            onClick={() => setActiveView('dashboard')}
          >
            SUBSYNC <span className="text-indigo-400">PRO</span>
          </span>
        </div>
        <div className="hidden md:flex items-center gap-6 text-sm text-slate-400 h-full">
          {[
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'history', label: 'Local History', icon: History },
            { id: 'settings', label: 'Settings', icon: Settings2 }
          ].map((view) => (
            <button
              key={view.id}
              onClick={() => setActiveView(view.id as View)}
              className={cn(
                "flex items-center gap-2 px-1 py-4 border-b-2 transition-all h-full",
                activeView === view.id 
                  ? "text-indigo-400 border-indigo-400" 
                  : "hover:text-white border-transparent"
              )}
            >
              <view.icon size={16} />
              {view.label}
            </button>
          ))}
          <div className="h-8 w-8 rounded-full bg-slate-800 border border-slate-700 hover:border-slate-600 transition-colors cursor-pointer ml-2"></div>
        </div>
      </nav>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden relative">
        <AnimatePresence mode="wait">
          {activeView === 'dashboard' && (
            <motion.main 
              key="dashboard"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="absolute inset-0 grid grid-cols-12 gap-px bg-slate-800"
            >
              {/* Left Sidebar: Configuration */}
              <section className="col-span-12 lg:col-span-4 bg-slate-950 p-6 md:p-8 flex flex-col gap-8 overflow-y-auto">
                <div className="space-y-4">
                  <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-400 flex items-center gap-2">
                    <Monitor size={14} />
                    Source Configuration
                  </h2>
                  <div 
                    className={cn(
                      "group relative border-2 border-dashed rounded-xl p-8 transition-all bg-slate-900/30 flex flex-col items-center gap-4 text-center cursor-pointer",
                      !file ? "border-slate-700 hover:border-indigo-500 hover:bg-slate-900/50" : "border-indigo-500/50 bg-indigo-500/5"
                    )}
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    onClick={() => !file && fileInputRef.current?.click()}
                  >
                    <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Upload className="w-6 h-6 text-slate-400" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-medium">Upload Video File</p>
                      <p className="text-xs text-slate-500">MP4, MKV, AVI up to 2GB</p>
                    </div>
                    <button className="theme-btn-primary">SELECT FILE</button>
                    <input 
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      accept="video/*"
                      className="hidden"
                    />
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                      <Globe size={14} />
                      Target Language
                    </label>
                    <select 
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="theme-select"
                    >
                      <option value="English">English (Auto-detect)</option>
                      <option value="Hindi">Hindi</option>
                      <option value="Spanish">Spanish</option>
                      <option value="German">German</option>
                      <option value="French">French</option>
                      <option value="Japanese">Japanese</option>
                    </select>
                  </div>

                  <div className="space-y-4 pt-4 border-t border-slate-900">
                    <div className="flex items-center justify-between group">
                      <span className="text-sm text-slate-300 group-hover:text-white transition-colors">Auto-punctuation</span>
                      <div className="w-10 h-5 bg-indigo-600 rounded-full relative cursor-pointer shadow-[0_0_8px_rgba(79,70,229,0.3)]">
                        <div className="absolute right-1 top-1 w-3 h-3 bg-white rounded-full"></div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between group">
                      <span className="text-sm text-slate-300 group-hover:text-white transition-colors">Noise Reduction</span>
                      <div className="w-10 h-5 bg-indigo-600 rounded-full relative cursor-pointer shadow-[0_0_8px_rgba(79,70,229,0.3)]">
                        <div className="absolute right-1 top-1 w-3 h-3 bg-white rounded-full"></div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-auto pt-6">
                  <div className="p-4 rounded-lg bg-indigo-900/20 border border-indigo-500/30 backdrop-blur-sm">
                    <div className="flex items-start gap-3">
                      <Zap size={16} className="text-indigo-400 mt-0.5" />
                      <p className="text-xs text-indigo-200 leading-relaxed">
                        Using <strong>Gemini-3-Flash</strong> models.<br/> 
                        GPU Acceleration: <span className="text-emerald-400">Active</span>
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              {/* Right Panel: Execution & Preview */}
              <section className="col-span-12 lg:col-span-8 bg-slate-900 p-6 md:p-8 flex flex-col gap-6 overflow-hidden relative">
                
                <AnimatePresence mode="wait">
                  {!srt && !processing && !file ? (
                    <motion.div 
                      key="empty-dash"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex-1 flex flex-col items-center justify-center text-center opacity-20 pointer-events-none"
                    >
                      <SubIcon size={120} strokeWidth={0.5} className="mb-8" />
                      <h3 className="text-2xl font-bold uppercase tracking-widest">Awaiting Input</h3>
                      <p className="text-sm mt-2">Configure video source to begin transcription</p>
                    </motion.div>
                  ) : (
                    <motion.div 
                      key="active-dash"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex flex-col gap-6 h-full"
                    >
                      {/* Active Progress Card */}
                      {file && (
                        <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 shadow-xl relative overflow-hidden group">
                          <div className="absolute inset-0 bg-indigo-500/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                          
                          <div className="flex justify-between items-start mb-6 relative">
                            <div className="flex gap-4">
                              <div className="p-3 bg-slate-900 rounded border border-slate-800">
                                <FileVideo className="text-indigo-500" />
                              </div>
                              <div>
                                <h3 className="font-semibold text-white tracking-tight">{file.name}</h3>
                                <p className="text-xs text-slate-500 uppercase tracking-tighter flex items-center gap-2">
                                  <span>{file.size > 0 ? (file.size / (1024 * 1024)).toFixed(2) + " MB" : ""}</span>
                                  <span className="w-1 h-1 rounded-full bg-slate-800" />
                                  <span>Processing Video Chunk</span>
                                </p>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              {processing ? (
                                <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 text-[10px] font-bold rounded border border-emerald-500/20 uppercase tracking-widest flex items-center gap-2">
                                  <Loader2 size={10} className="animate-spin" />
                                  Transcribing
                                </span>
                              ) : srt ? (
                                <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 text-[10px] font-bold rounded border border-emerald-500/20 uppercase tracking-widest flex items-center gap-2">
                                  <CheckCircle2 size={10} />
                                  Complete
                                </span>
                              ) : null}
                              <button 
                                onClick={reset}
                                className="p-1 text-slate-600 hover:text-red-500 transition-colors"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </div>

                          <div className="space-y-3 relative">
                            <div className="flex justify-between text-xs text-slate-400 font-mono">
                              <span>Task Progress</span>
                              <span className="text-indigo-400">{processing ? "Processing..." : srt ? "100.0%" : "Ready"}</span>
                            </div>
                            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                              <motion.div 
                                className="h-full bg-indigo-500 shadow-[0_0_12px_rgba(99,102,241,0.5)]"
                                animate={{ width: processing ? "68.4%" : srt ? "100%" : "0%" }}
                                transition={{ duration: processing ? 10 : 0.5, ease: "easeInOut" }}
                              />
                            </div>
                          </div>

                          {!srt && !processing && (
                            <motion.button 
                              initial={{ opacity: 0 }} 
                              animate={{ opacity: 1 }}
                              onClick={startProcessing}
                              className="w-full theme-btn-primary mt-6 py-3"
                            >
                              Start Processing
                            </motion.button>
                          )}
                        </div>
                      )}

                      {/* Subtitle Editor/Preview */}
                      <div className="flex-1 flex flex-col min-h-0">
                        <div className="flex items-center justify-between mb-4">
                          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Real-time Production Feed</h2>
                          <div className="flex gap-2">
                             {srt && (
                              <>
                                <button 
                                  onClick={() => copyToClipboard(srt)}
                                  className="theme-btn-secondary flex items-center gap-2"
                                >
                                  {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                                  {copied ? "COPIED" : "COPY TEXT"}
                                </button>
                                <button 
                                  onClick={() => downloadSRT(srt, file?.name || 'subtitles')}
                                  className="theme-btn-primary flex items-center gap-2"
                                >
                                  <Download size={14} />
                                  Download SRT
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        
                        <div className="flex-1 bg-black border border-slate-800 rounded-lg overflow-hidden flex flex-col font-mono text-[13px] leading-relaxed shadow-inner">
                          <div className="p-6 flex-1 overflow-y-auto space-y-6 text-slate-400">
                            {subtitles.length > 0 ? (
                              subtitles.map((sub, idx) => (
                                <motion.div 
                                  key={sub.id}
                                  initial={{ opacity: 0, x: -10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: idx * 0.05 }}
                                  className={cn(
                                    "group p-3 border-l-2 transition-all",
                                    idx === subtitles.length - 1 ? "border-indigo-500 bg-slate-900/50 text-slate-100" : "border-slate-800 hover:border-slate-600 opacity-60"
                                  )}
                                >
                                  <div className="flex items-center gap-3 mb-1 text-[11px]">
                                    <span className="text-indigo-400 font-bold">{sub.id}</span>
                                    <span className="text-slate-600">{sub.start} → {sub.end}</span>
                                  </div>
                                  <p className="tracking-tight">{sub.text}</p>
                                </motion.div>
                              ))
                            ) : processing ? (
                              <div className="h-full flex items-center justify-center gap-4 animate-pulse">
                                <span className="text-indigo-400">00:00:00,000</span>
                                <span className="text-slate-700 italic">[Transcription in progress...]</span>
                              </div>
                            ) : (
                              <div className="h-full flex flex-col items-center justify-center text-center opacity-10 uppercase tracking-widest italic select-none">
                                <p>Ready for playback stream</p>
                              </div>
                            )}
                          </div>
                          <div className="h-10 bg-slate-800/80 px-6 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-slate-500 border-t border-slate-700">
                            <div className="flex gap-4">
                              <span>Format: UTF-8</span>
                              <span>Stream: Stable</span>
                            </div>
                            <span>{subtitles.length} SEGMENTS DETECTED</span>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            </motion.main>
          )}

          {activeView === 'history' && (
            <motion.main 
              key="history"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.02 }}
              className="absolute inset-0 bg-slate-950 p-8 flex flex-col gap-8 overflow-y-auto"
            >
              <div className="max-w-4xl mx-auto w-full space-y-8">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-white tracking-tight">Local History</h2>
                    <p className="text-slate-500 mt-1">Access your previous transcriptions stored in the browser.</p>
                  </div>
                  <div className="px-4 py-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-sm flex items-center gap-2">
                    <Clock size={16} />
                    {history.length} Items Saved
                  </div>
                </div>

                {history.length === 0 ? (
                  <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-16 flex flex-col items-center justify-center text-center">
                    <History size={48} className="text-slate-700 mb-6" />
                    <h3 className="text-lg font-medium text-slate-400">No History Found</h3>
                    <p className="text-slate-600 text-sm max-w-sm mt-2">Transcribe your first video and it will automatically appear here for quick access later.</p>
                    <button 
                      onClick={() => setActiveView('dashboard')}
                      className="theme-btn-primary mt-8"
                    >
                      Start New Transcription
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {history.map((item) => (
                      <div 
                        key={item.id}
                        className="group bg-slate-900 border border-slate-800 rounded-xl p-5 hover:border-indigo-500/50 transition-all flex flex-col gap-4 shadow-lg hover:shadow-indigo-500/5"
                      >
                        <div className="flex justify-between items-start">
                          <div className="flex gap-4">
                            <div className="p-3 bg-slate-800 rounded-lg group-hover:bg-indigo-500/10 group-hover:text-indigo-500 transition-colors">
                              <FileVideo size={20} />
                            </div>
                            <div>
                              <h4 className="font-semibold text-slate-200 truncate max-w-[200px]">{item.filename}</h4>
                              <p className="text-[10px] text-slate-500 uppercase tracking-widest font-mono mt-1">
                                {new Date(item.timestamp).toLocaleDateString()} • {item.language}
                              </p>
                            </div>
                          </div>
                          <button 
                            onClick={() => deleteHistoryItem(item.id)}
                            className="p-1.5 text-slate-600 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        <div className="flex gap-2 pt-2 mt-auto">
                          <button 
                            onClick={() => loadFromHistory(item)}
                            className="flex-1 theme-btn-secondary py-2 flex items-center justify-center gap-2"
                          >
                            View Feed
                            <ChevronRight size={14} />
                          </button>
                          <button 
                            onClick={() => downloadSRT(item.srt, item.filename)}
                            className="p-2 border border-slate-700 hover:bg-slate-800 rounded transition-colors"
                            title="Download SRT"
                          >
                            <Download size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.main>
          )}

          {activeView === 'settings' && (
            <motion.main 
              key="settings"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="absolute inset-0 bg-slate-950 p-8 flex flex-col gap-8 overflow-y-auto"
            >
              <div className="max-w-2xl mx-auto w-full space-y-12 py-8">
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">System Settings</h2>
                  <p className="text-slate-500 mt-1">Personalize your transcription workspace and AI behavior.</p>
                </div>

                <div className="space-y-8">
                  {/* General */}
                  <section className="space-y-6">
                    <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-400">General Preferences</h3>
                    
                    <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800">
                      <div className="p-6 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-slate-200">Auto-save History</p>
                          <p className="text-xs text-slate-500 mt-1">Automatically save every successful transcription to Local History.</p>
                        </div>
                        <div 
                          onClick={() => setAutoSave(!autoSave)}
                          className={cn(
                            "w-12 h-6 rounded-full relative cursor-pointer transition-colors px-1 flex items-center",
                            autoSave ? "bg-indigo-600" : "bg-slate-700"
                          )}
                        >
                          <motion.div 
                            animate={{ x: autoSave ? 24 : 0 }}
                            className="w-4 h-4 bg-white rounded-full shadow-lg"
                          />
                        </div>
                      </div>

                      <div className="p-6 flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-slate-200">Default Target Language</p>
                          <p className="text-xs text-slate-500 mt-1">Primary language for the transcription engine.</p>
                        </div>
                        <select 
                          value={language}
                          onChange={(e) => setLanguage(e.target.value)}
                          className="theme-select w-40"
                        >
                          <option value="English">English</option>
                          <option value="Hindi">Hindi</option>
                          <option value="Spanish">Spanish</option>
                        </select>
                      </div>
                    </div>
                  </section>

                  {/* AI Engine */}
                  <section className="space-y-6">
                    <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-400">AI Transcription Engine</h3>
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-indigo-500/10 rounded">
                            <Zap size={18} className="text-indigo-400" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-200">Gemini-3-Flash-Preview</p>
                            <p className="text-xs text-slate-500 font-mono tracking-tighter uppercase mt-0.5">High Precision // Latency: Low</p>
                          </div>
                        </div>
                        <span className="px-2 py-1 bg-emerald-500/10 text-emerald-400 text-[10px] font-bold rounded border border-emerald-500/20">ACTIVE</span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        The current model is optimized for rapid speech-to-text conversion while maintaining world-class accuracy across multiple languages.
                      </p>
                    </div>
                  </section>

                  {/* Data Management */}
                  <section className="space-y-6">
                    <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-red-400">Privacy & Data</h3>
                    <div className="bg-slate-900 border border-red-500/10 rounded-xl p-6 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-slate-200">Clear Local Cache</p>
                        <p className="text-xs text-slate-500 mt-1">Permanently remove all items from Local History and reset settings.</p>
                      </div>
                      <button 
                        onClick={() => {
                          if (confirm('Are you sure you want to clear all history and settings?')) {
                            localStorage.removeItem('substream_history');
                            localStorage.removeItem('substream_settings');
                            setHistory([]);
                            reset();
                            alert('Local data cleared.');
                          }
                        }}
                        className="px-4 py-2 border border-red-500/20 hover:bg-red-500/10 text-red-500 text-xs font-bold rounded transition-colors"
                      >
                        WIPE DATA
                      </button>
                    </div>
                  </section>
                </div>

                <div className="flex justify-end">
                  <p className="text-[10px] font-mono text-slate-600 uppercase tracking-widest">
                    Build: 2026.05.05 // Runtime: Optimized
                  </p>
                </div>
              </div>
            </motion.main>
          )}
        </AnimatePresence>

        {error && (
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="absolute bottom-12 right-12 glass-card border-red-500/30 bg-red-950/20 p-4 max-w-sm flex items-start gap-4 backdrop-blur-xl z-[60] shadow-2xl rounded-xl"
          >
            <div className="p-2 bg-red-500/20 rounded">
              <AlertCircle size={20} className="text-red-500" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-red-500 uppercase tracking-wider mb-1">Processing Failure</h4>
              <p className="text-xs text-slate-300 leading-relaxed">{error}</p>
            </div>
            <button 
              onClick={() => setError(null)}
              className="text-slate-500 hover:text-white transition-colors"
            >
              <Check size={16} />
            </button>
          </motion.div>
        )}
      </div>

      {/* Footer Status Bar */}
      <footer className="h-10 bg-indigo-600 px-6 flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.2em] text-indigo-100 shrink-0 shadow-[0_-4px_20px_rgba(79,70,229,0.3)] z-50">
        <div className="flex gap-8 items-center">
          <div className="flex gap-2 items-center">
            <span className="opacity-60">Engine:</span>
            <span>GEMINI-3-FLASH</span>
          </div>
          <div className="hidden sm:flex gap-4 items-center">
             <div className="flex gap-2 items-center">
              <span className="opacity-60">Session:</span>
              <span>LOCAL_SECURE</span>
            </div>
          </div>
        </div>
        <div className="flex gap-4 items-center">
          <div className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_white] animate-pulse"></div>
          <span>System Status: Optimal</span>
        </div>
      </footer>
    </div>
  );
}
