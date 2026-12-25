import { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Plus, Search, Trash2, X } from 'lucide-react';
import { CITY_PRESETS } from '../lib/ephemeris';
import type { BirthProfile, GeocodedPlace, SavedBirthProfile } from '../lib/types';

interface BirthProfileDrawerProps {
  open: boolean;
  profile: BirthProfile;
  savedProfiles: SavedBirthProfile[];
  activeProfileId: string;
  onClose: () => void;
  onApply: (next: BirthProfile, mode: 'update' | 'create') => void;
  onSelectSaved: (id: string) => void;
  onDeleteSaved: (id: string) => void;
}

export function BirthProfileDrawer({
  open,
  profile,
  savedProfiles,
  activeProfileId,
  onClose,
  onApply,
  onSelectSaved,
  onDeleteSaved,
}: BirthProfileDrawerProps) {
  const [draft, setDraft] = useState<BirthProfile>(profile);
  const [query, setQuery] = useState(profile.placeLabel);
  const [results, setResults] = useState<GeocodedPlace[]>([]);
  const [searching, setSearching] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const skipNextAutoSearch = useRef(false);

  useEffect(() => {
    if (open) {
      setDraft(profile);
      setQuery(profile.placeLabel);
      setResults([]);
      setLookupError(null);
      setStatusMsg(null);
      skipNextAutoSearch.current = true;
    }
  }, [open, profile]);

  const runGeocode = async (rawQuery: string, autoPickFirst = false) => {
    const trimmed = rawQuery.trim();
    if (trimmed.length < 2) {
      setLookupError('Enter at least 2 characters for the birthplace.');
      return;
    }
    setSearching(true);
    setLookupError(null);
    setStatusMsg(null);
    try {
      const resp = await fetch(
        `/api/geocode?q=${encodeURIComponent(trimmed)}&date=${encodeURIComponent(draft.date)}`
      );
      const data = (await resp.json()) as { results?: GeocodedPlace[]; error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not find coordinates for that birthplace.');
      }
      const list = Array.isArray(data.results) ? data.results : [];
      if (list.length === 0) {
        setResults([]);
        setLookupError('No matching birthplace found. Try adding the state or country name.');
        return;
      }
      if (autoPickFirst) {
        applyPlace(list[0]);
        setResults(list.slice(0, 5));
      } else {
        setResults(list);
      }
    } catch (err) {
      setResults([]);
      setLookupError(err instanceof Error ? err.message : 'Birthplace lookup failed.');
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    if (skipNextAutoSearch.current) {
      skipNextAutoSearch.current = false;
      return;
    }
    const trimmed = query.trim();
    if (trimmed.length < 3 || trimmed === draft.placeLabel) {
      return;
    }
    const timer = setTimeout(() => {
      void runGeocode(trimmed, false);
    }, 480);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, open]);

  if (!open) return null;

  const applyPlace = (place: GeocodedPlace) => {
    skipNextAutoSearch.current = true;
    setQuery(place.label);
    setDraft((prev) => ({
      ...prev,
      placeLabel: place.label,
      latitude: place.latitude,
      longitude: place.longitude,
      timezoneOffset: place.timezoneOffset,
    }));
    setStatusMsg(
      `Resolved ${place.latitude.toFixed(4)}°N, ${place.longitude.toFixed(4)}°E (UTC${
        place.timezoneOffset >= 0 ? '+' : ''
      }${place.timezoneOffset}${place.timezone ? ` · ${place.timezone}` : ''})`
    );
    setLookupError(null);
  };

  const handlePreset = (label: string) => {
    const preset = CITY_PRESETS.find((c) => c.label === label);
    if (!preset) return;
    applyPlace({
      label: preset.label,
      name: preset.label,
      latitude: preset.latitude,
      longitude: preset.longitude,
      timezoneOffset: preset.timezoneOffset,
    });
    setResults([]);
  };

  const buildCleaned = (): BirthProfile => ({
    ...draft,
    name: draft.name.trim() || 'Subject',
    placeLabel: query.trim() || draft.placeLabel.trim() || 'Custom Coordinates',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onApply(buildCleaned(), 'update');
    onClose();
  };

  const handleSaveAsNew = () => {
    onApply(buildCleaned(), 'create');
    onClose();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Edit Birth Parameters"
        className="h-full w-full max-w-md overflow-y-auto border-l border-[#1E293B] bg-[#0B0F17] p-6 text-[#E8ECF2]"
      >
        <div className="flex items-center justify-between border-b border-[#1E293B] pb-4">
          <div>
            <h2 className="text-lg font-semibold text-[#F8FAFC]">Birth Profiles & Parameters</h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Switch saved charts or type any birthplace to auto-fill coordinates.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close birth parameters drawer"
            className="flex h-9 w-9 items-center justify-center rounded-md border border-[#1E293B] text-[#94A3B8] transition-colors hover:border-[#334155] hover:text-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Saved Profiles Library */}
        <div className="mt-5 space-y-2 border-b border-[#1E293B] pb-5">
          <p className="text-xs font-medium text-[#94A3B8]">
            Saved Profiles ({savedProfiles.length})
          </p>
          <div className="max-h-40 divide-y divide-[#1E293B] overflow-y-auto rounded-md border border-[#1E293B] bg-[#070A10]">
            {savedProfiles.map((sp) => {
              const isAct = sp.id === activeProfileId;
              return (
                <div
                  key={sp.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 text-xs ${
                    isAct ? 'bg-[#131A26]' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSaved(sp.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className={`truncate font-medium ${isAct ? 'text-[#E5A93C]' : 'text-[#F1F5F9]'}`}>
                      {sp.name}
                      {isAct ? ' · Active' : ''}
                    </p>
                    <p className="truncate font-mono text-[10.5px] tabular-nums text-[#64748B]">
                      {sp.date} {sp.time} · {sp.placeLabel}
                    </p>
                  </button>
                  {savedProfiles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteSaved(sp.id)}
                      aria-label={`Delete ${sp.name}`}
                      className="shrink-0 p-1 text-[#64748B] transition-colors hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="profile-name" className="block text-xs font-medium text-[#94A3B8]">
              Chart Label / Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="mt-1.5 w-full rounded-md border border-[#1E293B] bg-[#070A10] px-3 py-2 text-sm text-[#F8FAFC] outline-none transition-colors focus:border-[#E5A93C]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-date" className="block text-xs font-medium text-[#94A3B8]">
                Birth Date
              </label>
              <input
                id="profile-date"
                type="date"
                required
                value={draft.date}
                onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                className="mt-1.5 w-full rounded-md border border-[#1E293B] bg-[#070A10] px-3 py-2 font-mono text-sm tabular-nums text-[#F8FAFC] outline-none transition-colors focus:border-[#E5A93C]"
              />
            </div>
            <div>
              <label htmlFor="profile-time" className="block text-xs font-medium text-[#94A3B8]">
                Local Time (24h)
              </label>
              <input
                id="profile-time"
                type="time"
                required
                value={draft.time}
                onChange={(e) => setDraft({ ...draft, time: e.target.value })}
                className="mt-1.5 w-full rounded-md border border-[#1E293B] bg-[#070A10] px-3 py-2 font-mono text-sm tabular-nums text-[#F8FAFC] outline-none transition-colors focus:border-[#E5A93C]"
              />
            </div>
          </div>

          {/* Automatic Birthplace Geocoding Search */}
          <div className="space-y-2">
            <label htmlFor="profile-birthplace-search" className="block text-xs font-medium text-[#94A3B8]">
              Birthplace (Auto-find Latitude & Longitude)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="profile-birthplace-search"
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setStatusMsg(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void runGeocode(query, true);
                    }
                  }}
                  placeholder="e.g. Jaipur, India or Toronto, Canada"
                  className="w-full rounded-md border border-[#1E293B] bg-[#070A10] py-2 pr-3 pl-8 text-sm text-[#F8FAFC] placeholder-[#64748B] outline-none transition-colors focus:border-[#E5A93C]"
                />
              </div>
              <button
                type="button"
                disabled={searching}
                onClick={() => void runGeocode(query, true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#334155] bg-[#131A26] px-3 py-2 text-xs font-medium text-[#E8ECF2] whitespace-nowrap transition-colors hover:border-[#E5A93C] hover:text-[#E5A93C] disabled:opacity-50"
              >
                {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Lookup'}
              </button>
            </div>

            {statusMsg && (
              <p className="font-mono text-[11px] tabular-nums text-[#38BDF8]">{statusMsg}</p>
            )}
            {lookupError && <p className="text-xs text-rose-300">{lookupError}</p>}

            {results.length > 0 && (
              <div className="max-h-40 divide-y divide-[#1E293B] overflow-y-auto rounded-md border border-[#1E293B] bg-[#070A10]">
                {results.map((r, i) => (
                  <button
                    key={`${r.label}-${i}`}
                    type="button"
                    onClick={() => {
                      applyPlace(r);
                      setResults([]);
                    }}
                    className="flex w-full items-start justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-[#131A26]"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate text-xs font-medium text-[#F1F5F9]">
                        <MapPin className="h-3 w-3 shrink-0 text-[#E5A93C]" />
                        {r.label}
                      </p>
                      <p className="mt-0.5 pl-4 font-mono text-[10.5px] tabular-nums text-[#94A3B8]">
                        {r.latitude.toFixed(4)}°N, {r.longitude.toFixed(4)}°E · UTC
                        {r.timezoneOffset >= 0 ? '+' : ''}
                        {r.timezoneOffset}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="profile-preset" className="block text-xs font-medium text-[#94A3B8]">
              Quick City Presets
            </label>
            <select
              id="profile-preset"
              value={CITY_PRESETS.some((c) => c.label === draft.placeLabel) ? draft.placeLabel : ''}
              onChange={(e) => handlePreset(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-[#1E293B] bg-[#070A10] px-3 py-2 text-sm text-[#F8FAFC] outline-none transition-colors focus:border-[#E5A93C]"
            >
              <option value="">Choose a preset city…</option>
              {CITY_PRESETS.map((city) => (
                <option key={city.label} value={city.label}>
                  {city.label} (UTC{city.timezoneOffset >= 0 ? '+' : ''}
                  {city.timezoneOffset})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="profile-lat" className="block text-xs font-medium text-[#94A3B8]">
                Latitude (°N)
              </label>
              <input
                id="profile-lat"
                type="number"
                step="0.0001"
                min="-66.5"
                max="66.5"
                required
                value={draft.latitude}
                onChange={(e) =>
                  setDraft({ ...draft, latitude: parseFloat(e.target.value) || 0 })
                }
                className="mt-1.5 w-full rounded-md border border-[#1E293B] bg-[#070A10] px-2.5 py-2 font-mono text-xs tabular-nums text-[#F8FAFC] outline-none focus:border-[#E5A93C]"
              />
            </div>
            <div>
              <label htmlFor="profile-lon" className="block text-xs font-medium text-[#94A3B8]">
                Longitude (°E)
              </label>
              <input
                id="profile-lon"
                type="number"
                step="0.0001"
                min="-180"
                max="180"
                required
                value={draft.longitude}
                onChange={(e) =>
                  setDraft({ ...draft, longitude: parseFloat(e.target.value) || 0 })
                }
                className="mt-1.5 w-full rounded-md border border-[#1E293B] bg-[#070A10] px-2.5 py-2 font-mono text-xs tabular-nums text-[#F8FAFC] outline-none focus:border-[#E5A93C]"
              />
            </div>
            <div>
              <label htmlFor="profile-tz" className="block text-xs font-medium text-[#94A3B8]">
                UTC Offset (h)
              </label>
              <input
                id="profile-tz"
                type="number"
                step="0.25"
                min="-12"
                max="14"
                required
                value={draft.timezoneOffset}
                onChange={(e) => setDraft({ ...draft, timezoneOffset: parseFloat(e.target.value) || 0 })}
                className="mt-1.5 w-full rounded-md border border-[#1E293B] bg-[#070A10] px-2.5 py-2 font-mono text-xs tabular-nums text-[#F8FAFC] outline-none focus:border-[#E5A93C]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#1E293B] pt-4">
            <button
              type="button"
              onClick={handleSaveAsNew}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#334155] bg-[#131A26] px-3.5 py-2 text-xs font-medium text-[#E8ECF2] transition-colors hover:border-[#38BDF8] hover:text-[#38BDF8] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Save as New
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#070A10] transition-colors hover:bg-[#F0B952] whitespace-nowrap"
            >
              Update Active
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
