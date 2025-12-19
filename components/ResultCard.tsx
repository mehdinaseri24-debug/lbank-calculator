import React, { useState } from 'react';
import { CalculationResult, TradeType, TradeInputs } from '../types';
import { formatNumber } from '../utils/calculations';
import { AlertTriangle, TrendingUp, TrendingDown, XCircle, Sparkles, MoveRight, Copy, Check, ArrowUp, ArrowDown, Calculator, AlertCircle } from 'lucide-react';
import { RR_TOLERANCE } from '../constants';

interface ResultCardProps {
  result: CalculationResult;
  inputs: TradeInputs;
}

export const ResultCard: React.FC<ResultCardProps> = ({ result, inputs }) => {
  const [isCopied, setIsCopied] = useState(false);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  if (!result.isValid) {
    return (
      <div className="bg-lbank-card border border-dashed border-gray-700 rounded-xl p-8 text-center flex flex-col items-center justify-center h-full opacity-50">
        <Sparkles className="w-12 h-12 text-gray-500 mb-4" />
        <p className="text-gray-400">لطفا اعداد ورودی (قیمت‌ها) را وارد کنید تا محاسبه انجام شود.</p>
      </div>
    );
  }

  const safeLeverage = Math.floor(result.leverageForSl * 10) / 10; 
  const profitLeverage = Math.floor(result.leverageForTp * 10) / 10;

  // PnL Calculations with Suggested Leverage
  const walletVal = parseFloat(inputs.walletBalance.toString()) || 0;
  const hasWallet = walletVal > 0;
  const baseForCalc = hasWallet ? walletVal : 100;
  const positionVal = baseForCalc * safeLeverage;

  // Net Loss at SL (Position * (SL% + Fee))
  // Note: safeLeverage is designed to make this ~100% of base
  const lossAtSl = positionVal * (result.slPercent + result.feeDeduction);

  // Net Profit at TP (Position * (TP% - Fee))
  const profitAtTp = positionVal * (result.tpPercent - result.feeDeduction);

  const renderPnL = (val: number, isLoss: boolean) => {
    const num = formatNumber(val, hasWallet ? 1 : 0);
    const sign = isLoss ? '-' : '+';
    const unit = hasWallet ? '$' : '%';
    return `${sign}${num}${unit}`;
  };

  return (
    <div className="flex flex-col gap-4 animate-fade-in">
      
      {/* Header: Position Type */}
      <div className={`rounded-lg p-4 flex items-center justify-between border ${
        result.tradeType === TradeType.LONG 
          ? 'bg-green-900/20 border-green-800 text-green-400' 
          : 'bg-red-900/20 border-red-800 text-red-400'
      }`}>
        <div className="flex items-center gap-3">
          {result.tradeType === TradeType.LONG ? <TrendingUp /> : <TrendingDown />}
          <span className="text-xl font-bold">
            پوزیشن {result.tradeType === TradeType.LONG ? 'LONG (خرید)' : 'SHORT (فروش)'}
          </span>
        </div>
        <div className="text-xs md:text-sm font-bold px-3 py-1 rounded-full border border-current opacity-90 backdrop-blur-sm whitespace-nowrap bg-black/10">
           ریسک 100%
        </div>
      </div>

      {/* Compact Stats Row 1: SL % | RR | TP % */}
      <div className="grid grid-cols-3 gap-3">
        {/* Stop Loss Distance */}
        <div className="bg-lbank-card border border-red-900/30 rounded-lg p-3 flex flex-col items-center justify-center text-center relative overflow-hidden">
           <div className="absolute inset-0 bg-red-900/5 z-0"></div>
           <span className="text-red-400/70 text-[10px] font-bold z-10 uppercase tracking-wider">فاصله ضرر (SL)</span>
           <div className="z-10 mt-1 flex flex-col items-center">
             <div className="text-red-400 text-lg font-bold font-mono leading-tight" dir="ltr">
                {renderPnL(lossAtSl, true)}
             </div>
             <div className="text-red-500/60 text-[10px] font-mono font-bold mt-0.5">
               {formatNumber(result.slPercent * 100, 2)}%
             </div>
           </div>
        </div>

        {/* Risk:Reward */}
        <div className={`rounded-lg p-3 border flex flex-col items-center justify-center text-center transition-colors relative ${
            result.isRRValid 
            ? 'bg-green-900/10 border-green-500/50' 
            : 'bg-red-900/10 border-red-600'
        }`}>
            <span className={`${result.isRRValid ? 'text-green-400/70' : 'text-red-400/70'} text-[10px] font-bold uppercase tracking-wider`}>ریسک به ریوارد</span>
            <div className={`text-2xl font-mono font-bold mt-1 ${result.isRRValid ? 'text-green-400' : 'text-red-500'}`}>
                {formatNumber(result.riskRewardRatio, 2)}
            </div>
            {!result.isRRValid && (
                <div className="absolute top-1 right-1 text-red-500">
                    <XCircle size={10} />
                </div>
            )}
            {result.isRRValid && (
                <div className="absolute top-1 right-1 text-green-500">
                    <Check size={10} />
                </div>
            )}
        </div>

        {/* Take Profit Distance */}
        <div className="bg-lbank-card border border-green-900/30 rounded-lg p-3 flex flex-col items-center justify-center text-center relative overflow-hidden">
           <div className="absolute inset-0 bg-green-900/5 z-0"></div>
           <span className="text-green-400/70 text-[10px] font-bold z-10 uppercase tracking-wider">فاصله سود (TP)</span>
           <div className="z-10 mt-1 flex flex-col items-center">
             <div className="text-green-400 text-lg font-bold font-mono leading-tight" dir="ltr">
                {renderPnL(profitAtTp, false)}
             </div>
             <div className="text-green-500/60 text-[10px] font-mono font-bold mt-0.5">
               {formatNumber(result.tpPercent * 100, 2)}%
             </div>
           </div>
        </div>
      </div>

      {/* Compact Stats Row 2: Lev SL | Lev TP | Fees */}
      {result.isRRValid ? (
        <div className="grid grid-cols-3 gap-3">
            {/* Card 1: Suggested Leverage (Blue Theme) */}
            <div className="bg-lbank-card border border-blue-900/30 rounded-lg p-2 flex flex-col items-center justify-center text-center relative overflow-hidden">
               <div className="absolute inset-0 bg-blue-900/5 z-0"></div>
               <span className="text-blue-400/70 text-[9px] font-bold z-10 uppercase tracking-wider whitespace-nowrap">لوریج پیشنهادی ریسک 100%</span>
               <div className="text-blue-400 text-xl md:text-2xl font-bold font-mono z-10 mt-1">
                 {formatNumber(safeLeverage, 1)}x
               </div>
            </div>

            {/* Card 2: Profit Leverage */}
            <div className="bg-lbank-card border border-lbank-gold/30 rounded-lg p-2 flex flex-col items-center justify-center text-center relative overflow-hidden">
               <div className="absolute inset-0 bg-lbank-gold/5 z-0"></div>
               <span className="text-lbank-gold/70 text-[9px] font-bold z-10 uppercase tracking-wider whitespace-nowrap">لوریج سود 100% (TP1)</span>
               <div className="text-lbank-gold text-xl md:text-2xl font-bold font-mono z-10 mt-1">
                 {formatNumber(profitLeverage, 1)}x
               </div>
            </div>

             {/* 3. Fees */}
            <div className="bg-lbank-card border border-gray-700 rounded-lg p-2 flex flex-col items-center justify-center text-center relative overflow-hidden">
                <span className="text-gray-500 text-[9px] font-bold z-10 uppercase tracking-wider whitespace-nowrap">کارمزد کل</span>
                <div className="text-gray-400 text-xl md:text-2xl font-bold font-mono z-10 mt-1">
                   {(inputs.walletBalance && parseFloat(inputs.walletBalance.toString()) > 0) ? (
                     <>
                      <span className="text-sm align-top opacity-50 mr-1">$</span>
                      {formatNumber(parseFloat(inputs.walletBalance.toString()) * safeLeverage * result.feeDeduction, 2)}
                     </>
                   ) : (
                     "---"
                   )}
                </div>
                 {(inputs.walletBalance && parseFloat(inputs.walletBalance.toString()) > 0) && (
                   <span className="text-[8px] text-gray-600 mt-0.5">با لوریج پیشنهادی</span>
                 )}
            </div>
        </div>
      ) : (
        <div className="bg-lbank-card border border-gray-800 rounded-xl p-6 flex flex-col items-center text-center space-y-4">
          <AlertTriangle size={48} className="text-yellow-500" />
          <h3 className="text-xl font-bold text-gray-200">عدم محاسبه لوریج</h3>
          <p className="text-gray-400 max-w-md leading-relaxed">
            نسبت ریسک به ریوارد این سیگنال <span className="text-white font-mono font-bold mx-1">{formatNumber(result.riskRewardRatio, 2)}</span> است.
            <br />
            طبق تنظیمات جدید، نسبت ریسک به ریوارد (R:R) باید حداقل <span className="text-lbank-gold font-bold">۰.۹۵</span> باشد.
          </p>
        </div>
      )}

      {/* Golden Entry Section (Redesigned - Extra Compact) */}
      {result.suggestedEntry > 0 && (
        <>
          {/* Separation Divider */}
          <div className="h-px w-full bg-gradient-to-r from-transparent via-gray-800 to-transparent my-2"></div>

          <div className="relative overflow-hidden rounded-lg border border-lbank-gold/40 bg-gradient-to-br from-lbank-gold/10 via-[#1a1500] to-black p-2 shadow-[0_0_10px_rgba(245,166,35,0.05)] animate-fade-in">
              {/* Decorative background elements - smaller/subtler */}
              <div className="absolute -right-6 -top-6 h-16 w-16 rounded-full bg-lbank-gold/5 blur-2xl"></div>
              <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-lbank-gold/30 to-transparent"></div>

              <div className="relative z-10">
                  {/* Title */}
                  <div className="mb-1 flex items-center gap-1.5 text-lbank-gold">
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-lbank-gold/10 shadow-[0_0_6px_rgba(245,166,35,0.15)]">
                          <Sparkles className="h-2.5 w-2.5 fill-lbank-gold" />
                      </div>
                      <h3 className="text-[10px] font-bold uppercase tracking-wider text-lbank-gold drop-shadow-sm">نقطه ورود طلایی</h3>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                      {/* Entry Price Section */}
                      <div className="flex-1">
                          <span className="mb-0.5 block text-[9px] font-medium text-gray-400">قیمت ورود اصلاح شده</span>
                          <div className="flex items-center gap-2">
                              <div className="font-mono text-xl font-bold text-white tracking-tight drop-shadow-md">
                                  {formatNumber(result.suggestedEntry, result.precision)}
                              </div>
                              <button
                                  onClick={() => copyToClipboard(result.suggestedEntry.toFixed(result.precision))}
                                  className={`group flex h-6 w-6 items-center justify-center rounded-md border transition-all duration-200 ${
                                      isCopied 
                                      ? 'bg-green-500/20 border-green-500/50 text-green-400' 
                                      : 'bg-lbank-gold/10 border-lbank-gold/30 text-lbank-gold hover:bg-lbank-gold hover:text-black'
                                  }`}
                                  title="کپی قیمت"
                              >
                                  {isCopied ? <Check size={12} strokeWidth={2} /> : <Copy size={12} />}
                              </button>
                          </div>
                          
                          {/* Context Badge */}
                          <div className="mt-1 inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-1.5 py-0 text-[8px] text-gray-400 backdrop-blur-sm h-5">
                              {result.suggestedEntry > result.entryPrice ? (
                                  <>
                                      <ArrowUp size={10} className="text-green-400" />
                                      <span>کمی بالاتر</span>
                                  </>
                              ) : result.suggestedEntry < result.entryPrice ? (
                                  <>
                                      <ArrowDown size={10} className="text-red-400" />
                                      <span>کمی پایین‌تر</span>
                                  </>
                              ) : (
                                  <span className="text-gray-500">بدون تغییر</span>
                              )}
                          </div>
                      </div>

                      {/* Leverage Section */}
                      <div className="min-w-[70px] rounded border border-lbank-gold/30 bg-gradient-to-b from-lbank-gold/10 to-transparent p-1 text-center backdrop-blur-sm">
                          <span className="mb-0 block text-[7px] font-bold uppercase tracking-widest text-lbank-gold/80">لوریج رند</span>
                          <div className="font-mono text-xl font-extrabold text-lbank-gold drop-shadow-[0_2px_5px_rgba(245,166,35,0.3)]">
                              {result.suggestedLeverage}x
                          </div>
                      </div>
                  </div>

                  {/* Footer Description */}
                  <div className="mt-1.5 border-t border-white/10 pt-1">
                      <p className="text-[9px] leading-3 text-gray-500">
                         با ورود در این قیمت، ریسک دقیقا ۱۰۰٪ می‌شود.
                      </p>
                  </div>
              </div>
          </div>
        </>
      )}

    </div>
  );
};