
import React, { useState } from 'react';
import { Wallet, PieChart, TrendingUp, AlertTriangle, DollarSign, Calculator, Activity, Scale, Receipt, AlertOctagon, Gauge, Target, ArrowDown, ArrowUp, Clipboard, Copy, Check, Sparkles, Gem } from 'lucide-react';
import { InputField } from './InputField';
import { TradeInputs, CalculationResult, MoneyManagementResult } from '../types';
import { calculateMoneyManagement, formatCurrency, formatNumber } from '../utils/calculations';

interface MoneyPageProps {
  inputs: TradeInputs;
  handleInputChange: (field: keyof TradeInputs, value: string) => void;
  result: CalculationResult | null;
}

export const MoneyPage: React.FC<MoneyPageProps> = ({ inputs, handleInputChange, result }) => {
  
  const [moneyStats, setMoneyStats] = useState<MoneyManagementResult | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCalculate = () => {
    if (result) {
      const stats = calculateMoneyManagement(inputs, result);
      setMoneyStats(stats);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const OrderValueRow = ({ label, value, id, colorClass = "text-white", suffix = "" }: { label: string, value: string | number, id: string, colorClass?: string, suffix?: string }) => (
    <div 
       onClick={() => copyToClipboard(String(value), id)}
       className={`flex justify-between items-center p-2.5 rounded border transition-all cursor-pointer group select-none ${
         colorClass.includes('red') ? 'bg-red-950/10 border-red-900/20 hover:border-red-900/40' :
         colorClass.includes('green') ? 'bg-green-950/10 border-green-900/20 hover:border-green-900/40' :
         colorClass.includes('blue') ? 'bg-blue-950/10 border-blue-900/20 hover:border-blue-900/40' :
         'bg-black/20 border-gray-800 hover:border-gray-600'
       }`}
    >
       <span className={colorClass.includes('red') ? "text-red-400/70" : colorClass.includes('green') ? "text-green-400/70" : colorClass.includes('blue') ? "text-blue-400/70" : "text-gray-500"}>
         {label}
       </span>
       <div className="flex items-center gap-3">
         <span className={`font-mono font-bold ${colorClass}`}>{value}{suffix}</span>
         <div className="p-1 rounded bg-gray-800/50 text-gray-500 group-hover:text-white group-hover:bg-gray-700 transition-all">
            {copiedId === id ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
         </div>
       </div>
    </div>
  );

  // Enable calculation if the signal is valid (has prices)
  const isSignalReady = result?.isValid;

  // Check if user has entered values but result is still invalid
  const hasValues = inputs.entryPrice && inputs.stopLoss && inputs.takeProfit;

  // Check if manual leverage is too high (Liquidation before SL) - Only relevant in Leverage Mode or if leverage is derived
  const isHighRisk = moneyStats && result && moneyStats.leverage > result.leverageForSl + 0.1; // +0.1 buffer

  const isRiskMode = inputs.calculationMode === 'RISK';

  // Derived values for display
  const feeAmount = moneyStats?.estimatedTotalFees || 0;
  const grossProfit = moneyStats ? moneyStats.potentialProfit + feeAmount : 0;
  const grossLoss = moneyStats ? moneyStats.potentialLoss - feeAmount : 0;
  const grossProfit2 = moneyStats ? moneyStats.potentialProfit2 + feeAmount : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-in">
      {/* Left Column: Wallet & Risk Inputs */}
      <div className="lg:col-span-5 space-y-6">
        
        <div className="bg-lbank-card border border-lbank-border rounded-xl p-5 shadow-lg">
          <div className="flex items-center gap-2 mb-5 text-gray-200">
            <Wallet size={20} className="text-blue-400" />
            <h2 className="text-lg font-semibold">تنظیمات سرمایه</h2>
          </div>
          
          <div className="space-y-5">
            <InputField 
              label="موجودی کیف پول (USDT)" 
              value={inputs.walletBalance} 
              onChange={(v) => handleInputChange('walletBalance', v)}
              placeholder="مثلا: 1000"
              icon={<DollarSign size={14} />}
            />

            {/* Calculation Mode Toggle */}
            <div className="bg-lbank-dark p-1 rounded-lg flex gap-1 border border-lbank-border">
               <button 
                  onClick={() => {
                    handleInputChange('calculationMode', 'RISK');
                    setMoneyStats(null);
                  }}
                  className={`flex-1 py-2 text-sm font-medium rounded transition-all flex items-center justify-center gap-2 ${
                    isRiskMode 
                      ? 'bg-red-600 text-white shadow hover:bg-red-500' 
                      : 'text-gray-500 hover:text-gray-300'
                  }`}
               >
                 <Target size={14} />
                 بر اساس ریسک %
               </button>
               <button 
                  onClick={() => {
                    handleInputChange('calculationMode', 'LEVERAGE');
                    setMoneyStats(null);
                  }}
                  className={`flex-1 py-2 text-sm font-medium rounded transition-all flex items-center justify-center gap-2 ${
                    !isRiskMode 
                      ? 'bg-lbank-gold text-black shadow' 
                      : 'text-gray-500 hover:text-gray-300'
                  }`}
               >
                 <Gauge size={14} />
                 بر اساس لوریج
               </button>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
                {/* Risk Input */}
                <div className={`space-y-2 transition-opacity ${!isRiskMode ? 'opacity-50 grayscale cursor-not-allowed' : ''}`}>
                  <InputField 
                    label="ریسک معامله (%)" 
                    value={inputs.riskPercentage} 
                    onChange={(v) => isRiskMode && handleInputChange('riskPercentage', v)}
                    placeholder="5%"
                    step="1"
                    className="text-sm"
                    type="number"
                  />
                  <div className="flex gap-1 mt-1">
                    {[5, 10, 20, 100].map(pct => (
                      <button
                        key={pct}
                        disabled={!isRiskMode}
                        onClick={() => handleInputChange('riskPercentage', pct.toString())}
                        className={`flex-1 px-1 py-1 text-[10px] rounded border transition-colors text-center ${
                          isRiskMode && parseFloat(inputs.riskPercentage.toString()) === pct 
                            ? 'bg-red-500/20 border-red-500 text-red-400' 
                            : 'bg-gray-800 border-gray-700 text-gray-500 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>

                {/* Leverage Input */}
                <div className={`space-y-2 transition-opacity ${isRiskMode ? 'opacity-50 grayscale cursor-not-allowed' : ''}`}>
                   <InputField 
                    label="لوریج دستی" 
                    value={inputs.manualLeverage || ''} 
                    onChange={(v) => !isRiskMode && handleInputChange('manualLeverage', v)}
                    placeholder={isRiskMode ? 'خودکار' : 'مثلا 10'}
                    icon={<span className="text-xs font-bold">x</span>}
                    className="text-sm"
                    type="number"
                  />
                  <div className="flex gap-1 mt-1">
                    {[10, 20, 50, 100].map(lev => (
                      <button
                        key={lev}
                        disabled={isRiskMode}
                        onClick={() => handleInputChange('manualLeverage', lev.toString())}
                        className={`flex-1 px-1 py-1 text-[10px] rounded border transition-colors text-center ${
                          !isRiskMode && inputs.manualLeverage == lev 
                            ? 'bg-lbank-gold/20 border-lbank-gold text-lbank-gold' 
                            : 'bg-gray-800 border-gray-700 text-gray-400 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed'
                        }`}
                      >
                        {lev}
                      </button>
                    ))}
                  </div>
                </div>
            </div>
          </div>
        </div>

        {/* Calculate Button */}
        {isSignalReady && (
          <button
            onClick={handleCalculate}
            className={`w-full font-bold py-3 rounded-xl shadow-lg transition-all active:scale-[0.98] flex items-center justify-center gap-3 text-lg ${
              isRiskMode 
                ? 'bg-red-600 hover:bg-red-500 text-white shadow-red-500/20'
                : 'bg-lbank-gold hover:bg-yellow-500 text-black shadow-yellow-500/20'
            }`}
          >
            <Calculator size={22} strokeWidth={2.5} />
            {isRiskMode ? 'محاسبه حجم بر اساس ریسک' : 'محاسبه ریسک بر اساس لوریج'}
          </button>
        )}

        {!isSignalReady && (
          <div className="bg-yellow-900/20 border border-yellow-700/50 rounded-xl p-4 flex items-start gap-3">
            <AlertTriangle className="text-yellow-500 shrink-0" size={20} />
            <div>
              <h4 className="text-yellow-200 font-bold mb-1 text-sm">سیگنال نامعتبر / ناقص</h4>
              <p className="text-yellow-200/70 text-xs leading-5">
                {hasValues 
                  ? 'قیمت‌های وارد شده معتبر نیستند. لطفا بررسی کنید.' 
                  : 'لطفا ابتدا مقادیر سیگنال را در تب "محاسبه لوریج" وارد کنید.'}
              </p>
            </div>
          </div>
        )}
        
        {/* Signal Summary */}
        {isSignalReady && result && (
           <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-4 text-xs text-gray-400">
             <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-800">
                <h3 className="text-gray-200 font-semibold flex items-center gap-2">
                    <Activity size={14} className="text-lbank-gold"/>
                    خلاصه سیگنال
                </h3>
                <div className="bg-gray-800 px-2 py-0.5 rounded text-[10px] text-gray-500">
                    {result.tradeType === 'LONG' ? 'LONG' : 'SHORT'}
                </div>
             </div>
             
             {/* PnL Amounts */}
             {moneyStats && (
                <div className="grid grid-cols-2 gap-2 mb-3 animate-fade-in">
                     <div className="bg-green-950/20 border border-green-900/30 rounded-lg p-2 text-center relative">
                       <div className="text-[9px] text-green-300/60 uppercase tracking-wider mb-0.5">مقدار سود (TP1)</div>
                       <div className="text-base font-mono font-bold text-green-500 dir-ltr">
                         +{formatNumber(moneyStats.potentialProfit, 2)}$
                       </div>
                       <div className="text-[8px] text-green-500/50 mt-0.5 font-mono">
                         (Lev: {formatNumber(moneyStats.leverage, 1)}x)
                       </div>
                     </div>
                     <div className="bg-red-950/20 border border-red-900/30 rounded-lg p-2 text-center relative">
                       <div className="text-[9px] text-red-300/60 uppercase tracking-wider mb-0.5">مقدار ضرر (SL)</div>
                       <div className="text-base font-mono font-bold text-red-500 dir-ltr">
                         -{formatNumber(moneyStats.potentialLoss, 2)}$
                       </div>
                       <div className="text-[8px] text-red-500/50 mt-0.5 font-mono">
                         (Lev: {formatNumber(moneyStats.leverage, 1)}x)
                       </div>
                     </div>
                </div>
             )}

             <div className="space-y-2">
                <div className="flex justify-between items-center bg-gray-800/30 p-2 rounded">
                    <span className="flex items-center gap-1.5 text-gray-500">
                        <Scale size={12} />
                        ریسک به ریوارد:
                    </span>
                    <div className="flex items-center gap-1 text-sm font-mono font-bold">
                        <span className="flex items-center text-red-500 gap-0.5">
                            1 <ArrowDown size={14} strokeWidth={2.5} />
                        </span>
                        <span className="text-gray-500 mx-2">:</span>
                        <span className="flex items-center text-green-500 gap-0.5">
                            {formatNumber(result.riskRewardRatio, 2)} <ArrowUp size={14} strokeWidth={2.5} />
                        </span>
                    </div>
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                    <div className="flex justify-between items-center bg-gray-800/30 p-2 rounded">
                        <span>فاصله استاپ:</span>
                        <span className="text-red-400 font-mono font-bold">{formatNumber(result.slPercent * 100, 2)}%</span>
                    </div>
                    <div className="flex justify-between items-center bg-gray-800/30 p-2 rounded">
                        <span>فاصله تارگت:</span>
                        <span className="text-green-400 font-mono font-bold">{formatNumber(result.tpPercent * 100, 2)}%</span>
                    </div>
                </div>
             </div>
           </div>
        )}

        {/* Values for Order Placement */}
        {moneyStats && (
          <div className="bg-lbank-card border border-lbank-border rounded-xl p-5 shadow-lg animate-fade-in">
             <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2 text-gray-200">
                    <Clipboard size={18} className="text-lbank-gold" />
                    <h3 className="text-sm font-bold">مقادیر برای ثبت سفارش</h3>
                </div>
                <div className="text-[10px] text-gray-500 flex items-center gap-1">
                   <Copy size={10} />
                   برای کپی کلیک کنید
                </div>
             </div>

             <div className="space-y-3 text-sm">
                {/* Order Price */}
                <OrderValueRow 
                    label="Order Price (Entry)" 
                    value={inputs.entryPrice} 
                    id="entry" 
                />
                
                {/* Leverage - Formatted to max 2 decimals */}
                <OrderValueRow 
                    label="Leverage" 
                    value={Number(moneyStats.effectiveLeverage).toLocaleString('en-US', { maximumFractionDigits: 2 })} 
                    id="leverage"
                    colorClass="text-lbank-gold"
                    suffix="x"
                />

                {/* Take Profit 1 */}
                <OrderValueRow 
                    label="Take Profit 1" 
                    value={inputs.takeProfit} 
                    id="tp1" 
                    colorClass="text-green-400"
                />

                {/* Stop Loss - Moved below TP1 */}
                <OrderValueRow 
                    label="Stop Loss" 
                    value={inputs.stopLoss} 
                    id="sl" 
                    colorClass="text-red-400"
                />

                {/* Take Profit 2 (Optional) - Moved below SL */}
                {inputs.takeProfit2 && (
                  <OrderValueRow 
                      label="Take Profit 2" 
                      value={inputs.takeProfit2} 
                      id="tp2" 
                      colorClass="text-blue-400"
                  />
                )}
             </div>
          </div>
        )}

      </div>

      {/* Right Column: Results */}
      <div className="lg:col-span-7 space-y-5">
        {moneyStats ? (
          <>
             {/* Key Fields - Compact Grid (3 Columns) */}
             <div className="grid grid-cols-3 gap-2 animate-fade-in">
                {/* Card 1: Position Size */}
                <div className="bg-lbank-card border border-gray-700 rounded-xl p-3 relative overflow-hidden group hover:bg-gray-800 transition-colors">
                     <div className="flex justify-between items-start mb-1">
                         <h3 className="text-gray-400 text-[10px] font-medium">حجم کل (USDT)</h3>
                         <PieChart size={14} className="text-purple-400 opacity-80" />
                    </div>
                    <div className="text-lg font-bold text-white mb-1 font-mono tracking-tight">
                        {formatCurrency(moneyStats.positionSize)}
                    </div>
                    <p className="text-[9px] text-gray-500 truncate">
                        ارزش کل معامله
                    </p>
                </div>

                {/* Card 2: Effective Leverage */}
                <div className="bg-lbank-card border border-gray-700 rounded-xl p-3 relative overflow-hidden group hover:bg-gray-800 transition-colors">
                    <div className="flex justify-between items-start mb-1">
                         <h3 className="text-gray-400 text-[10px] font-medium">لوریج موثر</h3>
                         <Activity size={14} className="text-blue-400 opacity-80" />
                    </div>
                    <div className="text-lg font-bold text-white mb-1 font-mono tracking-tight">
                        {formatNumber(moneyStats.effectiveLeverage, 2)}x
                    </div>
                    <p className="text-[9px] text-gray-500 truncate">
                        فشار روی کل سرمایه
                    </p>
                </div>

                {/* Card 3: Total Fees */}
                <div className="bg-lbank-card border border-gray-700 rounded-xl p-3 relative overflow-hidden group hover:bg-gray-800 transition-colors">
                    <div className="flex justify-between items-start mb-1">
                         <h3 className="text-gray-400 text-[10px] font-medium">کارمزد کل</h3>
                         <Receipt size={14} className="text-gray-400 opacity-80" />
                    </div>
                    <div className="text-lg font-bold text-gray-300 mb-1 font-mono tracking-tight">
                        {formatCurrency(moneyStats.estimatedTotalFees)}
                    </div>
                    <p className="text-[9px] text-gray-500 truncate">
                        {inputs.feeRate}% × حجم
                    </p>
                </div>
             </div>
             
             {/* High Risk Warning */}
             {isHighRisk && (
                <div className="bg-red-900/20 border border-red-700/50 rounded-xl p-3 flex items-start gap-3 animate-pulse">
                    <AlertOctagon className="text-red-500 shrink-0 mt-0.5" size={18} />
                    <div>
                        <h4 className="text-red-300 text-xs font-bold">هشدار: خطر لیکوئید شدن پیش از استاپ!</h4>
                        <p className="text-red-200/60 text-[10px] mt-1 leading-4">
                            لوریج انتخابی ({moneyStats.leverage}x) از لوریج امن ({formatNumber(result?.leverageForSl || 0, 1)}x) بیشتر است.
                            این یعنی قبل از رسیدن قیمت به حد ضرر، دارایی شما لیکوئید خواهد شد.
                        </p>
                    </div>
                </div>
             )}
             
            {/* PnL Scenarios - REDESIGNED COMPACT VERSION */}
            <div className="bg-lbank-card border border-lbank-border rounded-xl p-3 animate-fade-in">
                <h3 className="text-xs font-bold text-white mb-2 flex items-center gap-2 opacity-90">
                    <TrendingUp size={14} className="text-gray-400"/>
                    سناریوهای سود و زیان (خالص)
                </h3>
                
                <div className={`grid gap-2 grid-cols-1 ${moneyStats.potentialProfit2 > 0 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
                    {/* Loss Scenario */}
                    <div className="flex flex-col p-2 bg-red-900/5 border border-red-900/20 rounded-lg hover:bg-red-900/10 transition-colors">
                        <div className="flex items-center justify-between w-full mb-1">
                            <div className="text-red-200 text-[10px] font-medium">ضرر نهایی (SL)</div>
                            <div className="text-sm font-mono font-bold text-red-500 dir-ltr">
                                -{formatCurrency(moneyStats.potentialLoss)}
                            </div>
                        </div>
                        <div className="pt-1 border-t border-red-900/20 text-[9px] text-red-300/50 flex justify-between items-center font-mono">
                           <span>شامل:</span>
                           <span>-{formatNumber(grossLoss, 2)} (P) + -{formatNumber(feeAmount, 2)} (F)</span>
                        </div>
                    </div>

                    {/* Profit Scenario 1 */}
                    <div className="flex flex-col p-2 bg-green-900/5 border border-green-900/20 rounded-lg hover:bg-green-900/10 transition-colors">
                        <div className="flex items-center justify-between w-full mb-1">
                            <div className="text-green-200 text-[10px] font-medium">سود نهایی (TP1)</div>
                            <div className="text-sm font-mono font-bold text-green-500 dir-ltr">
                                +{formatCurrency(moneyStats.potentialProfit)}
                            </div>
                        </div>
                        <div className="pt-1 border-t border-green-900/20 text-[9px] text-green-300/50 flex justify-between items-center font-mono">
                           <span>شامل:</span>
                           <span>+{formatNumber(grossProfit, 2)} (P) - {formatNumber(feeAmount, 2)} (F)</span>
                        </div>
                    </div>

                     {/* Profit Scenario 2 */}
                     {moneyStats.potentialProfit2 > 0 && (
                        <div className="flex flex-col p-2 bg-blue-900/5 border border-blue-900/20 rounded-lg hover:bg-blue-900/10 transition-colors">
                            <div className="flex items-center justify-between w-full mb-1">
                                 <div className="text-blue-200 text-[10px] font-medium">سود نهایی (TP2)</div>
                                <div className="text-sm font-mono font-bold text-blue-400 dir-ltr">
                                    +{formatCurrency(moneyStats.potentialProfit2)}
                                </div>
                            </div>
                             <div className="pt-1 border-t border-blue-900/20 text-[9px] text-blue-300/50 flex justify-between items-center font-mono">
                                <span>شامل:</span>
                                <span>+{formatNumber(grossProfit2, 2)} (P) - {formatNumber(feeAmount, 2)} (F)</span>
                            </div>
                        </div>
                     )}
                </div>
            </div>

            {/* Special Golden Entry Section - NEW FEATURE */}
            {moneyStats.specialGoldenEntry && moneyStats.specialGoldenLeverage && (
                <div className="relative overflow-hidden rounded-xl border border-lbank-gold/40 bg-gradient-to-br from-lbank-gold/10 via-[#1a1500] to-black p-4 shadow-[0_0_15px_rgba(245,166,35,0.1)] animate-fade-in group">
                    {/* Decorative background elements */}
                    <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-lbank-gold/10 blur-2xl group-hover:bg-lbank-gold/20 transition-all duration-500"></div>
                    <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-lbank-gold/40 to-transparent"></div>

                    <div className="relative z-10 flex flex-col gap-3">
                         {/* Header */}
                        <div className="flex items-center justify-between">
                             <div className="flex items-center gap-2 text-lbank-gold">
                                <div className="p-1.5 rounded-full bg-lbank-gold/10 shadow-[0_0_8px_rgba(245,166,35,0.2)]">
                                     <Gem className="h-4 w-4 fill-lbank-gold/20 animate-pulse" />
                                </div>
                                <div>
                                    <h3 className="text-xs font-bold uppercase tracking-wider drop-shadow-sm">نقطه ورود طلایی ویژه</h3>
                                    <p className="text-[9px] text-lbank-gold/60 font-medium">
                                       بهینه‌سازی شده برای ریسک {inputs.calculationMode === 'RISK' ? `${inputs.riskPercentage}%` : 'انتخابی'}
                                    </p>
                                </div>
                            </div>
                            <div className="text-right">
                                 <span className="block text-[8px] text-gray-500 uppercase tracking-widest font-bold">لوریج رند</span>
                                 <div className="font-mono text-2xl font-extrabold text-white drop-shadow-[0_0_5px_rgba(255,255,255,0.3)]">
                                     {moneyStats.specialGoldenLeverage}x
                                 </div>
                            </div>
                        </div>
                        
                        {/* Main Content Grid */}
                        <div className="grid grid-cols-5 gap-3 mt-1">
                            {/* Entry Price Display - Spans 3 cols */}
                            <div className="col-span-3 bg-black/30 rounded-lg p-2 border border-lbank-gold/20 flex flex-col justify-center relative">
                                <span className="text-[9px] text-gray-400 mb-0.5 block">قیمت ورود پیشنهادی</span>
                                <div className="flex items-center gap-2">
                                     <div className="text-xl font-mono font-bold text-lbank-gold tracking-tight">
                                        {formatNumber(moneyStats.specialGoldenEntry, result?.precision || 2)}
                                     </div>
                                     <button 
                                        onClick={() => copyToClipboard(String(moneyStats.specialGoldenEntry), 'goldenEntry')}
                                        className="p-1 rounded hover:bg-lbank-gold/20 text-lbank-gold/50 hover:text-lbank-gold transition-all"
                                     >
                                         {copiedId === 'goldenEntry' ? <Check size={12}/> : <Copy size={12}/>}
                                     </button>
                                </div>
                                {/* Comparison Badge */}
                                <div className="mt-1 flex items-center gap-1 text-[9px]">
                                   {moneyStats.specialGoldenEntry > result.entryPrice ? (
                                       <>
                                         <ArrowUp size={10} className="text-green-400" />
                                         <span className="text-green-400/80">بالاتر از قیمت فعلی</span>
                                       </>
                                   ) : (
                                       <>
                                         <ArrowDown size={10} className="text-red-400" />
                                         <span className="text-red-400/80">پایین‌تر از قیمت فعلی</span>
                                       </>
                                   )}
                                </div>
                            </div>

                             {/* PnL Box - Spans 2 cols */}
                            <div className="col-span-2 flex flex-col gap-1.5 justify-center">
                                {/* Profit */}
                                <div className="flex justify-between items-center bg-green-900/10 rounded px-2 py-1.5 border border-green-500/10">
                                    <span className="text-[9px] text-green-500/70">سود</span>
                                    <span className="text-xs font-mono font-bold text-green-400">
                                        {moneyStats.specialGoldenProfit ? `+${formatNumber(moneyStats.specialGoldenProfit, 2)}$` : '--'}
                                    </span>
                                </div>
                                {/* Loss */}
                                <div className="flex justify-between items-center bg-red-900/10 rounded px-2 py-1.5 border border-red-500/10">
                                    <span className="text-[9px] text-red-500/70">ضرر</span>
                                    <span className="text-xs font-mono font-bold text-red-400">
                                        {moneyStats.specialGoldenLoss ? `-${formatNumber(moneyStats.specialGoldenLoss, 2)}$` : '--'}
                                    </span>
                                </div>
                            </div>
                        </div>
                         
                         {/* Explanation Footer */}
                         <div className="mt-1 border-t border-white/5 pt-1.5">
                             <p className="text-[9px] text-gray-500 leading-relaxed text-center">
                               با ورود در این قیمت، لوریج اعشاری <span className="text-gray-400 font-mono mx-0.5">{formatNumber(moneyStats.effectiveLeverage, 1)}x</span> به عدد رند <span className="text-lbank-gold font-mono mx-0.5 font-bold">{moneyStats.specialGoldenLeverage}x</span> تبدیل می‌شود.
                             </p>
                         </div>
                    </div>
                </div>
            )}

          </>
        ) : (
           <div className="h-full flex flex-col items-center justify-center text-center p-8 border border-dashed border-gray-800 rounded-xl bg-gray-900/20 opacity-50 min-h-[300px]">
               <DollarSign size={40} className="text-gray-600 mb-3" />
               <p className="text-gray-400 text-sm leading-6">
                 برای مشاهده محاسبات دقیق،<br/>
                 دکمه <span className={isRiskMode ? "text-red-500 font-bold" : "text-lbank-gold font-bold"}>محاسبه</span> را بزنید.
               </p>
           </div>
        )}
      </div>
    </div>
  );
};
