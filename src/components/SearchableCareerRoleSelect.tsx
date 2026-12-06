import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Compass, Search, Sparkles, X } from 'lucide-react';
import {
  CAREER_ROLE_GROUPS,
  CUSTOM_CAREER_OPTION,
  NOT_SURE_CAREER_OPTION,
  isPresetCareerRole,
} from '../data/careerRolesCatalog';

interface SearchableCareerRoleSelectProps {
  value: string;
  onChange: (nextRole: string) => void;
  placeholder?: string;
  /** Degree- and branch-matched career roles shown by default */
  matchedRoles?: string[];
  /** Human-readable label for the student's degree/branch (e.g., "Electronics & Communication") */
  disciplineLabel?: string;
}

export function SearchableCareerRoleSelect({
  value,
  onChange,
  placeholder = 'Select or search a target career role...',
  matchedRoles,
  disciplineLabel,
}: SearchableCareerRoleSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [exploreCrossDisciplinary, setExploreCrossDisciplinary] = useState<boolean>(false);
  const [customMode, setCustomMode] = useState<boolean>(() => {
    const trimmed = value.trim();
    return Boolean(
      trimmed &&
        trimmed !== NOT_SURE_CAREER_OPTION &&
        trimmed !== CUSTOM_CAREER_OPTION &&
        !isPresetCareerRole(trimmed)
    );
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const trimmed = value.trim();
    if (!trimmed || trimmed === NOT_SURE_CAREER_OPTION || isPresetCareerRole(trimmed)) {
      setCustomMode(false);
    } else if (trimmed === CUSTOM_CAREER_OPTION) {
      setCustomMode(true);
    } else {
      setCustomMode(true);
    }
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 0);
    } else {
      setQuery('');
    }
  }, [open]);

  const hasMatchedRoles = Boolean(matchedRoles && matchedRoles.length > 0);
  const showFullCatalog = !hasMatchedRoles || exploreCrossDisciplinary || query.trim().length > 0;

  const filteredMatchedRoles = useMemo(() => {
    if (!matchedRoles || matchedRoles.length === 0) return [];
    const normalized = query.trim().toLowerCase();
    if (!normalized) return matchedRoles;
    return matchedRoles.filter((r) => r.toLowerCase().includes(normalized));
  }, [matchedRoles, query]);

  const filteredGroups = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return CAREER_ROLE_GROUPS;

    return CAREER_ROLE_GROUPS.map((group) => {
      const groupMatches = group.label.toLowerCase().includes(normalized);
      const roles = groupMatches
        ? group.roles
        : group.roles.filter((r) => r.toLowerCase().includes(normalized));
      return { ...group, roles };
    }).filter((g) => g.roles.length > 0);
  }, [query]);

  const displayLabel = customMode
    ? value && value !== CUSTOM_CAREER_OPTION
      ? `${CUSTOM_CAREER_OPTION}: ${value}`
      : CUSTOM_CAREER_OPTION
    : value || placeholder;

  const handleSelectPreset = (role: string) => {
    setCustomMode(false);
    onChange(role);
    setOpen(false);
  };

  const handleSelectNotSure = () => {
    setCustomMode(false);
    onChange(NOT_SURE_CAREER_OPTION);
    setOpen(false);
  };

  const handleSelectCustom = () => {
    setCustomMode(true);
    if (!value || value === NOT_SURE_CAREER_OPTION || isPresetCareerRole(value)) {
      onChange('');
    }
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative space-y-2">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="sp-input w-full px-3 py-2 text-sm flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <span className={`truncate ${value ? 'text-[#F1F5F9]' : 'text-[#94A3B8]'}`}>
          {displayLabel}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-[#94A3B8] transition-transform duration-200 ${
            open ? 'rotate-180 text-[#22D3EE]' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Target Career Role options"
          className="absolute left-0 right-0 z-50 mt-1 rounded-[12px] bg-[#0B1A2E] border border-[#1E3A5F] shadow-2xl overflow-hidden"
        >
          {/* Sticky Search Bar & Cross-Disciplinary Toggle */}
          <div className="p-2.5 border-b border-[#1E3A5F] bg-[#132741]/90 space-y-2">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search career roles (e.g., Embedded Systems, Financial Analyst, Content Writer)..."
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-[8px] bg-[#0B1A2E] border border-[#1E3A5F] text-[#F1F5F9] placeholder-[#94A3B8] focus:outline-none focus:border-[#14B8A6]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {hasMatchedRoles && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-[#94A3B8] truncate">
                  {exploreCrossDisciplinary
                    ? 'Showing all non-medical career roles'
                    : `Matched to ${disciplineLabel || 'your degree'}`}
                </span>
                <button
                  type="button"
                  onClick={() => setExploreCrossDisciplinary((prev) => !prev)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors cursor-pointer shrink-0 ${
                    exploreCrossDisciplinary
                      ? 'bg-[#22D3EE]/20 text-[#22D3EE] border border-[#22D3EE]/40'
                      : 'bg-[#0B1A2E] text-[#CBD5E1] border border-[#1E3A5F] hover:border-[#14B8A6]/60'
                  }`}
                >
                  <Compass className="w-3 h-3" />
                  <span>
                    {exploreCrossDisciplinary
                      ? 'Show Degree-Matched Only'
                      : 'Explore Cross-Disciplinary Roles'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Scrollable Options List */}
          <div className="max-h-72 overflow-y-auto divide-y divide-[#1E3A5F]/60">
            {/* Degree-Matched Section */}
            {hasMatchedRoles && filteredMatchedRoles.length > 0 && (
              <div className="py-1.5">
                <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-[#22D3EE] bg-[#0B1A2E]/95 sticky top-0">
                  Recommended for {disciplineLabel || 'Your Degree & Branch'}
                </div>
                <div className="px-1.5 space-y-0.5 mt-0.5">
                  {filteredMatchedRoles.map((roleName) => {
                    const selected =
                      !customMode && value.toLowerCase() === roleName.toLowerCase();
                    return (
                      <button
                        key={`matched-${roleName}`}
                        type="button"
                        onClick={() => handleSelectPreset(roleName)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs rounded-[8px] text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#14B8A6]/20 text-[#22D3EE] font-semibold'
                            : 'text-[#F1F5F9] hover:bg-[#132741]'
                        }`}
                      >
                        <span className="truncate">{roleName}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Special Options */}
            <div className="p-1.5 space-y-1 bg-[#132741]/40">
              <button
                type="button"
                onClick={handleSelectNotSure}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 text-xs rounded-[8px] text-left transition-colors cursor-pointer ${
                  !customMode && value === NOT_SURE_CAREER_OPTION
                    ? 'bg-[#14B8A6]/20 text-[#22D3EE] font-semibold'
                    : 'text-[#CBD5E1] hover:bg-[#132741]'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#F5B942]" />
                  <span>{NOT_SURE_CAREER_OPTION}</span>
                </span>
                {!customMode && value === NOT_SURE_CAREER_OPTION && (
                  <Check className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />
                )}
              </button>

              <button
                type="button"
                onClick={handleSelectCustom}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 text-xs rounded-[8px] text-left transition-colors cursor-pointer ${
                  customMode
                    ? 'bg-[#14B8A6]/20 text-[#22D3EE] font-semibold'
                    : 'text-[#CBD5E1] hover:bg-[#132741]'
                }`}
              >
                <span>{CUSTOM_CAREER_OPTION}</span>
                {customMode && <Check className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />}
              </button>
            </div>

            {/* Full Cross-Disciplinary Catalog (shown when toggle enabled or searching) */}
            {showFullCatalog &&
              (filteredGroups.length === 0 ? (
                <div className="p-4 text-center space-y-2">
                  <p className="text-xs text-[#94A3B8]">
                    No preset role matches &ldquo;{query}&rdquo;.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomMode(true);
                      onChange(query.trim());
                      setOpen(false);
                    }}
                    className="text-xs font-semibold text-[#22D3EE] hover:underline cursor-pointer"
                  >
                    Use &ldquo;{query.trim()}&rdquo; as a custom career goal
                  </button>
                </div>
              ) : (
                filteredGroups.map((group) => (
                  <div key={group.id} className="py-1.5">
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-[#14B8A6] bg-[#0B1A2E]/95 sticky top-0">
                      {group.label}
                    </div>
                    <div className="px-1.5 space-y-0.5 mt-0.5">
                      {group.roles.map((roleName) => {
                        const selected =
                          !customMode && value.toLowerCase() === roleName.toLowerCase();
                        return (
                          <button
                            key={`${group.id}-${roleName}`}
                            type="button"
                            onClick={() => handleSelectPreset(roleName)}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs rounded-[8px] text-left transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#14B8A6]/20 text-[#22D3EE] font-semibold'
                                : 'text-[#E2E8F0] hover:bg-[#132741]'
                            }`}
                          >
                            <span className="truncate">{roleName}</span>
                            {selected && <Check className="w-3.5 h-3.5 text-[#14B8A6] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              ))}
          </div>
        </div>
      )}

      {customMode && (
        <input
          type="text"
          value={value === CUSTOM_CAREER_OPTION ? '' : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Enter your custom career goal (e.g., Sports Analyst, FinTech Founder)"
          className="sp-input w-full px-3 py-2 text-sm"
        />
      )}
    </div>
  );
}
