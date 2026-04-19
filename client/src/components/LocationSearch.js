import React, { useState, useEffect, useRef, useCallback } from "react";
import "./LocationSearch.css";

/**
 * LocationSearch
 * ──────────────
 * A search input that queries OpenStreetMap Nominatim for address suggestions.
 * No API key required. Free to use.
 *
 * Props:
 *   placeholder  — input placeholder text
 *   value        — controlled string value (the selected address label)
 *   onSelect     — called with { lat, lng, address } when user picks a result
 *   dotColor     — "blue" | "red" | "green" — the dot shown left of the input
 *   disabled     — disables the input
 */
export default function LocationSearch({
  placeholder = "Search location...",
  value       = "",
  onSelect,
  dotColor    = "blue",
  disabled    = false,
}) {
  const [query,       setQuery]       = useState(value);
  const [results,     setResults]     = useState([]);
  const [loading,     setLoading]     = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1); // for keyboard nav

  const inputRef    = useRef(null);
  const dropdownRef = useRef(null);
  const debounceRef = useRef(null);

  // Keep query in sync if external value changes (e.g. map click fills field)
  useEffect(() => {
    setQuery(value);
  }, [value]);

  // ── Search Nominatim ──────────────────────────────────────────────────────

  const searchNominatim = useCallback(async (searchText) => {
    if (!searchText || searchText.trim().length < 3) {
      setResults([]);
      setShowDropdown(false);
      return;
    }

    setLoading(true);
    try {
      const encoded = encodeURIComponent(searchText.trim());
      const res = await fetch(
        // limit=6 keeps the dropdown short; format=json; addressdetails for richer label
        `https://nominatim.openstreetmap.org/search?q=${encoded}&format=json&limit=6&addressdetails=1`,
        {
          headers: {
            // Nominatim requires a User-Agent identifying your app
            "Accept-Language": "en",
          },
        }
      );
      const data = await res.json();

      const mapped = data.map((item) => ({
        id:      item.place_id,
        address: item.display_name,
        lat:     parseFloat(item.lat),
        lng:     parseFloat(item.lon),
        type:    item.type,
      }));

      setResults(mapped);
      setShowDropdown(mapped.length > 0);
      setActiveIndex(-1);
    } catch (err) {
      console.error("Nominatim search failed:", err);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Debounce — wait 400 ms after user stops typing ───────────────────────

  const handleChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    setShowDropdown(false);

    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      searchNominatim(val);
    }, 400);
  };

  // ── Select a result ───────────────────────────────────────────────────────

  const handleSelect = (result) => {
    setQuery(result.address);
    setResults([]);
    setShowDropdown(false);
    if (onSelect) {
      onSelect({ lat: result.lat, lng: result.lng, address: result.address });
    }
  };

  // ── Clear input ───────────────────────────────────────────────────────────

  const handleClear = () => {
    setQuery("");
    setResults([]);
    setShowDropdown(false);
    inputRef.current?.focus();
  };

  // ── Keyboard navigation (↑↓ Enter Escape) ────────────────────────────────

  const handleKeyDown = (e) => {
    if (!showDropdown || results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      handleSelect(results[activeIndex]);
    } else if (e.key === "Escape") {
      setShowDropdown(false);
    }
  };

  // ── Close dropdown when clicking outside ─────────────────────────────────

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (
        dropdownRef.current  && !dropdownRef.current.contains(e.target) &&
        inputRef.current     && !inputRef.current.contains(e.target)
      ) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // ── Cleanup debounce on unmount ───────────────────────────────────────────

  useEffect(() => {
    return () => clearTimeout(debounceRef.current);
  }, []);

  // ── Helpers ───────────────────────────────────────────────────────────────

  // Shorten long Nominatim display_name for the dropdown item subtitle
  const shortAddress = (addr) => {
    const parts = addr.split(",");
    return parts.slice(0, 3).join(",").trim();
  };

  const typeIcon = (type) => {
    const icons = {
      city: "🏙️", town: "🏘️", village: "🏡", suburb: "🏘️",
      road: "🛣️",  house: "🏠", amenity: "📍", station: "🚉",
    };
    return icons[type] || "📍";
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="location-search">
      <div className="ls-input-wrapper">
        {/* Coloured dot indicator */}
        <span className={`ls-dot ls-dot--${dotColor}`}>●</span>

        <input
          ref={inputRef}
          type="text"
          className="ls-input"
          placeholder={placeholder}
          value={query}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={() => results.length > 0 && setShowDropdown(true)}
          disabled={disabled}
          autoComplete="off"
          spellCheck="false"
        />

        {/* Loading spinner or clear button */}
        {loading ? (
          <span className="ls-spinner" />
        ) : query.length > 0 ? (
          <button className="ls-clear" onClick={handleClear} tabIndex={-1} title="Clear">
            ✕
          </button>
        ) : null}
      </div>

      {/* Suggestions dropdown */}
      {showDropdown && results.length > 0 && (
        <ul className="ls-dropdown" ref={dropdownRef}>
          {results.map((r, idx) => (
            <li
              key={r.id}
              className={`ls-item ${idx === activeIndex ? "ls-item--active" : ""}`}
              onMouseDown={() => handleSelect(r)} // mouseDown fires before blur
              onMouseEnter={() => setActiveIndex(idx)}
            >
              <span className="ls-item-icon">{typeIcon(r.type)}</span>
              <div className="ls-item-text">
                <div className="ls-item-main">{shortAddress(r.address)}</div>
                <div className="ls-item-sub">
                  {r.address.split(",").slice(3, 6).join(",").trim()}
                </div>
              </div>
            </li>
          ))}
          <li className="ls-footer">Powered by OpenStreetMap</li>
        </ul>
      )}

      {/* No results hint */}
      {showDropdown && results.length === 0 && !loading && query.length >= 3 && (
        <div className="ls-no-results">No results found for "{query}"</div>
      )}
    </div>
  );
}
