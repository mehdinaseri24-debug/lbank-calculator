
import { CalculationResult, TradeInputs, TradeType, MoneyManagementResult } from '../types';
import { RR_TARGET, RR_TOLERANCE } from '../constants';

export const calculateLeverage = (inputs: TradeInputs): CalculationResult => {
  const entry = parseFloat(inputs.entryPrice.toString());
  const sl = parseFloat(inputs.stopLoss.toString());
  const tp = parseFloat(inputs.takeProfit.toString());
  const tp2 = inputs.takeProfit2 ? parseFloat(inputs.takeProfit2.toString()) : 0;
  const fee = parseFloat(inputs.feeRate.toString()) / 100; // Convert 0.12 to 0.0012

  // Helper to determine decimal precision from inputs
  const getDecimals = (val: string | number) => {
    if (!val) return 0;
    const s = val.toString();
    if (s.indexOf('.') === -1) return 0;
    return s.split('.')[1].length;
  };
  
  // We take the max precision of the main inputs to determine output format
  const pEntry = getDecimals(inputs.entryPrice);
  const pSl = getDecimals(inputs.stopLoss);
  const pTp = getDecimals(inputs.takeProfit);
  const pTp2 = inputs.takeProfit2 ? getDecimals(inputs.takeProfit2) : 0;
  const precision = Math.max(pEntry, pSl, pTp, pTp2);

  const result: CalculationResult = {
    entryPrice: entry || 0,
    leverageForSl: 0,
    leverageForTp: 0,
    leverageForTp2: 0,
    slPercent: 0,
    tpPercent: 0,
    tp2Percent: 0,
    riskRewardRatio: 0,
    riskRewardRatio2: 0,
    tradeType: TradeType.NEUTRAL,
    isValid: false,
    isRRValid: false,
    feeDeduction: fee,
    suggestedEntry: 0,
    suggestedLeverage: 0,
    precision: precision
  };

  // Basic validation: Check if numbers are present and positive
  if (!entry || !sl || !tp || entry <= 0 || sl <= 0 || tp <= 0) {
    return result;
  }

  // Calculate Percentages (Distances) first, regardless of trade logic
  const slDistanceAbs = Math.abs(entry - sl);
  const tpDistanceAbs = Math.abs(entry - tp);
  
  result.slPercent = slDistanceAbs / entry;
  result.tpPercent = tpDistanceAbs / entry;

  // TP2 Calculations
  if (tp2 > 0) {
    const tp2DistanceAbs = Math.abs(entry - tp2);
    result.tp2Percent = tp2DistanceAbs / entry;
  }

  // Determine Trade Type
  // We infer based on Target Price vs Entry. 
  // If TP > Entry -> LONG. If TP < Entry -> SHORT.
  if (tp > entry) {
    result.tradeType = TradeType.LONG;
  } else {
    result.tradeType = TradeType.SHORT;
  }

  // Risk to Reward Ratio
  if (result.slPercent > 0) {
    result.riskRewardRatio = result.tpPercent / result.slPercent;
    if (result.tp2Percent > 0) {
      result.riskRewardRatio2 = result.tp2Percent / result.slPercent;
    }
  }

  // Check validity: RR must be >= 0.95
  result.isRRValid = result.riskRewardRatio >= 0.95;
  
  // If we reached here, we have valid numbers to calculate with
  result.isValid = true;

  // --- FORMULA DERIVATION ---
  // Target: Net PnL = -100% (-1.0) at SL
  // Lev = 1 / (slPercent + Fee)
  result.leverageForSl = 1 / (result.slPercent + fee);

  // Target: Net PnL = +100% (+1.0) at TP1
  // Lev = 1 / (tpPercent - Fee)
  if (result.tpPercent > fee) {
    result.leverageForTp = 1 / (result.tpPercent - fee);
  }

  // Target: Net PnL = +100% (+1.0) at TP2
  // Lev = 1 / (tp2Percent - Fee)
  if (result.tp2Percent > fee) {
    result.leverageForTp2 = 1 / (result.tp2Percent - fee);
  }

  // --- GOLDEN ENTRY CALCULATION ---
  // Goal: Find Entry where Lev for SL is an INTEGER and roughly equal to Lev for TP.
  
  // 1. Find the Mathematical Ideal Entry where Lev_SL == Lev_TP
  // For LONG: Entry = (SL + TP) / (2 * (1 + fee))
  // For SHORT: Entry = (SL + TP) / (2 * (1 - fee))
  let idealEntry = 0;
  if (result.tradeType === TradeType.LONG) {
      idealEntry = (sl + tp) / (2 * (1 + fee));
  } else {
      idealEntry = (sl + tp) / (2 * (1 - fee));
  }

  // 2. Calculate the exact leverage at this ideal point based on SL distance
  // Lev = 1 / (Dist + Fee)
  const idealDistToSl = Math.abs(idealEntry - sl) / idealEntry;
  const exactIdealLev = 1 / (idealDistToSl + fee);

  // 3. Round UP to nearest Integer (Higher Round Number)
  // User requirement: "به سمت عدد رند بالاتر هست"
  // Rounding up leverage implies the entry point must move CLOSER to the SL (tighter stop),
  // which usually means a "Better" entry price (Buying lower for Long, Selling higher for Short).
  result.suggestedLeverage = Math.ceil(exactIdealLev);
  if (result.suggestedLeverage < 1) result.suggestedLeverage = 1;

  // 4. Back-calculate the Entry price for this Integer Leverage
  // We prioritize the SL side. We want exactly -100% at SL with this Integer Leverage.
  // Formula: Lev = 1 / (Dist + Fee)  =>  Dist = (1/Lev) - Fee
  const targetSlDistPercent = (1 / result.suggestedLeverage) - fee;

  if (result.tradeType === TradeType.LONG) {
      // Dist = (Entry - SL) / Entry = 1 - SL/Entry
      // SL/Entry = 1 - Dist
      // Entry = SL / (1 - Dist)
      result.suggestedEntry = sl / (1 - targetSlDistPercent);
  } else {
      // Dist = (SL - Entry) / Entry = SL/Entry - 1
      // SL/Entry = 1 + Dist
      // Entry = SL / (1 + Dist)
      result.suggestedEntry = sl / (1 + targetSlDistPercent);
  }

  return result;
};

