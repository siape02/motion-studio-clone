"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import Editor from "@monaco-editor/react";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { 
  Zap, Wand2, Layers, Video, LayoutDashboard, Settings, Code2, 
  Sparkles, Image as ImageIcon, Play, Pause, RotateCcw, Maximize2, 
  ChevronRight, Trash2, SlidersHorizontal, X, Cpu, Key, Plus, Copy, Activity
} from "lucide-react";

export default function Home() {
  // === STATE INTI ===
  const [prompt, setPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [code, setCode] = useState(
    `function draw(ctx, time, width, height) {\n  ctx.fillStyle = '#0a0a0e';\n  ctx.fillRect(0, 0, width, height);\n  const x = width / 2 + Math.cos(time) * 100;\n  const y = height / 2 + Math.sin(time) * 100;\n  ctx.beginPath();\n  ctx.arc(x, y, 20, 0, Math.PI * 2);\n  ctx.fillStyle = '#4f46e5';\n  ctx.fill();\n}`
  );

  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [complexity, setComplexity] = useState('MEDIUM');
  const [ratio, setRatio] = useState('16:9');
  const [resolution, setResolution] = useState('720p');
  const [fps, setFps] = useState('30');
  
  // === STATE MODALS ===
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false); // Modal Baru

  // === STATE AI CONFIG ===
  const [apiKey, setApiKey] = useState(process.env.NEXT_PUBLIC_GEMINI_API_KEY || "");
  const [aiProvider, setAiProvider] = useState('Gemini');
  const [aiModel, setAiModel] = useState('gemini-2.5-flash');

  // === STATE BATCH RENDER ===
  const [batchRatio, setBatchRatio] = useState('16:9');
  const [batchResolution, setBatchResolution] = useState('2K');
  const [batchFps, setBatchFps] = useState('30');
  const [terminals, setTerminals] = useState([{ id: 1, code: '' }]);

  // FUNGSI TAMBAH/HAPUS TERMINAL BATCH
  const addTerminal = () => {
    setTerminals([...terminals, { id: Date.now(), code: '' }]);
  };
  const removeTerminal = (idToRemove: number) => {
    if (terminals.length > 1) {
      setTerminals(terminals.filter(t => t.id !== idToRemove));
    }
  };

  // KANVAS DINAMIS
  const canvasConfig = useMemo(() => {
    let w = 1280, h = 720, aspectClass = "aspect-video";
    if (ratio === '16:9') {
      aspectClass = "aspect-video";
      if (resolution === '720p') { w = 1280; h = 720; }
      if (resolution === '1080p') { w = 1920; h = 1080; }
      if (resolution === '2K') { w = 2560; h = 1440; }
    } else if (ratio === '9:16') {
      aspectClass = "aspect-[9/16]";
      if (resolution === '720p') { w = 720; h = 1280; }
      if (resolution === '1080p') { w = 1080; h = 1920; }
      if (resolution === '2K') { w = 1440; h = 2560; }
    } else if (ratio === '1:1') {
      aspectClass = "aspect-square";
      if (resolution === '720p') { w = 720; h = 720; }
      if (resolution === '1080p') { w = 1080; h = 1080; }
      if (resolution === '2K') { w = 1440; h = 1440; }
    }
    return { w, h, aspectClass };
  }, [ratio, resolution]);

  const generateCodeWithAI = async () => {
    if (!prompt) return alert("Silakan tulis instruksi visual terlebih dahulu!");
    if (!apiKey) return alert("API Key belum diisi! Silakan buka menu Settings.");
    setIsGenerating(true);
    try {
      const dynamicGenAI = new GoogleGenerativeAI(apiKey);
      const model = dynamicGenAI.getGenerativeModel({ model: aiModel });
      const systemPrompt = `Anda adalah ahli HTML5 Canvas. Buatlah fungsi \`draw(ctx, time, width, height)\` berdasarkan: "${prompt}". ATURAN: 1. Hanya raw kode JS. 2. Tanpa markdown. 3. Gunakan 'time' untuk animasi.`;
      const result = await model.generateContent(systemPrompt);
      let aiCode = result.response.text();
      aiCode = aiCode.replace(/```javascript/g, '').replace(/```js/g, '').replace(/```/g, '').trim();
      setCode(aiCode);
    } catch (error) {
      alert("Terjadi kesalahan. Pastikan API Key benar dan kuota masih tersedia.");
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let animationFrameId: number;
    const startTime = performance.now();
    const renderLoop = () => {
      const timeElapsed = (performance.now() - startTime) / 1000;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      try {
        const executeDraw = new Function('ctx', 'time', 'width', 'height', `${code}\nif(typeof draw === 'function') { draw(ctx, time, width, height); }`);
        executeDraw(ctx, timeElapsed, canvas.width, canvas.height);
      } catch (e) {}
      animationFrameId = requestAnimationFrame(renderLoop);
    };
    renderLoop();
    return () => cancelAnimationFrame(animationFrameId);
  }, [code, canvasConfig]);

  const toggleRecording = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
    } else {
      chunksRef.current = [];
      const stream = canvas.captureStream(parseInt(fps));
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `render-${canvasConfig.w}x${canvasConfig.h}-${fps}fps.webm`;
        a.click();
      };
      mediaRecorder.start();
      setIsRecording(true);
      mediaRecorderRef.current = mediaRecorder;
    }
  };

  return (
    <div className="flex h-screen bg-[#0A0A0E] text-slate-300 font-sans overflow-hidden relative">
      {/* SIDEBAR */}
      <aside className="w-20 bg-[#12121A] border-r border-slate-800 flex flex-col items-center py-6 gap-8 z-10 shrink-0">
        <div className="p-3 bg-indigo-600 rounded-xl text-white shadow-[0_0_15px_rgba(79,70,229,0.5)]"><Zap size={24} /></div>
        <nav className="flex flex-col gap-6 mt-4">
          <button className="p-3 bg-[#1E1B4B] text-indigo-400 rounded-xl border border-indigo-900/50"><Wand2 size={24} /></button>
          <button onClick={() => setIsTemplateModalOpen(true)} className="p-3 text-slate-600 hover:text-indigo-400 hover:bg-[#1E1B4B] rounded-xl transition-all"><Layers size={24} /></button>
          {/* Tombol Membuka Modal Batch Render */}
          <button onClick={() => setIsBatchModalOpen(true)} className="p-3 text-slate-600 hover:text-indigo-400 hover:bg-[#1E1B4B] rounded-xl transition-all"><Video size={24} /></button>
        </nav>
        <div className="mt-auto flex flex-col gap-6">
          <button className="p-3 text-slate-600 hover:text-slate-300 transition-colors"><LayoutDashboard size={24} /></button>
          <button onClick={() => setIsSettingsModalOpen(true)} className="p-3 text-slate-600 hover:text-indigo-400 hover:bg-[#1E1B4B] rounded-xl transition-all"><Settings size={24} /></button>
        </div>
      </aside>

      {/* KONTEN UTAMA */}
      <main className="flex-1 overflow-y-auto p-6 lg:p-8 flex flex-col xl:flex-row gap-6 lg:gap-8">
        <div className="flex-1 flex flex-col gap-6 min-w-0">
          <header className="mb-2">
            <h1 className="text-4xl font-extrabold text-white italic tracking-wide">MOTION <span className="text-yellow-400">STUDIO</span></h1>
            <p className="text-[10px] text-slate-500 mt-1 tracking-[0.3em] font-bold">CREATE BY BOUNTY02</p>
          </header>

          <div className="bg-[#151520] border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col gap-6">
            <div>
              <h2 className="text-[10px] font-bold text-slate-400 tracking-widest mb-3 flex items-center gap-2 uppercase"><Zap size={14} /> KERUMITAN AI</h2>
              <div className="flex bg-[#0A0A0E] rounded-xl p-1 border border-slate-800">
                {['SIMPLE', 'MEDIUM', 'EXPERT'].map((level) => (
                  <button key={level} onClick={() => setComplexity(level)} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${complexity === level ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}>
                    {level === 'EXPERT' && <Sparkles size={12} className="inline mr-1" />}{level}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-[10px] font-bold text-slate-400 tracking-widest flex items-center gap-2 uppercase"><Wand2 size={14} /> INSTRUKSI VISUAL</h2>
              </div>
              <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Tulis instruksi animasi..." className="w-full h-24 bg-[#0A0A0E] border border-slate-700/50 rounded-xl p-4 text-sm text-slate-300 outline-none focus:border-indigo-500 transition-colors resize-none" />
            </div>

            <button onClick={generateCodeWithAI} disabled={isGenerating} className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 text-white font-bold tracking-widest rounded-xl text-xs transition-all shadow-lg flex justify-center items-center gap-2 uppercase"><Zap size={16} />{isGenerating ? "Menjalankan AI..." : "Generate Engine Code"} <Sparkles size={16} /></button>
          </div>

          <div className="bg-[#151520] border border-slate-800 rounded-2xl p-6 shadow-xl flex-1 flex flex-col min-h-[300px]">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-[10px] font-bold text-indigo-400 tracking-widest italic flex items-center gap-2 uppercase"><Code2 size={16} /> LOGIC MASTER EDITOR</h2>
              <button onClick={() => setCode('')} className="bg-[#1C1C28] px-3 py-1.5 rounded-lg text-slate-400 text-[10px] font-bold tracking-wider hover:text-white transition-colors flex items-center gap-1"><Trash2 size={12}/> CLEAR</button>
            </div>
            <div className="flex-1 rounded-xl overflow-hidden border border-slate-700/50 bg-[#1E1E1E]">
              <Editor height="100%" defaultLanguage="javascript" theme="vs-dark" value={code} onChange={(v) => setCode(v || '')} options={{ minimap: { enabled: false }, fontSize: 13, fontFamily: 'monospace' }} />
            </div>
          </div>
        </div>

        <div className="w-full xl:w-[450px] shrink-0 flex flex-col gap-6">
          <div className="bg-[#151520] border border-slate-800 rounded-2xl p-6 shadow-xl">
            <h2 className="text-xs font-bold text-white tracking-widest mb-6 flex items-center gap-2"><Video size={16} className="text-indigo-400" /> RENDER PIPELINE</h2>
            <div className="space-y-5">
              <div>
                <h3 className="text-[10px] font-bold text-slate-500 tracking-widest mb-2 uppercase">Kualitas Rasio</h3>
                <div className="flex bg-[#0A0A0E] rounded-lg p-1 border border-slate-800">
                  {['16:9', '9:16', '1:1'].map((r) => (<button key={r} onClick={() => setRatio(r)} className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${ratio === r ? 'bg-indigo-600 text-white' : 'text-slate-500'}`}>{r}</button>))}
                </div>
              </div>
              <div>
                <h3 className="text-[10px] font-bold text-slate-500 tracking-widest mb-2 uppercase">Resolusi</h3>
                <div className="flex bg-[#0A0A0E] rounded-lg p-1 border border-slate-800">
                  {['720p', '1080p', '2K'].map((res) => (<button key={res} onClick={() => setResolution(res)} className={`flex-1 py-2 text-xs font-bold rounded-md transition-all ${resolution === res ? 'bg-indigo-600 text-white' : 'text-slate-500'}`}>{res}</button>))}
                </div>
              </div>
            </div>
            <button onClick={toggleRecording} className={`w-full mt-6 py-4 font-bold tracking-widest rounded-xl text-xs transition-all flex justify-center items-center gap-2 shadow-lg uppercase ${isRecording ? 'bg-red-600 hover:bg-red-500 text-white' : 'bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-400 hover:to-purple-400 text-white'}`}><Video size={16} />{isRecording ? 'Hentikan Render...' : 'Mulai Render Video'}</button>
          </div>

          <div className="bg-[#151520] border border-slate-800 rounded-2xl p-6 shadow-xl flex-1 flex flex-col">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-[10px] font-bold text-green-400 tracking-widest flex items-center gap-2 italic uppercase"><span className={`w-2 h-2 rounded-full ${isRecording ? 'bg-red-500 animate-pulse' : 'bg-green-500'}`}></span>LIVE ENGINE STREAM</h2>
            </div>
            <div className="flex-1 w-full min-h-[250px] bg-[#0A0A0E] rounded-xl border border-slate-800 flex items-center justify-center p-4 relative">
              <div className="absolute top-3 left-3 bg-[#151520] border border-slate-800 px-3 py-1 rounded-full text-[9px] font-mono tracking-widest text-slate-400 z-10 shadow-lg">{canvasConfig.w} x {canvasConfig.h} @ {fps}FPS</div>
              <div className={`relative bg-black shadow-[0_0_20px_rgba(0,0,0,0.5)] overflow-hidden transition-all duration-500 ease-in-out ${canvasConfig.aspectClass} max-w-full max-h-[250px]`}>
                 <canvas ref={canvasRef} width={canvasConfig.w} height={canvasConfig.h} className="w-full h-full object-contain" />
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* --- MODALS (POP-UPS) --- */}

      {/* 1. Modal Animasi Templates */}
      {isTemplateModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
           <div className="bg-[#151520] border border-slate-800 rounded-2xl w-full max-w-4xl shadow-2xl p-8 relative">
            <div className="flex justify-between items-center mb-8 border-b border-slate-800 pb-4">
              <h2 className="text-xl font-bold text-white flex items-center gap-3 tracking-widest uppercase"><Layers className="text-indigo-500" /> ANIMASI TEMPLATES</h2>
              <button onClick={() => setIsTemplateModalOpen(false)} className="text-slate-500 hover:text-white transition-colors"><X size={24} /></button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-[#0A0A0E] border border-slate-800 rounded-xl p-6 flex flex-col gap-4">
                <span className="bg-emerald-900/50 text-emerald-400 text-[10px] font-bold px-3 py-1 rounded-md w-fit tracking-widest">SIMPLE</span>
                <h3 className="text-white font-bold tracking-widest">FLOATING BUBBLES</h3>
                <button onClick={() => { setCode(`function draw(ctx, time, width, height) {\n  ctx.fillStyle = '#0a0a0e';\n  ctx.fillRect(0, 0, width, height);\n  for(let i=0; i<50; i++) {\n    const x = (Math.sin(time + i) * width/2) + width/2;\n    const y = (Math.cos(time * 0.5 + i) * height/2) + height/2;\n    ctx.beginPath();\n    ctx.arc(x, y, (i%10)+5, 0, Math.PI * 2);\n    ctx.fillStyle = \`hsla(\${time*50 + i*10}, 70%, 60%, 0.5)\`;\n    ctx.fill();\n  }\n}`); setIsTemplateModalOpen(false); }} className="w-full mt-auto py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg tracking-widest transition-colors uppercase">APPLY TEMPLATE</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Modal AI Master Engine */}
      {isSettingsModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#151520] border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl p-8 relative">
            <div className="flex justify-between items-center mb-8 border-b border-slate-800 pb-4">
              <h2 className="text-xl font-bold text-white flex items-center gap-3 tracking-widest uppercase"><Cpu className="text-indigo-500" /> AI MASTER ENGINE</h2>
              <button onClick={() => setIsSettingsModalOpen(false)} className="text-slate-500 hover:text-white transition-colors"><X size={24} /></button>
            </div>
            <div className="mb-6">
              <h3 className="text-[10px] font-bold text-slate-500 tracking-widest mb-3 uppercase">SELECT CORE PROVIDER</h3>
              <div className="grid grid-cols-2 gap-3">
                {['Gemini', 'Groq', 'OpenRouter', 'MaiaRouter'].map((provider) => (
                  <button key={provider} onClick={() => setAiProvider(provider)} className={`py-3 rounded-xl border text-sm font-bold transition-all ${aiProvider === provider ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-[#0A0A0E] border-slate-800 text-slate-500 hover:border-slate-600'}`}>{provider}</button>
                ))}
              </div>
            </div>
            <div className="mb-6">
              <h3 className="text-[10px] font-bold text-slate-500 tracking-widest mb-3 flex items-center gap-2 uppercase"><Key size={12} /> GEMINI ENGINE KEY</h3>
              <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="Paste GEMINI API key here..." className="w-full bg-[#0A0A0E] border border-slate-800 rounded-xl p-4 text-sm text-slate-300 outline-none focus:border-indigo-500 transition-colors" />
            </div>
            <div className="mb-8">
              <h3 className="text-[10px] font-bold text-slate-500 tracking-widest mb-3 uppercase">MODEL VERSION</h3>
              <select value={aiModel} onChange={(e) => setAiModel(e.target.value)} className="w-full bg-[#0A0A0E] border border-slate-800 rounded-xl p-4 text-sm text-white font-bold outline-none focus:border-indigo-500 transition-colors appearance-none cursor-pointer">
                <option value="gemini-2.5-flash">Gemini 2.5 Flash (Paling Cepat)</option>
                <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
                <option value="gemini-pro">Gemini Pro</option>
              </select>
            </div>
            <button onClick={() => setIsSettingsModalOpen(false)} className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-400 hover:to-purple-400 text-white font-bold tracking-widest rounded-xl text-xs transition-all shadow-lg flex justify-center items-center gap-2 uppercase">APPLY ENGINE CONFIGURATION</button>
          </div>
        </div>
      )}

      {/* 3. MODAL BARU: BATCH RENDER ENGINE */}
      {isBatchModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#151520] border border-slate-800 rounded-2xl w-full max-w-4xl shadow-2xl p-6 md:p-8 relative max-h-[90vh] overflow-y-auto">
            
            {/* Header Batch Render */}
            <div className="flex justify-between items-center mb-6 border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-3 tracking-widest uppercase">
                  <Layers className="text-indigo-500" /> BATCH RENDER ENGINE
                </h2>
                <p className="text-[10px] font-bold text-slate-500 tracking-widest mt-2 uppercase">
                  GENERATE & DOWNLOAD MULTIPLE VIDEOS AUTOMATICALLY
                </p>
              </div>
              <button onClick={() => setIsBatchModalOpen(false)} className="text-slate-500 hover:text-white transition-colors">
                <X size={24} />
              </button>
            </div>

            {/* Konfigurasi Batch */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 border-b border-slate-800 pb-8">
              {/* Resolusi Batch */}
              <div>
                <h3 className="text-[10px] font-bold text-slate-500 tracking-widest mb-3 uppercase">RESOLUSI (QUALITY)</h3>
                <div className="flex bg-[#0A0A0E] rounded-xl p-1 border border-slate-800">
                  {['720P', '1080P', '2K'].map((res) => (
                    <button key={res} onClick={() => setBatchResolution(res)} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${batchResolution === res ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}>{res}</button>
                  ))}
                </div>
              </div>
              {/* FPS Batch */}
              <div>
                <h3 className="text-[10px] font-bold text-slate-500 tracking-widest mb-3 uppercase">FRAMERATE (FPS)</h3>
                <div className="flex bg-[#0A0A0E] rounded-xl p-1 border border-slate-800">
                  {['24', '30', '60'].map((f) => (
                    <button key={f} onClick={() => setBatchFps(f)} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${batchFps === f ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}>{f}</button>
                  ))}
                </div>
              </div>
              {/* Ratio Batch */}
              <div>
                <h3 className="text-[10px] font-bold text-slate-500 tracking-widest mb-3 uppercase">ASPECT RATIO</h3>
                <div className="flex bg-[#0A0A0E] rounded-xl p-1 border border-slate-800">
                  {['16:9', '9:16', '1:1'].map((r) => (
                    <button key={r} onClick={() => setBatchRatio(r)} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${batchRatio === r ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}>{r}</button>
                  ))}
                </div>
              </div>
            </div>

            {/* List Code Terminals */}
            <div className="mb-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xs font-bold text-indigo-400 tracking-widest uppercase">
                  CODE TERMINALS ({terminals.length})
                </h3>
                <button 
                  onClick={addTerminal}
                  className="bg-[#1C1C28] hover:bg-[#1E1B4B] text-indigo-400 px-4 py-2 rounded-xl text-[10px] font-bold tracking-widest transition-colors flex items-center gap-2"
                >
                  <Plus size={14} /> TAMBAH TERMINAL
                </button>
              </div>

              <div className="space-y-4">
                {terminals.map((terminal, index) => (
                  <div key={terminal.id} className="bg-[#0A0A0E] border border-slate-800 rounded-xl overflow-hidden">
                    <div className="bg-[#12121A] border-b border-slate-800 px-4 py-3 flex justify-between items-center">
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-[#1E1B4B] text-indigo-400 flex items-center justify-center text-[10px] font-bold">
                          {index + 1}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400 tracking-widest">
                          LOGIC TERMINAL #{index + 1}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button className="p-2 text-slate-500 hover:text-white transition-colors bg-[#1A1A24] rounded-lg"><Copy size={14} /></button>
                        <button 
                          onClick={() => removeTerminal(terminal.id)}
                          className="p-2 text-slate-500 hover:text-red-400 transition-colors bg-[#1A1A24] rounded-lg"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <textarea 
                      placeholder="Paste code here (function draw...)"
                      className="w-full h-32 bg-transparent text-sm text-slate-300 p-4 font-mono outline-none resize-none"
                      defaultValue={terminal.code}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Execute Button */}
            <button className="w-full py-5 bg-[#1E1B4B] hover:bg-indigo-600 text-indigo-300 hover:text-white font-bold tracking-widest rounded-xl text-sm transition-all shadow-lg flex justify-center items-center gap-2 uppercase border border-indigo-900/50">
              <Activity size={18} /> EXECUTE BATCH PIPELINE
            </button>
            <p className="text-center text-[9px] text-slate-600 font-bold tracking-widest mt-4 uppercase">
              PROSES AKAN BERJALAN SATU PER SATU. JANGAN TUTUP TAB INI SAAT RENDERING.
            </p>

          </div>
        </div>
      )}

    </div>
  );
}