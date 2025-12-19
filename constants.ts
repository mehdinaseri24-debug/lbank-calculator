// LBank Futures Fees:
// Maker: 0.02%
// Taker: 0.06%
//
// When calculating "Liquidation at Stop Loss", the worst-case scenario is used.
// Stop Loss orders trigger as Market Orders (Taker).
// Entry might be Limit (Maker) or Market (Taker).
// To ensure 100% safety (so you don't get liquidated BEFORE the SL),
// we assume Taker fee for both Open and Close.
// Formula: Open Taker (0.06%) + Close Taker (0.06%) = 0.12%

export const DEFAULT_FEE_RATE = 0.12; 
export const APP_NAME = "LBank Leverage Calc";
export const MAX_LEVERAGE_CAP = 125;

// Risk Reward Constraints
// The strategy requires R:R to be approximately 1:1
export const RR_TARGET = 1.0;
export const RR_TOLERANCE = 0.05; // Accepts 0.95 to 1.05