export const calculateMoneyManagement = (
  inputs: TradeInputs, 
  calcResult: CalculationResult
): MoneyManagementResult | null => {
  // Only check if calculation is valid (prices exist)
  if (!calcResult.isValid) return null;

  const wallet = parseFloat(inputs.walletBalance.toString());
  if (!wallet) return null;

  const sl = parseFloat(inputs.stopLoss.toString());

  const totalLossPercent = calcResult.slPercent + calcResult.feeDeduction;

  let riskAmount = 0;
  let positionSize = 0;
  let leverageToUse = 0;

  // --- MODE SELECTION LOGIC ---

  if (inputs.calculationMode === 'RISK') {
    // MODE A: Risk Based (User gives Risk %, we calculate Volume)
    const riskPct = parseFloat(inputs.riskPercentage.toString());
    if (!riskPct) return null;

    riskAmount = wallet * (riskPct / 100);
    
    // PositionSize = RiskAmount / (SL_Distance + Fees)
    positionSize = riskAmount / totalLossPercent;

    // Suggest the Safe Liquidation Leverage (so user doesn't get liquidated before SL)
    leverageToUse = calcResult.leverageForSl;

  } else {
    // MODE B: Leverage Based (User gives Leverage, we calculate Risk)
    leverageToUse = parseFloat(inputs.manualLeverage?.toString() || '0');
    if (!leverageToUse || leverageToUse <= 0) return null;

    // Assume user applies this leverage to their ENTIRE wallet (Effective Leverage)
    // Or rather, on LBank: Position Size = Margin * Leverage.
    // If we assume they use the full wallet as margin:
    positionSize = wallet * leverageToUse;

    // Now calculate the risk resulting from this size
    riskAmount = positionSize * totalLossPercent;
  }

  // Common Calculations
  const requiredMargin = positionSize / leverageToUse;

  // Profit (TP1)
  // Profit = PositionSize * (TP_Percent - Fees)
  const potentialProfit = positionSize * (calcResult.tpPercent - calcResult.feeDeduction);

  // Profit (TP2)
  const potentialProfit2 = calcResult.tp2Percent > 0 
    ? positionSize * (calcResult.tp2Percent - calcResult.feeDeduction)
    : 0;

  // Fees
  const estimatedTotalFees = positionSize * calcResult.feeDeduction;
  const effectiveLeverage = positionSize / wallet;

  // --- SPECIAL GOLDEN ENTRY CALCULATION ---
  // Logic: Based on the calculated Effective Leverage, find the nearest upper Integer Leverage (Round Up).
  // Then find the entry price that makes this Integer Leverage valid for the EXACT same Risk % (Money Management).
  
  let specialGoldenEntry = 0;
  let specialGoldenLeverage = 0;
  let specialGoldenProfit = 0;
  let specialGoldenLoss = 0;

  const targetLev = Math.ceil(effectiveLeverage);
  // If it rounded up to the same integer (unlikely with floats, but possible), or to 0
  const goldenLev = targetLev <= effectiveLeverage ? targetLev + 1 : targetLev;
  
  // Calculation:
  // Effective Leverage = RiskRatio / (Distance + Fee)
  // Therefore: Distance + Fee = RiskRatio / Leverage
  // Target Distance = (RiskRatio / TargetLev) - Fee
  const riskRatio = riskAmount / wallet;
  const targetDist = (riskRatio / goldenLev) - calcResult.feeDeduction;

  if (targetDist > 0) {
      specialGoldenLeverage = goldenLev;
      if (calcResult.tradeType === TradeType.LONG) {
          // Long: Entry = SL / (1 - Dist)
          specialGoldenEntry = sl / (1 - targetDist);
      } else {
          // Short: Entry = SL / (1 + Dist)
          specialGoldenEntry = sl / (1 + targetDist);
      }

      // Calculate PnL for the Golden Entry
      // New Position Size (Effective) = Wallet * IntegerLeverage
      const newPositionSize = wallet * specialGoldenLeverage;

      // New Profit
      const tp = parseFloat(inputs.takeProfit.toString());
      if (tp) {
          const newTpDist = Math.abs(specialGoldenEntry - tp) / specialGoldenEntry;
          specialGoldenProfit = newPositionSize * (newTpDist - calcResult.feeDeduction);
      }

      // New Loss
      // Should technically be equal to riskAmount due to the formula derivation, but calculated here for display
      specialGoldenLoss = newPositionSize * (targetDist + calcResult.feeDeduction);
  }

  return {
    riskAmount,
    positionSize,
    requiredMargin,
    potentialProfit,
    potentialProfit2,
    potentialLoss: riskAmount,
    leverage: leverageToUse,
    effectiveLeverage,
    estimatedTotalFees,
    specialGoldenEntry: specialGoldenEntry > 0 ? specialGoldenEntry : undefined,
    specialGoldenLeverage: specialGoldenLeverage > 0 ? specialGoldenLeverage : undefined,
    specialGoldenProfit: specialGoldenEntry > 0 ? specialGoldenProfit : undefined,
    specialGoldenLoss: specialGoldenEntry > 0 ? specialGoldenLoss : undefined
  };
};

export const formatCurrency = (val: number) => {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(val);
};

export const formatNumber = (val: number, decimals: number = 2) => {
    return new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(val);
}
