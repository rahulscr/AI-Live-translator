export enum AppMode {
  TEXT = 'TEXT',
  LIVE = 'LIVE'
}

export interface TranslationMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export interface AudioConfig {
  inputSampleRate: number;
  outputSampleRate: number;
}

// Helper type for Blob creation in audio utils
export interface PcmBlob {
  data: string; // Base64 encoded
  mimeType: string;
}