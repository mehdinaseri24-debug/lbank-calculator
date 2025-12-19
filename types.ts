
export enum TradeType {
  LONG = 'LONG',
  SHORT = 'SHORT',
  NEUTRAL = 'NEUTRAL'
}

export interface TradeInputs {
  symbol: string; // Name of the pair (e.g., BTC/USDT)
  entryPrice: number | string;
  stopLoss: number | string;
  takeProfit: number | string;
  takeProfit2?: number | string; // Added optional TP2
  feeRate: number | string; // Percentage (e.g., 0.1 for 0.1%)
  
  // Money Management Fields
  walletBalance: number | string;
  calculationMode: 'RISK' | 'LEVERAGE'; // New field to toggle modes
  riskPercentage: number | string;
  manualLeverage?: number | string; // User selected leverage override
}

export interface CalculationResult {
  entryPrice: number; // Added for reference in UI
  leverageForSl: number; // Leverage needed to lose 100% at SL
  leverageForTp: number; // Leverage needed to gain 100% at TP1
  leverageForTp2: number; // Leverage needed to gain 100% at TP2
  slPercent: number; // Raw distance to SL
  tpPercent: number; // Raw distance to TP1
  tp2Percent: number; // Raw distance to TP2
  riskRewardRatio: number; // RR for TP1
  riskRewardRatio2: number; // RR for TP2
  tradeType: TradeType;
  isValid: boolean;
  isRRValid: boolean; // Checks if TP1 R:R is close to 1
  feeDeduction: number;
  
  // New Fields for Golden Entry
  suggestedEntry: number;
  suggestedLeverage: number;
  precision: number; // Precision of the input prices
}

export interface MoneyManagementResult {
  riskAmount: number; // $ amount willing to lose
  positionSize: number; // Total position size (Notional value)
  requiredMargin: number; // Cost to open trade
  potentialProfit: number; // $ profit at TP1
  potentialProfit2: number; // $ profit at TP2
  potentialLoss: number; // $ loss at SL (should match riskAmount approx)
  leverage: number; // Leverage to set on exchange
  effectiveLeverage: number; // Effective account leverage
  estimatedTotalFees: number; // Dollar amount of fees (Open + Close)
  
  // Special Golden Entry (Money Management Based)
  specialGoldenEntry?: number;
  specialGoldenLeverage?: number;
  specialGoldenProfit?: number;
  specialGoldenLoss?: number;
}