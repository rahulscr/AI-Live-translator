
import React, { useState } from 'react';
import { ArrowRight, Copy, Check, Loader2, Languages, Trash2, RotateCcw } from 'lucide-react';
import { translateText } from '../services/geminiService';

const TextTranslator: React.FC = () => {
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleTranslate = async () => {
    if (!inputText.trim()) return;
    
    setIsLoading(true);
    try {
      const result = await translateText(inputText);
      setOutputText(result);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClear = () => {
    setInputText('');
    setOutputText('');
  };

  const handleCopy = () => {
    if (!outputText) return;
    navigator.clipboard.writeText(outputText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-8">
        
        {/* Input Section */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-400 ml-1">
            Input (Hindi, English, or Russian)
          </label>
          <div className="relative">
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Enter text here..."
              className="w-full h-64 p-4 bg-slate-800 border border-slate-700 rounded-2xl resize-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-white placeholder-slate-500 transition-all"
            />
            <div className="absolute bottom-4 right-4 text-xs text-slate-500">
              {inputText.length} chars
            </div>
          </div>
        </div>

        {/* Output Section */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-400 ml-1">
            Translation (Russian / English)
          </label>
          <div className="relative group">
            <div className={`w-full h-64 p-4 bg-slate-900/50 border ${outputText ? 'border-indigo-500/30' : 'border-slate-800'} rounded-2xl text-slate-200 overflow-y-auto`}>
              {isLoading ? (
                <div className="h-full flex items-center justify-center space-x-2 text-indigo-400">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span>Translating...</span>
                </div>
              ) : outputText ? (
                <p className="whitespace-pre-wrap leading-relaxed">{outputText}</p>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-slate-600 space-y-2">
                  <Languages className="w-8 h-8 opacity-50" />
                  <span>Translation will appear here</span>
                </div>
              )}
            </div>
            
            {outputText && (
              <button
                onClick={handleCopy}
                className="absolute top-4 right-4 p-2 bg-slate-800/80 hover:bg-slate-700 rounded-lg text-slate-300 transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                title="Copy translation"
              >
                {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex justify-center pt-4 gap-4">
        <button
          onClick={handleClear}
          disabled={isLoading || (!inputText && !outputText)}
          className="inline-flex items-center justify-center px-6 py-3 text-sm font-semibold text-slate-300 bg-slate-800 border border-slate-700 rounded-full hover:bg-slate-700 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
        >
          <RotateCcw className="w-4 h-4 mr-2" />
          Clear
        </button>

        <button
          onClick={handleTranslate}
          disabled={isLoading || !inputText.trim()}
          className="group relative inline-flex items-center justify-center px-8 py-3 text-base font-semibold text-white bg-indigo-600 rounded-full hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-indigo-500/30"
        >
          <span>Translate Text</span>
          <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
        </button>
      </div>
    </div>
  );
};

export default TextTranslator;
