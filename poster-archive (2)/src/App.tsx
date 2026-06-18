/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Plus, 
  Trash2, 
  Edit3, 
  Upload, 
  Link, 
  Compass, 
  Info,
  Calendar,
  MapPin,
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize2
} from 'lucide-react';
import { posters as defaultPosters } from './data';
import { Poster } from './types';

export default function App() {
  // Core dynamic posters list persisted in localStorage
  const [posters, setPosters] = useState<Poster[]>(() => {
    const saved = localStorage.getItem('archive_posters');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return defaultPosters;
      }
    }
    return defaultPosters;
  });

  // Save changes automatically
  useEffect(() => {
    localStorage.setItem('archive_posters', JSON.stringify(posters));
  }, [posters]);

  // Selected specimen detail modal state
  const [selectedPosterId, setSelectedPosterId] = useState<string | null>(null);

  // Archive Creation/Edition state
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingPoster, setEditingPoster] = useState<Poster | null>(null);

  // Form states for adding/editing posters
  const [formTitle, setFormTitle] = useState('');
  const [formEnglishTitle, setFormEnglishTitle] = useState('');
  const [formSubtitle, setFormSubtitle] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formImage, setFormImage] = useState(''); // can be local base64 or URL
  const [formColors, setFormColors] = useState<string[]>(['#1A1A1A', '#AEB0B2']);
  const [formTags, setFormTags] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formOriginalText, setFormOriginalText] = useState('');
  const [imageInputMode, setImageInputMode] = useState<'upload' | 'url'>('upload');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Find currently active poster
  const activePoster = useMemo(() => {
    return posters.find(p => p.id === selectedPosterId) || null;
  }, [posters, selectedPosterId]);

  // Reset form helper
  const resetForm = () => {
    setFormTitle('');
    setFormEnglishTitle('');
    setFormSubtitle('');
    setFormDate('');
    setFormLocation('');
    setFormImage('');
    setFormColors(['#1A1A1A', '#AEB0B2']);
    setFormTags('');
    setFormDescription('');
    setFormOriginalText('');
    setEditingPoster(null);
  };

  // Open editor for creating
  const handleOpenCreator = () => {
    resetForm();
    setIsEditorOpen(true);
  };

  // Open editor for modifying
  const handleOpenModifier = (poster: Poster, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingPoster(poster);
    setFormTitle(poster.title);
    setFormEnglishTitle(poster.englishTitle);
    setFormSubtitle(poster.subtitle || '');
    setFormDate(poster.date);
    setFormLocation(poster.location);
    setFormImage(poster.image);
    setFormColors(poster.colors);
    setFormTags(poster.tags.join(', '));
    setFormDescription(poster.description);
    setFormOriginalText(poster.originalText || '');
    setImageInputMode(poster.image.startsWith('data:') ? 'upload' : 'url');
    setIsEditorOpen(true);
  };

  // Extract color swatches from image via canvas helper
  const extractColorsFromImage = (base64Url: string) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        canvas.width = 40;
        canvas.height = 40;
        ctx.drawImage(img, 0, 0, 40, 40);
        const data = ctx.getImageData(0, 0, 40, 40).data;

        // Group slightly similar colors
        const colorCounts: { [key: string]: number } = {};
        for (let i = 0; i < data.length; i += 4) {
          const r = Math.round(data[i] / 30) * 30;
          const g = Math.round(data[i+1] / 30) * 30;
          const b = Math.round(data[i+2] / 30) * 30;
          // Format as hex
          const hex = `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase()}`;
          colorCounts[hex] = (colorCounts[hex] || 0) + 1;
        }

        // Sort by counts and pick top 4
        const sorted = Object.keys(colorCounts).sort((a, b) => colorCounts[b] - colorCounts[a]);
        const dominant = sorted.filter(c => c !== '#FFFFFF' && c !== '#000000').slice(0, 3);
        if (dominant.length < 3) {
          dominant.push('#1A1A1A', '#AEB0B2');
        }
        setFormColors(dominant.slice(0, 4));
      } catch (_) {
        // Fallback
      }
    };
    img.src = base64Url;
  };

  // Handle local image file upload
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        // Scale down image on upload if large, keeping base64 database compact
        const img = new Image();
        img.onload = () => {
          const maxDim = 800;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            const compressedBase64 = canvas.toDataURL('image/jpeg', 0.82);
            setFormImage(compressedBase64);
            extractColorsFromImage(compressedBase64);
          } else {
            setFormImage(result);
            extractColorsFromImage(result);
          }
        };
        img.src = result;
      };
      reader.readAsDataURL(file);
    }
  };

  // Submit creator/editor
  const handleSavePoster = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formImage.trim()) {
      alert('Poster title and image source are required.');
      return;
    }

    const processedTags = formTags
      .split(',')
      .map(t => t.trim())
      .filter(t => t.length > 0);

    if (editingPoster) {
      // Modify
      setPosters(prev => prev.map(p => p.id === editingPoster.id ? {
        ...p,
        title: formTitle,
        englishTitle: formEnglishTitle || formTitle,
        subtitle: formSubtitle,
        date: formDate || '2026',
        location: formLocation || 'Unknown Venue',
        image: formImage,
        colors: formColors,
        tags: processedTags.length > 0 ? processedTags : ['Exhibition'],
        description: formDescription || 'Description not provided',
        originalText: formOriginalText || 'Transcription not documented'
      } : p));
    } else {
      // Create New
      const newPoster: Poster = {
        id: String(Date.now()),
        title: formTitle,
        englishTitle: formEnglishTitle || formTitle,
        subtitle: formSubtitle,
        date: formDate || '2026',
        location: formLocation || 'Unknown Venue',
        image: formImage,
        colors: formColors,
        tags: processedTags.length > 0 ? processedTags : ['Exhibition'],
        description: formDescription || 'Description not provided',
        originalText: formOriginalText || 'Transcription not documented'
      };
      setPosters(prev => [newPoster, ...prev]);
    }

    setIsEditorOpen(false);
    resetForm();
  };

  // Delete specimen
  const handleDeletePoster = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (window.confirm('Are you sure you want to permanently delete this archive specimen?')) {
      setPosters(prev => prev.filter(p => p.id !== id));
      if (selectedPosterId === id) {
        setSelectedPosterId(null);
      }
    }
  };

  // Clear archive completely
  const handleClearArchive = () => {
    if (window.confirm('Are you sure you want to delete all posters and start completely fresh?')) {
      setPosters([]);
      localStorage.removeItem('archive_posters');
    }
  };

  // Reset to default
  const handleResetToDefaults = () => {
    if (window.confirm('Do you want to reset the archive to the default starting example?')) {
      setPosters(defaultPosters);
      localStorage.setItem('archive_posters', JSON.stringify(defaultPosters));
    }
  };

  // Fast Navigation in Detail modal
  const handlePrevPoster = () => {
    if (!selectedPosterId || posters.length <= 1) return;
    const currentIndex = posters.findIndex(p => p.id === selectedPosterId);
    if (currentIndex > 0) {
      setSelectedPosterId(posters[currentIndex - 1].id);
    } else {
      setSelectedPosterId(posters[posters.length - 1].id);
    }
  };

  const handleNextPoster = () => {
    if (!selectedPosterId || posters.length <= 1) return;
    const currentIndex = posters.findIndex(p => p.id === selectedPosterId);
    if (currentIndex < posters.length - 1) {
      setSelectedPosterId(posters[currentIndex + 1].id);
    } else {
      setSelectedPosterId(posters[0].id);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBFBFB] text-[#1A1A1A] flex flex-col items-center selection:bg-neutral-100 selection:text-neutral-900 antialiased font-sans">
      
      {/* Centered Minimal Header */}
      <header className="w-full max-w-5xl px-6 pt-20 pb-16 text-center border-b border-neutral-100 relative">
        <h1 className="text-xl font-light tracking-[0.25em] uppercase text-[#1A1A1A]">
          Poster Archive
        </h1>
        <p className="text-[10px] text-neutral-400 mt-2.5 uppercase tracking-widest font-mono">
          Interactive graphic indexing — {posters.length} active collection units
        </p>
        
        {/* Quick actions top bar */}
        <div className="flex justify-center gap-4 mt-6">
          <button
            onClick={handleOpenCreator}
            className="px-4 py-1.5 bg-[#1A1A1A] text-white hover:bg-black text-[10px] uppercase tracking-widest font-medium transition flex items-center gap-2"
          >
            <Plus size={11} />
            <span>Upload New Poster (포스터 업로드)</span>
          </button>
        </div>
      </header>

      {/* Main Grid Stage */}
      <main className="w-full max-w-5xl px-6 py-12 flex-1">
        {posters.length === 0 ? (
          /* Empty State prompt to capture user uploads */
          <div className="flex flex-col items-center justify-center py-24 bg-white border border-neutral-150 text-center px-4 rounded-none">
            <div className="h-12 w-12 rounded-none bg-[#FAFAFA] border border-dashed border-neutral-300 flex items-center justify-center text-neutral-400 mb-5">
              <Upload size={18} />
            </div>
            <h3 className="text-xs font-semibold tracking-widest uppercase font-mono mb-2">No Archived Specimen</h3>
            <p className="text-[11px] text-neutral-500 max-w-sm mb-6">
              The archive is currently empty. Start uploading your own posters with custom metadata, or restore the baseline system example.
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleOpenCreator}
                className="px-4 py-2 bg-[#1A1A1A] text-white hover:bg-black text-[10px] uppercase tracking-widest font-medium transition"
              >
                Upload First File
              </button>
              <button
                onClick={handleResetToDefaults}
                className="px-4 py-2 bg-white text-neutral-600 hover:text-black border border-neutral-250 text-[10px] uppercase tracking-widest font-medium transition"
              >
                Restore Base Example
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-8 gap-y-12">
            
            {posters.map((poster) => (
              <article
                key={poster.id}
                onClick={() => setSelectedPosterId(poster.id)}
                className="group cursor-pointer flex flex-col gap-3.5 relative"
              >
                {/* 3:4 locked visual frame with overlay */}
                <div className="aspect-[3/4] w-full bg-[#FAFAFA] overflow-hidden relative border border-neutral-200/50">
                  <img
                    src={poster.image}
                    alt={poster.englishTitle}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.015]"
                  />
                  
                  {/* Subtle color dot indices on top corner */}
                  <div className="absolute top-2.5 right-2.5 flex gap-1 z-10">
                    {poster.colors.slice(0, 3).map((col, idx) => (
                      <span 
                        key={idx}
                        className="h-1.5 w-1.5 rounded-none border border-white/20 shadow-xs"
                        style={{ backgroundColor: col }}
                      />
                    ))}
                  </div>

                  {/* Absolute Minimal Action triggers shown on hover */}
                  <div className="absolute inset-0 bg-neutral-900/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center gap-2">
                    <button
                      onClick={(e) => handleOpenModifier(poster, e)}
                      title="Edit metadata"
                      className="bg-white/95 hover:bg-white text-neutral-700 hover:text-black p-2 border border-neutral-200 transition shadow-sm z-10"
                    >
                      <Edit3 size={11} />
                    </button>
                    <button
                      onClick={(e) => handleDeletePoster(poster.id, e)}
                      title="Delete specimen"
                      className="bg-white/95 hover:bg-neutral-50 text-red-600 p-2 border border-neutral-205 transition shadow-sm z-10"
                    >
                      <Trash2 size={11} />
                    </button>
                    <div className="bg-white px-2 py-1 text-[8px] uppercase tracking-widest border border-neutral-200 absolute bottom-3 text-neutral-800 font-mono shadow-xs">
                      SPECIMEN No.{poster.id.substring(0, 4)}
                    </div>
                  </div>
                </div>

                {/* Typography metadata metadata fields */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono text-neutral-400 uppercase tracking-widest">
                      {poster.date}
                    </span>
                    <span className="text-[9px] font-mono text-neutral-400 uppercase tracking-wider truncate max-w-[100px]">
                      {poster.location.split(' (')[0]}
                    </span>
                  </div>
                  <h3 className="text-xs font-semibold text-neutral-900 tracking-tight leading-snug line-clamp-1">
                    {poster.title}
                  </h3>
                  <p className="text-[10px] text-neutral-400 font-mono tracking-normal leading-none line-clamp-1">
                    {poster.englishTitle}
                  </p>
                </div>
              </article>
            ))}

            {/* Quick action grid placeholder for creating new item */}
            <article 
              onClick={handleOpenCreator}
              className="aspect-[3/4] w-full border border-dashed border-neutral-300 hover:border-black/60 bg-white hover:bg-neutral-50/40 cursor-pointer flex flex-col items-center justify-center p-6 text-center transition duration-300 group"
            >
              <div className="h-10 w-10 flex items-center justify-center border border-neutral-300 group-hover:border-black/60 text-neutral-400 group-hover:text-black transition duration-300 mb-3">
                <Plus size={16} />
              </div>
              <p className="text-[10px] font-mono uppercase tracking-widest text-neutral-500 group-hover:text-black transition">
                Add New Specimen
              </p>
            </article>
          </div>
        )}
      </main>

      {/* Minimal clean footer */}
      <footer className="w-full max-w-5xl px-6 py-12 border-t border-neutral-100 text-center text-[10px] text-[#A3A3A3] uppercase tracking-widest font-mono flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>© 2026 Archive Studio. Documenting Graphic Ephemera in Seoul.</div>
        <div className="flex gap-4">
          <button onClick={handleResetToDefaults} className="hover:text-black hover:underline">Reset default</button>
          <span>/</span>
          <span className="text-[#1A1A1A]">Digital Negatives Only</span>
        </div>
      </footer>

      {/* Modern Specimen Creator/Modifier Dialog */}
      <AnimatePresence>
        {isEditorOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
            
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsEditorOpen(false)}
              className="fixed inset-0 bg-[#1A1A1A]/35 backdrop-blur-xs"
            />

            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="bg-white border border-neutral-250 rounded-none w-full max-w-2xl shadow-xl overflow-hidden relative z-10 text-[#1A1A1A] max-h-[92vh] flex flex-col"
            >
              {/* Header */}
              <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between bg-neutral-50">
                <h3 className="text-xs font-semibold uppercase tracking-widest font-mono">
                  {editingPoster ? 'Modify Specimen Index' : 'Add Poster to Archive'}
                </h3>
                <button
                  onClick={() => setIsEditorOpen(false)}
                  className="h-6 w-6 text-neutral-400 hover:text-black hover:bg-neutral-100 border border-neutral-200 flex items-center justify-center"
                >
                  <X size={11} />
                </button>
              </div>

              {/* Scrollable Form */}
              <form onSubmit={handleSavePoster} className="p-6 overflow-y-auto space-y-5 flex-1">
                
                {/* Visual Image Setup */}
                <div className="space-y-2">
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-400 font-semibold">
                    1. Poster Image Location (시각 소스 등록)
                  </label>
                  
                  {/* Select approach */}
                  <div className="flex gap-2 p-1 bg-neutral-100 border border-neutral-200">
                    <button
                      type="button"
                      onClick={() => setImageInputMode('upload')}
                      className={`flex-1 py-1 text-[10px] uppercase tracking-wider font-mono transition ${imageInputMode === 'upload' ? 'bg-white text-black font-semibold' : 'text-neutral-500 hover:text-black'}`}
                    >
                      Local File Upload (파일 업로드)
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageInputMode('url')}
                      className={`flex-1 py-1 text-[10px] uppercase tracking-wider font-mono transition ${imageInputMode === 'url' ? 'bg-white text-black font-semibold' : 'text-neutral-500 hover:text-black'}`}
                    >
                      Relative Asset Path / URL (경로 지정)
                    </button>
                  </div>

                  {imageInputMode === 'upload' ? (
                    <div className="border border-dashed border-neutral-300 bg-neutral-50 p-6 text-center space-y-3">
                      {formImage ? (
                        <div className="space-y-3">
                          <img 
                            src={formImage} 
                            className="max-h-36 mx-auto border border-neutral-200 p-1 bg-white" 
                            alt="Selected specimen" 
                          />
                          <p className="text-[9px] font-mono text-emerald-500">
                            IMAGE INTEGRATED SUCCESSFULLY
                          </p>
                          <button
                            type="button"
                            onClick={() => setFormImage('')}
                            className="text-[9px] uppercase tracking-widest text-red-500 font-mono hover:underline"
                          >
                            Remove Current File
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <Upload className="mx-auto text-neutral-400" size={20} />
                          <p className="text-[10px] font-mono text-neutral-500">
                            Drag or click to choose an image file (PNG, JPG, SVG)
                          </p>
                          <input
                            type="file"
                            accept="image/*"
                            ref={fileInputRef}
                            onChange={handleImageFileChange}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-3 py-1 bg-white border border-neutral-250 text-[9px] font-mono uppercase tracking-widest hover:text-black hover:border-black transition"
                          >
                            Choose File
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <input
                        type="text"
                        placeholder="e.g. /posters/1.png or https://example.com/asset.jpg"
                        value={formImage}
                        onChange={(e) => {
                          setFormImage(e.target.value);
                          if (e.target.value.startsWith('http')) {
                            extractColorsFromImage(e.target.value);
                          }
                        }}
                        className="w-full px-3 py-2 border border-neutral-250 text-xs font-mono text-[#1A1A1A] placeholder-neutral-400 focus:outline-none focus:border-black bg-white"
                      />
                      <p className="text-[9px] text-neutral-400 font-sans font-light">
                        Tip: You can use files from the public folder by typing <strong className="font-medium text-neutral-600">/posters/1.png</strong>.
                      </p>
                    </div>
                  )}
                </div>

                {/* Primary Identifiers */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-400 font-semibold">
                      Main Title (포스터명 / 국문 등)
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="언리미티드 에디션 2026"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      className="w-full px-3 py-2 border border-neutral-250 text-xs text-[#1A1A1A] placeholder-neutral-400 focus:outline-none focus:border-black bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-400 font-semibold">
                      English Title (영문 타이틀)
                    </label>
                    <input
                      type="text"
                      placeholder="Unlimited Edition 2026"
                      value={formEnglishTitle}
                      onChange={(e) => setFormEnglishTitle(e.target.value)}
                      className="w-full px-3 py-2 border border-neutral-250 text-xs font-mono text-[#1A1A1A] placeholder-neutral-400 focus:outline-none focus:border-black bg-white"
                    />
                  </div>
                </div>

                {/* Optional description labels */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                    Subtitle (한줄 소개 / 부제)
                  </label>
                  <input
                    type="text"
                    placeholder="서울아트북페어 / Seoul Art Book Fair"
                    value={formSubtitle}
                    onChange={(e) => setFormSubtitle(e.target.value)}
                    className="w-full px-3 py-2 border border-neutral-250 text-xs text-[#1A1A1A] placeholder-neutral-400 focus:outline-none focus:border-black bg-white"
                  />
                </div>

                {/* Dates & Locations */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                      Date (개최 년도 / 기간)
                    </label>
                    <input
                      type="text"
                      placeholder="2026"
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full px-3 py-2 border border-neutral-250 text-xs text-[#1A1A1A] placeholder-neutral-400 focus:outline-none focus:border-black bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                      Location / Venue (전시 및 소장 장소)
                    </label>
                    <input
                      type="text"
                      placeholder="Seoul, Buk-Seoul Museum of Art"
                      value={formLocation}
                      onChange={(e) => setFormLocation(e.target.value)}
                      className="w-full px-3 py-2 border border-neutral-250 text-xs text-[#1A1A1A] placeholder-neutral-400 focus:outline-none focus:border-black bg-white"
                    />
                  </div>
                </div>

                {/* Subtag indices */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                    Category Tags (쉼표로 구분)
                  </label>
                  <input
                    type="text"
                    placeholder="Book Fair, Exhibition, Seoul"
                    value={formTags}
                    onChange={(e) => setFormTags(e.target.value)}
                    className="w-full px-3 py-2 border border-neutral-250 text-xs font-mono text-[#1A1A1A] placeholder-neutral-400 focus:outline-none focus:border-black bg-white"
                  />
                </div>

                {/* Visual Commentary Narrative */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                    Description (시각 분석 및 작품 해설)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="서울시립 북서울미술관에서 전개되는 공예, 디자인 아카이브..."
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    className="w-full px-3 py-2 border border-neutral-250 text-xs text-[#1A1A1A] placeholder-neutral-400 focus:outline-none focus:border-black bg-white resize-none"
                  />
                </div>

                {/* Generated auto-color palette swatches */}
                <div className="space-y-2">
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                    Aesthetic Swatches (추출된 메인 색상)
                  </label>
                  <div className="flex gap-2">
                    {formColors.map((color, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 bg-neutral-50 px-2 py-1.5 border border-neutral-200">
                        <span className="h-3 w-3 inline-block border border-neutral-300" style={{ backgroundColor: color }} />
                        <input
                          type="text"
                          value={color}
                          onChange={(e) => {
                            const updated = [...formColors];
                            updated[idx] = e.target.value;
                            setFormColors(updated);
                          }}
                          className="w-14 text-[9px] font-mono text-[#1A1A1A] select-all bg-transparent focus:outline-none"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setFormColors(prev => [...prev, '#D1D1D1'])}
                      className="px-2 border border-[#D1D1D1] text-[10px] hover:bg-neutral-50 font-mono"
                    >
                      + Add Swatch
                    </button>
                  </div>
                </div>

                {/* Restored glyph transcripts */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                    Original Text Transcripts (포스터 내 텍스트 해독 / 보존 데이터)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="November 6, 2026 – November 8..."
                    value={formOriginalText}
                    onChange={(e) => setFormOriginalText(e.target.value)}
                    className="w-full px-3 py-2 border border-neutral-250 text-xs font-mono text-[#1A1A1A] placeholder-neutral-400 focus:outline-none focus:border-black bg-white resize-none"
                  />
                </div>

                {/* Submit Controls */}
                <div className="pt-4 border-t border-neutral-100 flex justify-end gap-3 font-mono">
                  <button
                    type="button"
                    onClick={() => { setIsEditorOpen(false); resetForm(); }}
                    className="px-4 py-2 border border-neutral-250 text-neutral-500 hover:text-black text-[10px] uppercase tracking-widest transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#1A1A1A] hover:bg-black text-white text-[10px] uppercase tracking-widest transition"
                  >
                    Save Specimen
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modern Specimen Details inspection Overlay */}
      <AnimatePresence>
        {activePoster && (
          <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
            
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedPosterId(null)}
              className="fixed inset-0 bg-[#1A1A1A]/40 backdrop-blur-xs"
            />

            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="bg-white border border-neutral-200 w-full max-w-4xl shadow-xl overflow-hidden relative z-10 flex flex-col md:flex-row max-h-[90vh] md:max-h-[80vh] text-[#1A1A1A]"
            >
              {/* Absolutes close trigger */}
              <button
                onClick={() => setSelectedPosterId(null)}
                className="absolute top-4 right-4 z-30 h-8 w-8 bg-white hover:bg-neutral-50 text-neutral-500 hover:text-black transition flex items-center justify-center border border-neutral-200"
              >
                <X size={13} />
              </button>

              {/* Viewport display panel */}
              <div className="w-full md:w-[50%] bg-[#FAFAFA] flex items-center justify-center p-8 border-b md:border-b-0 md:border-r border-neutral-200 relative">
                <img
                  src={activePoster.image}
                  alt={activePoster.englishTitle}
                  referrerPolicy="no-referrer"
                  className="max-w-full max-h-[45vh] md:max-h-[58vh] object-contain shadow-sm border border-neutral-200 bg-white p-2"
                />

                {/* Left/Right fast navigations */}
                <div className="absolute left-4 bottom-4 flex gap-1 z-10">
                  <button 
                    onClick={handlePrevPoster}
                    className="bg-white hover:bg-neutral-50 border border-neutral-200 text-neutral-600 p-1.5 transition"
                  >
                    <ChevronLeft size={13} />
                  </button>
                  <button 
                    onClick={handleNextPoster}
                    className="bg-white hover:bg-neutral-50 border border-neutral-200 text-neutral-600 p-1.5 transition"
                  >
                    <ChevronRight size={13} />
                  </button>
                </div>
              </div>

              {/* Data Commentary specifications */}
              <div className="w-full md:w-[50%] p-8 flex flex-col justify-between overflow-y-auto max-h-[45vh] md:max-h-none bg-white">
                <div className="space-y-6">
                  
                  <div className="flex items-center gap-3">
                    <span className="text-[9px] font-mono tracking-widest text-neutral-400 uppercase">
                      Specimen No.{activePoster.id.substring(0, 8)}
                    </span>
                    <button
                      onClick={() => handleOpenModifier(activePoster)}
                      className="text-[9px] font-mono text-neutral-500 hover:text-black hover:underline uppercase flex items-center gap-1"
                    >
                      <Edit3 size={10} /> Edit index
                    </button>
                  </div>

                  <div>
                    <h2 className="text-lg font-light text-neutral-950 tracking-wide uppercase">
                      {activePoster.title}
                    </h2>
                    <p className="text-xs font-mono text-neutral-500 tracking-wide mt-1">
                      {activePoster.englishTitle}
                    </p>
                  </div>

                  {/* Dynamic technical indices labels */}
                  <div className="space-y-2.5 border-t border-b border-neutral-100 py-4 text-xs font-sans">
                    <div className="flex justify-between gap-4">
                      <span className="text-neutral-400 font-mono text-[10px] uppercase">Date index</span>
                      <span className="text-neutral-800 text-right">{activePoster.date}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-neutral-400 font-mono text-[10px] uppercase">Venue location</span>
                      <span className="text-neutral-800 text-right">{activePoster.location}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-neutral-400 font-mono text-[10px] uppercase">Subtitle tag</span>
                      <span className="text-neutral-800 text-right italic font-light">{activePoster.subtitle || 'none'}</span>
                    </div>
                  </div>

                  {/* Descriptive text */}
                  <div>
                    <h4 className="text-[9px] font-mono text-neutral-400 tracking-wide uppercase mb-1.5 font-semibold">
                      Comemmtary Transcription
                    </h4>
                    <p className="text-xs leading-relaxed text-neutral-600 font-sans font-light bg-neutral-50 p-4 border border-neutral-150">
                      {activePoster.description}
                    </p>
                  </div>

                  {/* Palette dots copy helpers */}
                  <div className="space-y-2">
                    <h4 className="text-[9px] font-mono text-neutral-400 tracking-wide uppercase font-semibold">
                      Aesthetic Swatches
                    </h4>
                    <div className="flex gap-2">
                      {activePoster.colors.map((color, idx) => (
                        <div key={idx} className="flex items-center gap-1 bg-neutral-50 p-1 border border-neutral-200">
                          <span className="h-3.5 w-3.5 inline-block" style={{ backgroundColor: color }} />
                          <span className="text-[9px] font-mono text-neutral-600 uppercase pr-1">{color}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Footer specs details link */}
                <div className="pt-6 border-t border-neutral-100 flex items-center justify-between text-[9px] font-mono text-neutral-400">
                  <span className="uppercase">Archive System negative 01</span>
                  <a
                    href={activePoster.image}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-black hover:underline uppercase flex items-center gap-1"
                  >
                    <Maximize2 size={10} /> Original File ↗
                  </a>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
