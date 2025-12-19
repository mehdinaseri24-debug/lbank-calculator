import React, { useRef, useState } from 'react';
import { ClipboardPaste, Settings, Info, ArrowDown, CheckCircle2, XCircle, AlertCircle, Sparkles, Loader2, Search, Image as ImageIcon, Upload, X, Trash2, DollarSign, Calculator, Wallet, Lock, RefreshCw } from 'lucide-react';
import { InputField } from './InputField';
import { ResultCard } from './ResultCard';
import { TradeInputs, CalculationResult } from '../types';
import { DEFAULT_FEE_RATE, RR_TOLERANCE } from '../constants';
import { formatNumber } from '../utils/calculations';

interface LeveragePageProps {
  inputs: TradeInputs;
  handleInputChange: (field: keyof TradeInputs, value: string) => void;
  signalText: string;
  onSignalChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  parseStatus: { msg: string; type: 'success' | 'error' | 'neutral' | 'loading' } | null;
  result: CalculationResult | null;
  aiSources?: { title: string; uri: string }[];
  signalImage: string | null;
  handleImageSelect: (file: File) => void;
  handleImageRemove: () => void;
  handleClearSignalInput: () => void;
  onRetry: () => void;
}

export const LeveragePage: React.FC<LeveragePageProps> = ({
  inputs,
  handleInputChange,
  signalText,
  onSignalChange,
  parseStatus,
  result,
  aiSources,
  signalImage,
  handleImageSelect,
  handleImageRemove,
  handleClearSignalInput,
  onRetry
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [pasteMessage, setPasteMessage] = useState<string | null>(null);

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          handleImageSelect(file);
          e.preventDefault(); // Prevent pasting image filename into textarea
        }
      }
    }
  };

  const handlePasteClick = async () => {
    setPasteMessage(null);
    
    if (!navigator.clipboard) {
        if (textareaRef.current) textareaRef.current.focus();
        setPasteMessage('عدم پشتیبانی مرورگر. دستی Paste کنید.');
        setTimeout(() => setPasteMessage(null), 4000);
        return;
    }

    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        onSignalChange({
          target: { value: text }
        } as React.ChangeEvent<HTMLTextAreaElement>);
      }
    } catch (err) {
      console.warn('Failed to read clipboard (likely permission blocked):', err);
      // Fallback: Focus textarea so user can paste manually
      if (textareaRef.current) {
        textareaRef.current.focus();
      }
      setPasteMessage('اجازه دسترسی داده نشد. لطفا دستی (Ctrl+V) Paste کنید.');
      setTimeout(() => setPasteMessage(null), 4000);
    }
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleImageSelect(e.target.files[0]);
    }
  };

  const onClear = () => {
    handleClearSignalInput();
    // Reset the file input value so the same file can be selected again if needed
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Logic for Signal Leverage Analysis
  const manualLev = parseFloat(inputs.manualLeverage?.toString() || '0');
  const wallet = parseFloat(inputs.walletBalance.toString() || '0');
  const isWalletValid = wallet > 0;
  const showSignalCalc = result && result.isValid && manualLev > 0 && wallet > 0;

  let signalProfit = 0;
  let signalLoss = 0;
  let isRekt = false;

  if (showSignalCalc && result) {
    const positionSize = wallet * manualLev;
    const fees = positionSize * result.feeDeduction;
    
    signalProfit = (positionSize * result.tpPercent) - fees;
    signalLoss = (positionSize * result.slPercent) + fees;
    
    if (signalLoss >= wallet) {
        isRekt = true;
    }
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      {/* 1. Wallet Balance Input (Top - Compact) */}
       <div className="w-full max-w-[260px] mx-auto lg:mx-0">
          <div className={`bg-lbank-card border ${isWalletValid ? 'border-lbank-border' : 'border-lbank-gold/50 shadow-[0_0_15px_rgba(245,166,35,0.1)]'} rounded-xl p-3 relative transition-all`}>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5 text-gray-200">
                  <Wallet size={16} className={isWalletValid ? "text-lbank-gold" : "text-lbank-gold animate-pulse"} />
                  <h2 className="text-xs font-semibold">سرمایه (USDT)</h2>
                </div>
                {!isWalletValid && (
                  <div className="px-1.5 py-0.5 bg-lbank-gold/10 border border-lbank-gold/30 rounded text-[8px] text-lbank-gold animate-pulse">
                     الزامی
                  </div>
                )}
              </div>
              
              <InputField 
                label="" 
                value={inputs.walletBalance} 
                onChange={(v) => handleInputChange('walletBalance', v)}
                placeholder="1000"
                icon={<DollarSign size={12} className="text-lbank-gold" />}
                type="number"
                className="w-full"
              />
          </div>
       </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Inputs */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Signal Paste Area */}
          <div 
            className={`bg-lbank-card border rounded-xl p-1 shadow-lg overflow-hidden flex flex-col transition-all duration-300 relative ${parseStatus?.type === 'loading' ? 'border-lbank-gold shadow-lbank-gold/20' : 'border-lbank-border'}`}
          >
            {/* Lock Overlay if Wallet is Empty */}
            {!isWalletValid && (
              <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-[2px] flex flex-col items-center justify-center text-center p-6 animate-fade-in select-none">
                 <div className="bg-lbank-card border border-gray-700 p-3 rounded-full mb-3 shadow-lg">
                   <Lock size={24} className="text-gray-500" />
                 </div>
                 <p className="text-gray-200 font-bold text-sm mb-1">تحلیل‌گر هوشمند قفل است</p>
                 <p className="text-gray-500 text-[11px] max-w-[200px] leading-relaxed">
                   لطفا ابتدا میزان سرمایه خود را در کادر بالا وارد کنید.
                 </p>
                 <ArrowDown size={16} className="text-lbank-gold mt-4 animate-bounce opacity-50" />
              </div>
            )}

            <div className="bg-gray-900/50 px-4 py-3 border-b border-gray-800 flex items-center justify-between">
              <div className="flex items-center gap-2 text-lbank-gold">
                {parseStatus?.type === 'loading' ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                <span className="font-semibold text-sm">تحلیل‌گر هوشمند سیگنال</span>
              </div>
              <div className="flex items-center gap-2">
                 {/* Paste Button */}
                 <div className="relative">
                     <button
                       disabled={!isWalletValid}
                       onClick={handlePasteClick}
                       className="bg-gray-800 hover:bg-lbank-gold/20 text-gray-400 hover:text-lbank-gold p-1.5 rounded transition-all flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                       title="جایگذاری (Paste)"
                     >
                       <ClipboardPaste size={14} />
                     </button>
                     {pasteMessage && (
                         <div className="absolute top-full right-0 mt-2 w-48 bg-red-900/90 border border-red-500 text-white text-[10px] p-2 rounded shadow-xl z-50 backdrop-blur-sm text-center">
                            {pasteMessage}
                            <div className="absolute bottom-full right-2 border-4 border-transparent border-b-red-500"></div>
                         </div>
                     )}
                 </div>

                 <button
                   disabled={!isWalletValid}
                   onClick={onClear}
                   className="bg-gray-800 hover:bg-red-900/30 text-gray-400 hover:text-red-400 p-1.5 rounded transition-all flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                   title="پاک کردن همه (متن و عکس)"
                 >
                   <Trash2 size={14} />
                 </button>
                 
                 <div className="w-px h-4 bg-gray-700 mx-1"></div>

                 <button 
                   disabled={!isWalletValid}
                   onClick={() => fileInputRef.current?.click()}
                   className="text-[10px] bg-gray-800 hover:bg-gray-700 text-gray-300 px-2 py-1 rounded flex items-center gap-1 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                   title="آپلود عکس سیگنال"
                 >
                   <ImageIcon size={12} />
                   آپلود عکس
                 </button>
                 <input 
                   type="file" 
                   ref={fileInputRef} 
                   onChange={onFileChange} 
                   accept="image/*" 
                   className="hidden" 
                   disabled={!isWalletValid}
                 />
              </div>
            </div>
            
            <div className="relative">
              <textarea
                ref={textareaRef}
                value={signalText}
                onChange={onSignalChange}
                onPaste={handlePaste}
                placeholder={`متن یا عکس سیگنال را اینجا Paste کنید...\nهوش مصنوعی عکس و متن را همزمان تحلیل می‌کند.\n\nمثال:\nBuy limit BTC\nEntry 1) 65000\nTp 1) 66000`}
                className={`w-full ${signalImage ? 'h-24' : 'h-32'} bg-black/40 text-gray-300 p-4 text-sm font-mono resize-none focus:outline-none focus:bg-black/60 transition-colors placeholder:text-gray-700`}
                dir="ltr"
                disabled={!isWalletValid || parseStatus?.type === 'loading'}
              />
              
              {/* Image Preview Overlay */}
              {signalImage && (
                <div className="absolute bottom-2 right-2 z-10 animate-fade-in">
                  <div className="relative group">
                     <img 
                       src={signalImage} 
                       alt="Signal Preview" 
                       className="h-16 w-auto rounded border border-gray-600 shadow-lg object-cover" 
                     />
                     <button 
                       onClick={handleImageRemove}
                       className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-0.5 shadow-md hover:bg-red-600 transition-colors"
                     >
                       <X size={12} />
                     </button>
                  </div>
                </div>
              )}
            </div>
            
            {/* Status Bar */}
            {parseStatus && (
              <div className={`relative py-2 px-3 text-center border-t text-xs flex items-center justify-center gap-2 transition-colors duration-300 ${
                parseStatus.type === 'success' ? 'bg-green-900/20 border-green-900/30 text-green-400' :
                parseStatus.type === 'error' ? 'bg-red-900/20 border-red-900/30 text-red-400' :
                parseStatus.type === 'loading' ? 'bg-lbank-gold/10 border-lbank-gold/20 text-lbank-gold' :
                'bg-gray-800 text-gray-400'
              }`}>
                <div className="flex items-center justify-center gap-2">
                    {parseStatus.type === 'success' && <CheckCircle2 size={14} />}
                    {parseStatus.type === 'error' && <XCircle size={14} />}
                    {parseStatus.type === 'loading' && <Loader2 size={14} className="animate-spin" />}
                    {parseStatus.type === 'neutral' && <AlertCircle size={14} />}
                    <span>{parseStatus.msg}</span>
                </div>

                {/* Retry Button for Error or Neutral (Quota) states */}
                {(parseStatus.type === 'neutral' || parseStatus.type === 'error') && (
                    <button 
                        onClick={onRetry}
                        className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 text-current px-2 py-0.5 rounded text-[10px] transition-colors flex items-center gap-1"
                        title="تلاش مجدد برای تحلیل هوشمند"
                    >
                        <RefreshCw size={10} />
                        تلاش مجدد
                    </button>
                )}
              </div>
            )}
            
            {/* Search Sources List */}
            {aiSources && aiSources.length > 0 && (
              <div className="bg-gray-900/80 border-t border-gray-800 p-3">
                 <div className="flex items-center gap-1.5 mb-2 text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                   <Search size={10} />
                   منابع یافت شده (Google Search)
                 </div>
                 <ul className="space-y-1">
                   {aiSources.map((source, idx) => (
                     <li key={idx} className="bg-black/30 rounded px-2 py-1 border border-gray-800 flex items-center gap-2">
                       <div className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0"></div>
                       <a 
                         href={source.uri} 
                         target="_blank" 
                         rel="noreferrer" 
                         className="text-[10px] text-blue-300 hover:text-blue-200 hover:underline truncate block max-w-[250px]"
                         title={source.title}
                       >
                         {source.title}
                       </a>
                     </li>
                   ))}
                 </ul>
              </div>
            )}
          </div>

          {/* Manual Inputs Form */}
          <div className="bg-lbank-card border border-lbank-border rounded-xl p-6 shadow-lg relative">
             <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-lbank-dark border border-lbank-border rounded-full p-1 z-10">
               <ArrowDown size={14} className="text-gray-500" />
             </div>

            <div className="flex items-center gap-2 mb-6 text-gray-200">
              <Settings size={20} className="text-lbank-gold" />
              <h2 className="text-lg font-semibold">بررسی مقادیر</h2>
            </div>
            
            <div className="space-y-5">
              
              <InputField 
                label="جفت ارز (Symbol)" 
                value={inputs.symbol} 
                onChange={(v) => handleInputChange('symbol', v)}
                placeholder="مثلا: BTC/USDT"
                type="text"
              />

              {/* Entry and SL in same row */}
              <div className="grid grid-cols-2 gap-4">
                <InputField 
                  label="قیمت ورود (Entry)" 
                  value={inputs.entryPrice} 
                  onChange={(v) => handleInputChange('entryPrice', v)}
                  placeholder="مثلا: 65000"
                  step="any"
                />
                
                <InputField 
                  label="حد ضرر (Stop Loss)" 
                  value={inputs.stopLoss} 
                  onChange={(v) => handleInputChange('stopLoss', v)}
                  placeholder="مثلا: 64000"
                  step="any"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <InputField 
                  label="تارگت ۱ (TP 1)" 
                  value={inputs.takeProfit} 
                  onChange={(v) => handleInputChange('takeProfit', v)}
                  placeholder="مثلا: 66000"
                  step="any"
                />
                <InputField 
                  label="تارگت ۲ (TP 2)" 
                  value={inputs.takeProfit2 || ''} 
                  onChange={(v) => handleInputChange('takeProfit2', v)}
                  placeholder="اختیاری"
                  step="any"
                />
              </div>

              {/* Footer Inputs: Fee and Leverage */}
              <div className="pt-4 border-t border-dashed border-gray-700 grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                 <div>
                   <InputField 
                      label="فی صرافی (%)" 
                      value={inputs.feeRate} 
                      onChange={(v) => handleInputChange('feeRate', v)}
                      placeholder="0.12"
                      step="0.01"
                      className="opacity-90"
                    />
                    <div className="text-[10px] text-gray-500 mt-1 px-1">
                      پیش‌فرض: 0.12% (Taker ورود و خروج)
                    </div>
                 </div>
                 
                 <div>
                   <InputField 
                      label="لوریج سیگنال" 
                      value={inputs.manualLeverage || ''} 
                      onChange={(v) => handleInputChange('manualLeverage', v)}
                      placeholder="-"
                      type="number"
                      icon={<span className="text-xs font-bold text-lbank-gold">x</span>}
                    />
                    <div className="text-[10px] text-gray-500 mt-1 px-1">
                      پیشنهاد شده در متن سیگنال
                    </div>
                 </div>
              </div>

              {/* Signal Leverage Analysis Section (Moved from ResultCard) */}
               {showSignalCalc && (
                  <div className="mt-4 bg-gray-900/50 border border-gray-800 rounded-xl p-4 animate-fade-in relative overflow-hidden">
                      {/* Background accent */}
                      <div className="absolute top-0 left-0 w-1 h-full bg-lbank-gold/50"></div>
                      
                      <div className="flex items-center justify-between mb-3 pl-2">
                          <div className="flex items-center gap-2">
                              <div className="bg-lbank-gold/20 p-1.5 rounded-lg">
                                  <Calculator size={16} className="text-lbank-gold" />
                              </div>
                              <div>
                                  <h3 className="text-xs font-bold text-gray-200">تحلیل لوریج سیگنال ({manualLev}x)</h3>
                                  <div className="text-[9px] text-gray-500 mt-0.5">سود و زیان احتمالی با سرمایه فعلی</div>
                              </div>
                          </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 pl-2">
                          {/* Profit */}
                          <div className="bg-green-950/10 border border-green-500/20 rounded-lg p-2.5 flex flex-col items-center justify-center text-center relative overflow-hidden group">
                              <div className="absolute inset-0 bg-green-500/5 group-hover:bg-green-500/10 transition-colors"></div>
                              <span className="text-[10px] text-green-400/80 mb-1 relative z-10">سود خالص (TP1)</span>
                              <div className="text-lg font-mono font-bold text-green-400 dir-ltr relative z-10">
                                  +{formatNumber(signalProfit, 2)}$
                              </div>
                          </div>

                          {/* Loss */}
                          <div className={`bg-red-950/10 border rounded-lg p-2.5 flex flex-col items-center justify-center text-center relative overflow-hidden group ${isRekt ? 'border-red-500 animate-pulse' : 'border-red-500/20'}`}>
                               <div className="absolute inset-0 bg-red-500/5 group-hover:bg-red-500/10 transition-colors"></div>
                               <span className="text-[10px] text-red-400/80 mb-1 relative z-10">ضرر کل (SL)</span>
                               <div className="text-lg font-mono font-bold text-red-400 dir-ltr relative z-10">
                                   {isRekt ? 'LIQUIDATION' : `-${formatNumber(signalLoss, 2)}$`}
                               </div>
                          </div>
                      </div>
                       {isRekt && (
                            <div className="mt-3 flex items-center justify-center gap-2 text-[10px] text-red-300 bg-red-950/40 p-2 rounded-lg border border-red-900/50 mx-2">
                               <AlertCircle size={14} className="text-red-500" />
                               <span>هشدار: با لوریج {manualLev}x قبل از SL لیکوئید می‌شوید!</span>
                            </div>
                       )}
                  </div>
                )}

            </div>
          </div>

          {/* Quick Tips */}
          <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-5 text-sm text-gray-400">
            <h3 className="text-gray-200 font-semibold mb-2 flex items-center gap-2">
              <AlertCircle size={16} className="text-lbank-gold" />
              عملکرد سیستم
            </h3>
            <p className="leading-relaxed">
              سیستم فقط زمانی لوریج را محاسبه می‌کند که <strong>ریسک به ریوارد (R:R) تارگت ۱ نزدیک به ۱</strong> باشد 
              (بین {1 - RR_TOLERANCE} تا {1 + RR_TOLERANCE}).
            </p>
          </div>
        </div>

        {/* Right Column: Results */}
        <div className="lg:col-span-7">
           {result && <ResultCard result={result} inputs={inputs} />}
        </div>
      </div>
    </div>
  );
};