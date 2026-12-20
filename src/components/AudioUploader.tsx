import React, { useRef, useState } from 'react';
import {
  Upload,
  Music,
  AlertCircle,
  Sparkles,
  FileAudio,
  Disc,
  Zap,
  Wind,
  Flame,
  Activity,
  Layers,
  Radio,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { generateDemoTrack } from '../utils/synthGenerator';
import { TrackMetadata, GenreType } from '../types';
import { GENRE_PRESETS } from '../utils/audioEngine';

interface AudioUploaderProps {
  onAudioLoaded: (buffer: AudioBuffer, fileMeta: TrackMetadata, selectedGenre: GenreType) => void;
  isLoading: boolean;
  selectedGenre: GenreType | null;
  onSelectGenre: (genre: GenreType) => void;
}

const ALLOWED_FORMATS = [
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/x-m4a',
  'audio/flac',
  'audio/aiff',
  'audio/mp3',
  'audio/x-wav',
];
const MAX_FILE_SIZE_MB = 50;

const GENRE_ICONS: Record<GenreType, React.ReactNode> = {
  Zedd: <Flame className="w-5 h-5 text-blue-400" />,
  Slushii: <Sparkles className="w-5 h-5 text-fuchsia-400" />,
  'Alan Walker': <Wind className="w-5 h-5 text-teal-400" />,
  Skrillex: <Zap className="w-5 h-5 text-amber-400" />,
  Excision: <Layers className="w-5 h-5 text-red-500" />,
  Zomboy: <Radio className="w-5 h-5 text-emerald-400" />,
  Techno: <Disc className="w-5 h-5 text-purple-400" />,
  House: <Flame className="w-5 h-5 text-amber-400" />,
  Dubstep: <Zap className="w-5 h-5 text-orange-500" />,
  Chillstep: <Activity className="w-5 h-5 text-cyan-400" />,
  Trance: <Sparkles className="w-5 h-5 text-indigo-400" />,
  'Drum & Bass': <Radio className="w-5 h-5 text-emerald-400" />,
  'Future Bass': <Sparkles className="w-5 h-5 text-pink-400" />,
  'Lo-fi House': <Disc className="w-5 h-5 text-stone-400" />,
};

export const AudioUploader: React.FC<AudioUploaderProps> = ({
  onAudioLoaded,
  isLoading,
  selectedGenre,
  onSelectGenre,
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDemoLoading, setIsDemoLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const genresList = Object.values(GENRE_PRESETS);

  const validateAndProcessFile = async (file: File) => {
    if (!selectedGenre) {
      setErrorMessage('Please select a remix genre style first before dropping audio!');
      return;
    }

    setErrorMessage(null);

    // 1. File Size Validation (Max 50MB)
    const fileSizeMB = file.size / (1024 * 1024);
    if (fileSizeMB > MAX_FILE_SIZE_MB) {
      setErrorMessage(`File size (${fileSizeMB.toFixed(1)} MB) exceeds maximum limit of 50 MB.`);
      return;
    }

    // 2. Format Validation
    const isExtensionValid = /\.(mp3|wav|ogg|m4a|flac|aiff)$/i.test(file.name);
    if (!isExtensionValid && file.type && !ALLOWED_FORMATS.includes(file.type)) {
      setErrorMessage('Unsupported audio format. Please upload an MP3, WAV, OGG, M4A, FLAC, or AIFF file.');
      return;
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);

      const rawName = file.name.replace(/\.[^/.]+$/, '');
      const meta: TrackMetadata = {
        name: rawName,
        artist: 'Original Artist',
        size: file.size,
        type: file.type || 'audio/mpeg',
        duration: audioBuffer.duration,
        sampleRate: audioBuffer.sampleRate,
        numberOfChannels: audioBuffer.numberOfChannels,
        detectedBpm: 128,
      };

      onAudioLoaded(audioBuffer, meta, selectedGenre);
    } catch (err: any) {
      console.error('Audio decode error:', err);
      setErrorMessage('Failed to decode audio file. Please ensure the file is not corrupted.');
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!selectedGenre) return;

    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (!selectedGenre) {
      setErrorMessage('Please select a remix genre style first!');
      return;
    }

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndProcessFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndProcessFile(e.target.files[0]);
    }
  };

  const handleLoadDemo = async () => {
    if (!selectedGenre) {
      setErrorMessage('Please select a remix genre style first before loading the demo!');
      return;
    }

    setIsDemoLoading(true);
    setErrorMessage(null);
    try {
      const demoBuffer = await generateDemoTrack();
      const meta: TrackMetadata = {
        name: 'EDM Synth Groove',
        artist: 'Studio Demo',
        size: 2 * 1024 * 1024,
        type: 'audio/wav',
        duration: demoBuffer.duration,
        sampleRate: demoBuffer.sampleRate,
        numberOfChannels: demoBuffer.numberOfChannels,
        detectedBpm: 124,
      };
      onAudioLoaded(demoBuffer, meta, selectedGenre);
    } catch (err) {
      console.error('Demo track generation failed:', err);
      setErrorMessage('Failed to generate demo track.');
    } finally {
      setIsDemoLoading(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto py-6 px-4 space-y-8">
      {/* Header */}
      <div className="text-center">
        <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-gradient-to-br from-violet-600/20 to-fuchsia-500/20 border border-fuchsia-500/30 mb-3 shadow-lg shadow-fuchsia-950/40">
          <Music className="w-8 h-8 text-fuchsia-300" />
        </div>
        <h1 className="text-3xl md:text-5xl font-extrabold text-white tracking-tight">
          EDM Remix <span className="chrome-text">Studio</span>
        </h1>
        <p className="mt-2 text-mist text-sm md:text-base max-w-lg mx-auto">
          Intelligent AI producer full song editing. Select your target EDM genre style and drop any track.
        </p>
      </div>

      {/* STEP 1: CHOOSE YOUR ARTIST STYLE */}
      <div className="rounded-2xl bg-void-card border border-void-line p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-void-line pb-3">
          <div className="flex items-center space-x-2 text-white font-bold text-base md:text-lg">
            <span className="flex items-center justify-center w-7 h-7 rounded-full bg-violet-600 text-white font-black text-xs">
              1
            </span>
            <span>Choose Artist Style Engine</span>
          </div>

          <span className="text-xs text-mist">
            {selectedGenre ? (
              <span className="text-emerald-400 font-semibold flex items-center space-x-1">
                <CheckCircle2 className="w-4 h-4" />
                <span>Selected: {selectedGenre} Style</span>
              </span>
            ) : (
              'Required to enable uploader'
            )}
          </span>
        </div>

        {/* 8 Artist Style Cards Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {genresList.map((g) => {
            const isSelected = selectedGenre === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  onSelectGenre(g.id);
                  setErrorMessage(null);
                }}
                className={`group relative p-3.5 rounded-xl border text-left transition-all duration-200 flex flex-col min-w-0 ${
                  isSelected
                    ? 'bg-gradient-to-br from-violet-900/50 to-fuchsia-950/60 border-fuchsia-400 ring-2 ring-fuchsia-400/30 shadow-lg shadow-[0_0_16px_rgba(232,121,249,0.25)] scale-[1.02]'
                    : 'bg-void-card border-void-line hover:border-void-line hover:bg-void-raised'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="p-2 rounded-lg bg-void-deep border border-void-line group-hover:border-fuchsia-500/40 shrink-0">
                    {GENRE_ICONS[g.id]}
                  </div>
                  <span
                    className={`text-[11px] font-mono px-2 py-0.5 rounded-full border shrink-0 whitespace-nowrap ${
                      isSelected
                        ? 'bg-cyan-950 text-cyan-300 border-cyan-500/50 font-bold'
                        : 'bg-void-raised text-mist border-void-line'
                    }`}
                  >
                    {g.defaultBpm} BPM
                  </span>
                </div>

                <h3 className={`${isSelected ? 'glitch-split ' : ''}text-sm font-bold text-white group-hover:text-fuchsia-300 transition-colors leading-snug [text-wrap:balance]`}>
                  {g.id} Style
                </h3>
                <p className={`text-[9px] sm:text-[10px] font-mono font-bold uppercase tracking-[0.12em] leading-snug mt-auto pt-1 ${isSelected ? 'text-neon-soft' : 'text-mist'}`}>
                  {g.artistTag}
                </p>

                {isSelected && (
                  <div className="absolute top-2 right-2">
                    <CheckCircle2 className="w-4 h-4 text-fuchsia-300" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP 2: DROP YOUR AUDIO */}
      <div className="rounded-2xl bg-void-card border border-void-line p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-void-line pb-3">
          <div className="flex items-center space-x-2 text-white font-bold text-base md:text-lg">
            <span
              className={`flex items-center justify-center w-7 h-7 rounded-full font-black text-xs ${
                selectedGenre ? 'bg-fuchsia-500 text-white' : 'bg-void-raised text-mist'
              }`}
            >
              2
            </span>
            <span>Drop Your Audio</span>
          </div>

          {!selectedGenre && (
            <span className="text-xs text-amber-400 flex items-center space-x-1">
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>Select a genre style above to unlock</span>
            </span>
          )}
        </div>

        {/* Upload Dropzone */}
        <div
          id="audio-upload-dropzone"
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={() => {
            if (selectedGenre) {
              fileInputRef.current?.click();
            } else {
              setErrorMessage('Please select a genre style first in step 1!');
            }
          }}
          className={`relative rounded-2xl border-2 border-dashed p-8 text-center transition-all duration-300 ${
            !selectedGenre
              ? 'border-void-line bg-void-deep opacity-50 cursor-not-allowed'
              : dragActive
              ? 'border-fuchsia-400 bg-fuchsia-950/20 scale-[1.01] shadow-xl shadow-fuchsia-950/40 cursor-pointer'
              : 'border-fuchsia-500/40 bg-void-card hover:border-fuchsia-400/60 hover:bg-void-raised cursor-pointer'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp3,.wav,.ogg,.m4a,.flac,.aiff,audio/*"
            onChange={handleChange}
            disabled={!selectedGenre}
            className="hidden"
            id="audio-file-input"
          />

          <div className="flex flex-col items-center justify-center space-y-3">
            <div
              className={`p-4 rounded-full border transition-transform ${
                selectedGenre
                  ? 'bg-fuchsia-950/50 border-fuchsia-500/40 text-neon-soft group-hover:scale-110'
                  : 'bg-void-deep border-void-line text-mist'
              }`}
            >
              {selectedGenre ? (
                <Upload className="w-8 h-8 text-neon-soft" />
              ) : (
                <Lock className="w-8 h-8 text-mist" />
              )}
            </div>

            <div>
              <p className="text-base md:text-lg font-semibold text-white">
                {selectedGenre ? (
                  <>
                    Drop audio to create <span className="text-neon-soft underline underline-offset-4">{selectedGenre}</span> remix
                  </>
                ) : (
                  'Dropzone Disabled — Select a Remix Style Above'
                )}
              </p>
              <p className="text-xs text-mist mt-1">
                Supports MP3, WAV, OGG, M4A, FLAC & AIFF (Max 50MB)
              </p>
            </div>
          </div>
        </div>

        {/* Error display */}
        {errorMessage && (
          <div
            id="upload-error-alert"
            className="p-4 rounded-xl bg-red-950/60 border border-red-500/50 flex items-center space-x-3 text-red-300 text-sm animate-fade-in"
          >
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Demo track option */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl bg-void-card border border-void-line">
          <div className="flex items-center space-x-3 text-left">
            <FileAudio className="w-5 h-5 text-fuchsia-300 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-fog">Don't have an audio file ready?</p>
              <p className="text-xs text-mist">
                Synthesize a demo chord track instantly and auto-remix into {selectedGenre || 'your chosen style'}.
              </p>
            </div>
          </div>

          <button
            id="load-demo-btn"
            type="button"
            onClick={handleLoadDemo}
            disabled={isLoading || isDemoLoading || !selectedGenre}
            className={`w-full sm:w-auto px-5 py-2.5 rounded-xl text-white font-semibold text-sm flex items-center justify-center space-x-2 transition-all shadow-md ${
              selectedGenre
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 shadow-violet-900/30'
                : 'bg-void-raised opacity-50 cursor-not-allowed'
            }`}
          >
            <Sparkles className="w-4 h-4 text-white" />
            <span>{isDemoLoading ? 'Synthesizing Demo...' : selectedGenre ? `Remix Demo as ${selectedGenre}` : 'Select Style First'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
