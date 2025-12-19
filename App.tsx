import React, { useState, useEffect, useRef } from 'react';
import { Calculator, DollarSign, Wallet } from 'lucide-react';
import { calculateLeverage } from './utils/calculations';
import { parseSignalText } from './utils/parser';
import { parseSignalWithAi } from './utils/aiParser';
import { TradeInputs, CalculationResult } from './types';
import { DEFAULT_FEE_RATE } from './constants';
import { LeveragePage } from './components/LeveragePage';
import { MoneyPage } from './components/MoneyPage';

const App: React.FC = () => {
  // Shared State
  const [inputs, setInputs] = useState<TradeInputs>(() => {
    // Load saved wallet balance from localStorage on initialization
    const savedBalance = localStorage.getItem('LBANK_WALLET_BALANCE');
    return {
      symbol: '',
      entryPrice: '',
      stopLoss: '',
      takeProfit: '',
      takeProfit2: '',
      feeRate: DEFAULT_FEE_RATE,
      walletBalance: savedBalance || '', 
      calculationMode: 'RISK', // Default mode
      riskPercentage: '5',
      manualLeverage: ''
    };
  });

  const [signalText, setSignalText] = useState('');
  const [signalImage, setSignalImage] = useState<string | null>(null); // Base64 image
  const [result, setResult] = useState<CalculationResult | null>(null);
  const [parseStatus, setParseStatus] = useState<{ msg: string; type: 'success' | 'error' | 'neutral' | 'loading' } | null>(null);
  const [aiSources, setAiSources] = useState<{ title: string; uri: string }[]>([]);
  
  // Navigation State
  const [activeTab, setActiveTab] = useState<'leverage' | 'money'>('leverage');
  
  // Ref for debouncing AI calls
  const aiTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
    };
  }, []);

  const handleInputChange = (field: keyof TradeInputs, value: string) => {
    // Save wallet balance to localStorage whenever it changes
    if (field === 'walletBalance') {
      localStorage.setItem('LBANK_WALLET_BALANCE', value);
    }
    setInputs(prev => ({ ...prev, [field]: value }));
  };

  // Handle Image Upload/Paste
  const handleImageSelect = (file: File) => {
    // Clear any pending text analysis to avoid race conditions
    if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      setSignalImage(base64);
      // Automatically trigger AI immediately for images (user action is deliberate)
      triggerAiAnalysis(signalText, base64);
    };
    reader.readAsDataURL(file);
  };

  const handleImageRemove = () => {
    setSignalImage(null);
    setParseStatus(null);
  };

  const handleClearSignalInput = () => {
    if (aiTimeoutRef.current) clearTimeout(aiTimeoutRef.current);
    setSignalText('');
    setSignalImage(null);
    setParseStatus(null);
    setAiSources([]);
  };

  const triggerAiAnalysis = async (text: string, image: string | null) => {
    setParseStatus({ msg: 'هوش مصنوعی در حال تحلیل (متن + تصویر)...', type: 'loading' });
    setAiSources([]);
    
    try {
      const aiParsed = await parseSignalWithAi(text, image || undefined);
      
      if (aiParsed) {
        // Check for gracefully handled Quota Error
        if (aiParsed.error === 'QUOTA_EXCEEDED') {
          console.warn("AI Quota Exceeded - using fallback parsing.");
          setParseStatus({ 
            msg: 'سهمیه هوش مصنوعی موقتاً پر شد. نمایش نتایج پایه (Regex).', 
            type: 'neutral' 
          });
          return;
        }

        setInputs(prev => ({
          ...prev,
          symbol: aiParsed.symbol || prev.symbol,
          entryPrice: aiParsed.entry || prev.entryPrice,
          stopLoss: aiParsed.sl || prev.stopLoss,
          takeProfit: aiParsed.tp || prev.takeProfit,
          takeProfit2: aiParsed.tp2 || prev.takeProfit2 || '',
          manualLeverage: aiParsed.leverage || prev.manualLeverage
        }));

        if (aiParsed.sources) {
          setAiSources(aiParsed.sources);
        }

        const found = [];
        if (aiParsed.symbol) found.push(aiParsed.symbol);
        if (aiParsed.entry) found.push('Entry');
        if (aiParsed.sl) found.push('Stop');
        if (aiParsed.tp) found.push('TP1');
        if (aiParsed.tp2) found.push('TP2');
        if (aiParsed.leverage) found.push(`Lev (${aiParsed.leverage}x)`);
        if (aiParsed.sources && aiParsed.sources.length > 0) found.push('Web Search');
        
        setParseStatus({
          msg: `تحلیل هوشمند تکمیل شد: ${found.join(', ')}`,
          type: 'success'
        });
      } else {
        setParseStatus({
          msg: 'تحلیل هوشمند ناموفق بود.',
          type: 'neutral'
        });
      }
    } catch (err: any) {
      // Catch unforeseen errors (Network down, etc)
      // Note: Quota errors are now handled in the success block above to avoid global error overlays
      console.error("AI Analysis Critical Error:", err);
      setParseStatus({ msg: 'خطا در ارتباط با هوش مصنوعی', type: 'error' });
    }
  };

  const handleRetryAnalysis = () => {
    triggerAiAnalysis(signalText, signalImage);
  };

  const handleSignalChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setSignalText(text);
    
    // 1. FAST PASS: Regex (Always run immediately for instant feedback)
    if (text.length > 0) {
      const regexParsed = parseSignalText(text);
      setInputs(prev => ({
        ...prev,
        symbol: regexParsed.symbol || prev.symbol,
        entryPrice: regexParsed.entry || prev.entryPrice,
        stopLoss: regexParsed.sl || prev.stopLoss,
        takeProfit: regexParsed.tp || prev.takeProfit,
        takeProfit2: regexParsed.tp2 || prev.takeProfit2 || '',
        manualLeverage: regexParsed.leverage || prev.manualLeverage
      }));
    } else {
      // If text cleared and no image, clear status
      if (!signalImage) {
         setParseStatus(null);
         setAiSources([]);
      }
    }

    // 2. SLOW PASS: AI (Debounced)
    // Optimization: If we already hit the quota (neutral), do not auto-trigger on every keystroke to avoid spamming errors.
    // The user must explicitly click "Retry" to force a check.
    if (parseStatus?.type === 'neutral') return;

    if (aiTimeoutRef.current) {
      clearTimeout(aiTimeoutRef.current);
    }

    // Only trigger if text is sufficient length OR image exists
    if (text.length > 2 || signalImage) {
      aiTimeoutRef.current = setTimeout(() => {
         triggerAiAnalysis(text, signalImage);
      }, 2000); // 2000ms debounce delay to save API quota
    }
  };

  useEffect(() => {
    const res = calculateLeverage(inputs);
    setResult(res);
  }, [inputs]);

  return (
    <div className="min-h-screen bg-black text-white font-sans selection:bg-lbank-gold selection:text-black flex flex-col">
      {/* Header */}
      <header className="border-b border-lbank-border bg-lbank-card/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4">
          <div className="py-4 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <div className="bg-lbank-gold p-1.5 rounded text-black">
                <Calculator size={24} strokeWidth={2.5} />
              </div>
              <h1 className="text-xl font-bold tracking-tight text-white">
                LBank <span className="text-lbank-gold">Futures Calc</span>
              </h1>
            </div>
            <a 
              href="https://www.lbank.com/futures" 
              target="_blank" 
              rel="noreferrer"
              className="text-xs text-gray-400 hover:text-lbank-gold transition-colors flex items-center gap-1"
            >
              فیوچرز LBank <DollarSign size={12} />
            </a>
          </div>

          {/* Navigation Tabs */}
          <div className="flex gap-6 text-sm font-medium mt-2">
            <button
              onClick={() => setActiveTab('leverage')}
              className={`pb-3 px-1 border-b-2 transition-all flex items-center gap-2 ${
                activeTab === 'leverage' 
                  ? 'border-lbank-gold text-white' 
                  : 'border-transparent text-gray-500 hover:text-gray-300'
              }`}
            >
              <Calculator size={16} />
              محاسبه لوریج
            </button>
            <button
              onClick={() => setActiveTab('money')}
              className={`pb-3 px-1 border-b-2 transition-all flex items-center gap-2 ${
                activeTab === 'money' 
                  ? 'border-blue-500 text-blue-100' 
                  : 'border-transparent text-gray-500 hover:text-gray-300'
              }`}
            >
              <Wallet size={16} />
              مدیریت سرمایه
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 py-8 w-full flex-grow">
        {activeTab === 'leverage' ? (
          <LeveragePage 
            inputs={inputs} 
            handleInputChange={handleInputChange}
            signalText={signalText}
            onSignalChange={handleSignalChange}
            parseStatus={parseStatus}
            result={result}
            aiSources={aiSources}
            signalImage={signalImage}
            handleImageSelect={handleImageSelect}
            handleImageRemove={handleImageRemove}
            handleClearSignalInput={handleClearSignalInput}
            onRetry={handleRetryAnalysis}
          />
        ) : (
          <MoneyPage 
            inputs={inputs}
            handleInputChange={handleInputChange}
            result={result}
          />
        )}
      </main>
      
      <footer className="border-t border-lbank-border mt-auto py-6 text-center text-gray-600 text-sm">
        <p>© {new Date().getFullYear()} LBank Signal Calculator. Powered by Gemini AI.</p>
      </footer>
    </div>
  );
};

export default App;