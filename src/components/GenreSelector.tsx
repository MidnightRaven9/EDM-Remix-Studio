import React, { useState } from 'react';
import { GENRE_PRESETS } from '../utils/audioEngine';
import { GenreType } from '../types';
import { Sliders, Zap, Disc, UserCheck, CheckCircle2 } from 'lucide-react';

interface GenreSelectorProps {
  activeGenre: GenreType;
  onGenreSelect: (genre: GenreType) => void;
  isProcessing: boolean;
}

const GENRE_PRESETS_LIST: GenreType[] = [
  'Techno',
  'House',
  'Dubstep',
  'Chillstep',
  'Trance',
  'Drum & Bass',
  'Future Bass',
  'Lo-fi House',
];

const ARTIST_PRESETS_LIST: GenreType[] = [
  'Zedd',
  'Slushii',
  'Alan Walker',
  'Skrillex',
  'Excision',
  'Zomboy',
];

export const GenreSelector: React.FC<GenreSelectorProps> = ({
  activeGenre,
  onGenreSelect,
  isProcessing,
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'genres' | 'artists'>('all');

  const showGenres = activeTab === 'all' || activeTab === 'genres';
  const showArtists = activeTab === 'all' || activeTab === 'artists';

  return (
    <div id="select-genre-preset-section" className="bg-void-card border border-void-line rounded-xl p-3.5 md:p-4 shadow-lg space-y-3">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-void-line/80 pb-3 gap-2">
        <div className="flex items-center space-x-2.5">
          <div className="p-1.5 rounded-lg bg-violet-600/20 border border-violet-500/30 text-violet-400">
            <Sliders className="w-4 h-4 text-neon-soft" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-white tracking-wide">Select Genre & Artist Preset</h2>
            <p className="text-[11px] text-mist">
              Pick from 14 Billboard EDM genres and legendary artist engines.
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center bg-void-deep p-1 rounded-lg border border-void-line self-start sm:self-auto text-xs font-bold max-w-full overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1 min-h-[36px] flex items-center whitespace-nowrap shrink-0 rounded-md transition-all ${
              activeTab === 'all'
                ? 'bg-gradient-to-r from-fuchsia-500 to-violet-600 text-white font-extrabold shadow-sm'
                : 'text-mist hover:text-white'
            }`}
          >
            All (14)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('genres')}
            className={`px-3 py-1 min-h-[36px] whitespace-nowrap shrink-0 rounded-md transition-all flex items-center space-x-1 ${
              activeTab === 'genres'
                ? 'bg-fuchsia-500 text-white font-extrabold shadow-sm'
                : 'text-mist hover:text-white'
            }`}
          >
            <Disc className="w-3.5 h-3.5" />
            <span>Billboard Genres (8)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('artists')}
            className={`px-3 py-1 min-h-[36px] whitespace-nowrap shrink-0 rounded-md transition-all flex items-center space-x-1 ${
              activeTab === 'artists'
                ? 'bg-violet-600 text-white font-extrabold shadow-sm'
                : 'text-mist hover:text-white'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Artist DNA (6)</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: 8 GENRE PRESETS GRID */}
      {showGenres && (
        <div className="space-y-2">
          {activeTab === 'all' && (
            <div className="flex items-center space-x-1.5 text-[11px] font-mono font-extrabold uppercase tracking-[0.15em] text-neon-soft">
              <Disc className="w-3.5 h-3.5" />
              <span>Billboard EDM Genres (8 Presets)</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
            {GENRE_PRESETS_LIST.map((genreId) => {
              const preset = GENRE_PRESETS[genreId];
              if (!preset) return null;
              const isActive = activeGenre === genreId;

              return (
                <button
                  id={`genre-preset-card-${genreId.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}
                  key={genreId}
                  type="button"
                  disabled={isProcessing}
                  onClick={() => onGenreSelect(genreId)}
                  className={`p-2.5 rounded-lg border text-left transition-all flex flex-col justify-between group cursor-pointer ${
                    isActive
                      ? 'border-fuchsia-400 bg-gradient-to-br from-violet-950/70 via-void-deep to-fuchsia-950/80 shadow-md ring-1 ring-fuchsia-400/50 scale-[1.01]'
                      : 'border-void-line bg-void-deep hover:border-void-line hover:bg-void-card'
                  } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-[12px] font-extrabold ${isActive ? 'text-white glitch-split' : 'text-fog group-hover:text-white'}`}>
                      {genreId}
                    </span>
                    {isActive ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-fuchsia-300 flex-shrink-0" />
                    ) : (
                      <span className="text-[10px] font-mono font-bold text-mist bg-void-raised px-1.5 py-0.5 rounded">
                        {preset.defaultBpm} BPM
                      </span>
                    )}
                  </div>

                  <p className="text-[10px] text-mist line-clamp-1 mb-1.5">
                    {preset.signature}
                  </p>

                  <div className="flex items-center justify-between text-[9px] pt-1 border-t border-void-line/60">
                    <span className="text-neon-soft font-mono font-bold">{preset.artistTag}</span>
                    {isActive && (
                      <span className="text-fuchsia-300 font-mono font-bold bg-fuchsia-950 px-1 rounded border border-fuchsia-500/30">
                        ACTIVE
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 2: 6 ARTIST PRESETS GRID */}
      {showArtists && (
        <div className="space-y-2 pt-1">
          {activeTab === 'all' && (
            <div className="flex items-center space-x-1.5 text-[11px] font-mono font-extrabold uppercase tracking-[0.15em] text-neon-soft">
              <UserCheck className="w-3.5 h-3.5" />
              <span>Artist DNA Style Engines (6 Legendary Producers)</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {ARTIST_PRESETS_LIST.map((genreId) => {
              const preset = GENRE_PRESETS[genreId];
              if (!preset) return null;
              const isActive = activeGenre === genreId;

              return (
                <button
                  id={`artist-preset-card-${genreId.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}
                  key={genreId}
                  type="button"
                  disabled={isProcessing}
                  onClick={() => onGenreSelect(genreId)}
                  className={`p-2.5 rounded-lg border text-left transition-all flex flex-col justify-between group cursor-pointer ${
                    isActive
                      ? 'border-fuchsia-400 bg-gradient-to-br from-violet-950/90 via-void-deep to-fuchsia-950/80 shadow-md ring-1 ring-fuchsia-400/50 scale-[1.01]'
                      : 'border-void-line bg-void-deep hover:border-void-line hover:bg-void-card'
                  } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-[12px] font-extrabold ${isActive ? 'text-white glitch-split' : 'text-fog group-hover:text-white'}`}>
                      {genreId} Engine
                    </span>
                    {isActive ? (
                      <Zap className="w-3.5 h-3.5 text-fuchsia-300 flex-shrink-0 animate-pulse" />
                    ) : (
                      <span className="text-[10px] font-mono font-bold text-mist bg-void-raised px-1.5 py-0.5 rounded">
                        {preset.defaultBpm} BPM
                      </span>
                    )}
                  </div>

                  <p className="text-[10px] text-mist line-clamp-1 mb-1.5">
                    {preset.signature}
                  </p>

                  <div className="flex items-center justify-between text-[9px] pt-1 border-t border-void-line/60">
                    <span className="text-neon-soft font-mono font-bold">{preset.name}</span>
                    {isActive && (
                      <span className="text-fuchsia-300 font-mono font-bold bg-fuchsia-950 px-1 rounded border border-fuchsia-500/30">
                        SELECTED
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
