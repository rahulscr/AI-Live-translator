import React, { useState } from 'react';
import { Mic, Type, MessageSquareText } from 'lucide-react';
import LiveTranslator from './components/LiveTranslator';
import TextTranslator from './components/TextTranslator';
import { AppMode } from './types';

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.LIVE);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-indigo-500/30">
      {/* Background Gradients */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl"></div>
        <div className="absolute top-20 -left-20 w-72 h-72 bg-blue-500/10 rounded-full blur-3xl"></div>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        
        {/* Header */}
        <header className="text-center mb-16">
          <div className="inline-flex items-center justify-center p-3 bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-2xl mb-6 shadow-xl">
             <MessageSquareText className="w-8 h-8 text-indigo-400 mr-3" />
             <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-cyan-400 tracking-tight">
               Polyglot Live
             </h1>
          </div>
          <h2 className="text-4xl md:text-5xl font-extrabold text-white mb-4 tracking-tight">
            Breaking Language Barriers
          </h2>
          <p className="text-lg text-slate-400 max-w-2xl mx-auto">
            Seamlessly translate between Hindi/English and Russian using 
            next-generation AI voice and text models.
          </p>
        </header>

        {/* Mode Switcher */}
        <div className="flex justify-center mb-12">
          <div className="flex p-1 bg-slate-900/80 backdrop-blur-sm rounded-xl border border-slate-800">
            <button
              onClick={() => setMode(AppMode.LIVE)}
              className={`
                flex items-center px-6 py-2.5 rounded-lg text-sm font-medium transition-all duration-200
                ${mode === AppMode.LIVE 
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' 
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'}
              `}
            >
              <Mic className="w-4 h-4 mr-2" />
              Live Voice
            </button>
            <button
              onClick={() => setMode(AppMode.TEXT)}
              className={`
                flex items-center px-6 py-2.5 rounded-lg text-sm font-medium transition-all duration-200
                ${mode === AppMode.TEXT 
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' 
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'}
              `}
            >
              <Type className="w-4 h-4 mr-2" />
              Text Mode
            </button>
          </div>
        </div>

        {/* Content Area */}
        <main className="relative min-h-[400px] flex flex-col items-center">
          {mode === AppMode.LIVE ? (
            <LiveTranslator />
          ) : (
            <TextTranslator />
          )}
        </main>

        {/* Footer */}
        <footer className="mt-20 text-center text-slate-500 text-sm">
          <p>Powered by Google Gemini 2.5 Live API</p>
        </footer>
      </div>
    </div>
  );
};

export default App;