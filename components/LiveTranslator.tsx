
import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { Mic, Square, Activity, AlertCircle, Loader2, Volume2 } from 'lucide-react';
import { LIVE_MODEL, AUDIO_CONFIG, SYSTEM_INSTRUCTION_LIVE } from '../constants';
import { createPcmBlob, base64ToBytes, decodeAudioData } from '../utils/audioUtils';
import AudioVisualizer from './AudioVisualizer';

const LiveTranslator: React.FC = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [audioLevel, setAudioLevel] = useState(0);

  // Audio Context Refs
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  
  // Media Stream Refs
  const streamRef = useRef<MediaStream | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  
  // Session Ref
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const currentSessionRef = useRef<any>(null);

  // Visualizer Ref
  const analyserRef = useRef<AnalyserNode | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  useEffect(() => {
    return () => {
      stopSession();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopSession = () => {
    console.log("Stopping session...");
    
    // Close Gemini Session
    if (currentSessionRef.current) {
      // Attempt to close the session if the method exists
      try {
        currentSessionRef.current.close();
      } catch (e) {
        console.warn("Error closing session:", e);
      }
      currentSessionRef.current = null;
      sessionPromiseRef.current = null;
    }

    // Stop Microphone Stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    // Disconnect Audio Nodes
    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }

    // Close Audio Contexts
    if (inputAudioContextRef.current) {
      inputAudioContextRef.current.close();
      inputAudioContextRef.current = null;
    }
    if (outputAudioContextRef.current) {
      outputAudioContextRef.current.close();
      outputAudioContextRef.current = null;
    }

    // Clear sources
    sourcesRef.current.forEach(source => {
        try { source.stop(); } catch (e) {}
    });
    sourcesRef.current.clear();

    // Reset State
    setIsConnected(false);
    setStatus('idle');
    setAnalyser(null);
    setAudioLevel(0);
    nextStartTimeRef.current = 0;
  };

  const initializeAudioContexts = () => {
    if (!inputAudioContextRef.current) {
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: AUDIO_CONFIG.inputSampleRate
      });
    }
    if (!outputAudioContextRef.current) {
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: AUDIO_CONFIG.outputSampleRate
      });
    }
  };

  const handleServerMessage = async (message: LiveServerMessage) => {
    try {
        const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
        
        if (base64Audio) {
            if (!outputAudioContextRef.current) return;
            const ctx = outputAudioContextRef.current;
            
            // Decode audio
            const audioBuffer = await decodeAudioData(
              base64ToBytes(base64Audio),
              ctx,
              AUDIO_CONFIG.outputSampleRate,
              1
            );
            
            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(ctx.destination);
            
            // Basic visualizer fallback for output (optional, currently only visualizing input)
            setAudioLevel(0.8); 
            setTimeout(() => setAudioLevel(0), audioBuffer.duration * 1000);

            // Schedule playback
            const now = ctx.currentTime;
            // Ensure we don't schedule in the past, but also try to keep it continuous
            // If nextStartTime is too far behind (gap), jump to now
            let start = nextStartTimeRef.current;
            if (start < now) {
                start = now;
            }
            
            source.start(start);
            nextStartTimeRef.current = start + audioBuffer.duration;
            
            sourcesRef.current.add(source);
            source.onended = () => {
                sourcesRef.current.delete(source);
            };
        }

        if (message.serverContent?.interrupted) {
            console.log("Interrupted");
            sourcesRef.current.forEach(s => {
                try { s.stop(); } catch (e) {}
            });
            sourcesRef.current.clear();
            nextStartTimeRef.current = 0;
        }
    } catch (e) {
        console.error("Error processing server message", e);
    }
  };

  const setupAudioProcessing = (stream: MediaStream) => {
    const ctx = inputAudioContextRef.current;
    if (!ctx) return;

    const source = ctx.createMediaStreamSource(stream);
    sourceRef.current = source;

    const processor = ctx.createScriptProcessor(4096, 1, 1);
    processorRef.current = processor;
    
    // Setup Visualizer
    const analyserNode = ctx.createAnalyser();
    analyserNode.fftSize = 256;
    source.connect(analyserNode);
    analyserRef.current = analyserNode;
    setAnalyser(analyserNode); 

    processor.onaudioprocess = (e) => {
      const inputData = e.inputBuffer.getChannelData(0);
      
      // Calculate rough volume level for UI
      let sum = 0;
      for(let i=0; i<inputData.length; i++) sum += inputData[i]*inputData[i];
      const rms = Math.sqrt(sum/inputData.length);
      setAudioLevel(rms * 5); // Boost for visibility

      const pcmBlob = createPcmBlob(inputData);
      
      if (sessionPromiseRef.current) {
        sessionPromiseRef.current.then(session => {
          session.sendRealtimeInput({ media: pcmBlob });
        }).catch(e => console.error("Send error:", e));
      }
    };

    source.connect(processor);
    processor.connect(ctx.destination); // Use context destination to keep processor alive (even if muted)
  };

  const startSession = async () => {
    setError(null);
    setStatus('connecting');

    try {
      if (!process.env.API_KEY) throw new Error("API Key not found in environment variables");
      
      initializeAudioContexts();
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

      // Request Microphone
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Connect to Gemini Live
      sessionPromiseRef.current = ai.live.connect({
        model: LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: SYSTEM_INSTRUCTION_LIVE,
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } }
          }
        },
        callbacks: {
          onopen: () => {
            console.log("Gemini Live Connected");
            setStatus('connected');
            setIsConnected(true);
            setupAudioProcessing(stream);
          },
          onmessage: handleServerMessage,
          onclose: () => {
            console.log("Gemini Live Closed");
            stopSession();
          },
          onerror: (e: ErrorEvent) => {
            console.error("Gemini Live Error", e);
            setError("Connection error occurred. Please try again.");
            stopSession();
          }
        }
      });
      
      currentSessionRef.current = await sessionPromiseRef.current;

    } catch (err: any) {
      console.error("Failed to start session:", err);
      setError(err.message || "Failed to access microphone or connect.");
      stopSession();
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center justify-center min-h-[500px] animate-in fade-in zoom-in duration-500">
      
      {/* Status Card */}
      <div className="w-full mb-8 bg-slate-900/50 border border-slate-800 rounded-3xl p-8 shadow-2xl backdrop-blur-md relative overflow-hidden">
        
        {/* Status Indicator */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-slate-600'}`} />
            <span className="text-slate-400 font-medium tracking-wide text-sm uppercase">
              {status === 'connecting' ? 'Establishing Connection...' : 
               status === 'connected' ? 'Live Session Active' : 'Ready to Connect'}
            </span>
          </div>
          {isConnected && (
             <div className="px-3 py-1 bg-indigo-500/10 border border-indigo-500/20 rounded-full text-xs text-indigo-300 flex items-center">
                <Volume2 className="w-3 h-3 mr-2" />
                Bilingual Mode
             </div>
          )}
        </div>

        {/* Visualizer / Placeholder Area */}
        <div className="h-32 bg-slate-950/50 rounded-2xl border border-slate-800 flex items-center justify-center overflow-hidden relative">
           {isConnected ? (
               <AudioVisualizer analyser={analyser} isActive={isConnected} />
           ) : (
               <div className="text-slate-700 flex flex-col items-center">
                  <Activity className="w-12 h-12 mb-2 opacity-20" />
                  <span className="text-sm">Audio visualizer will appear here</span>
               </div>
           )}
           
           {/* Connection Loading Overlay */}
           {status === 'connecting' && (
             <div className="absolute inset-0 bg-slate-900/80 flex items-center justify-center backdrop-blur-sm z-10">
               <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
             </div>
           )}
        </div>

        {/* Error Message */}
        {error && (
          <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center text-red-400 text-sm">
            <AlertCircle className="w-4 h-4 mr-2 flex-shrink-0" />
            {error}
          </div>
        )}
      </div>

      {/* Main Control Buttons */}
      <div className="flex items-center gap-6">
        {!isConnected ? (
          <button
            onClick={startSession}
            disabled={status === 'connecting'}
            className="group relative flex flex-col items-center justify-center w-32 h-32 rounded-full bg-slate-800 border-4 border-slate-700 hover:border-green-500 hover:bg-slate-700 transition-all duration-300 shadow-xl hover:shadow-green-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <div className="absolute inset-0 rounded-full bg-green-500/10 scale-0 group-hover:scale-110 transition-transform duration-500" />
            <Mic className="w-10 h-10 text-slate-300 group-hover:text-green-400 transition-colors mb-2 relative z-10" />
            <span className="text-xs font-bold text-slate-400 group-hover:text-green-300 uppercase tracking-wider relative z-10">Start</span>
          </button>
        ) : (
          <button
            onClick={stopSession}
            className="group relative flex flex-col items-center justify-center w-32 h-32 rounded-full bg-slate-800 border-4 border-slate-700 hover:border-red-500 hover:bg-slate-700 transition-all duration-300 shadow-xl hover:shadow-red-500/20"
          >
             <div className="absolute inset-0 rounded-full bg-red-500/10 scale-110 animate-pulse" />
            <Square className="w-10 h-10 text-red-400 fill-current mb-2 relative z-10" />
            <span className="text-xs font-bold text-red-400 uppercase tracking-wider relative z-10">Stop</span>
          </button>
        )}
      </div>
      
      <p className="mt-8 text-slate-500 text-sm font-medium">
        {isConnected ? 'Tap Stop to end the translation session' : 'Tap Start to begin real-time translation'}
      </p>

    </div>
  );
};

export default LiveTranslator;
