export interface ParsedSignal {
  symbol?: string;
  entry?: string;
  sl?: string;
  tp?: string;
  tp2?: string;
  leverage?: string;
}

export const parseSignalText = (text: string): ParsedSignal => {
  // 1. Clean & Normalize
  // Remove commas (common in prices like 65,000)
  let clean = text.replace(/,/g, '');
  // Normalize newlines
  clean = clean.replace(/\r\n/g, '\n');
  
  // 2. Extract Leverage specifically (Do this early to avoid cleaning interference)
  // Matches: "Lev 2 x", "Lev 2x", "Leverage: 20"
  const levMatch = clean.match(/(?:Lev|Leverage|لوریج|اهرم)\s*[:\-\n]?\s*(\d+)\s*x?/i);
  const leverage = levMatch ? levMatch[1] : undefined;

  // 3. Extract Symbol (Basic Regex)
  // Looks for common patterns like BTCUSDT, BTC/USDT, #BTC
  // This is basic; AI does a better job.
  const symbolMatch = clean.match(/(?:#|\$)?([A-Z0-9]{2,8}(?:\/[A-Z0-9]{2,8})?)(?:USDT|PERP)?/i);
  // Note: We don't strictly use this if it looks like a keyword, but let's try to catch "BTCUSDT"
  let symbol = undefined;
  const likelySymbol = clean.match(/\b([A-Z]{2,6}USDT)\b/i);
  if (likelySymbol) {
    symbol = likelySymbol[1].toUpperCase();
  }

  // 4. Standardize Keywords (Tokenization)
  // Convert various signal keywords into standard tokens
  clean = clean.replace(/(?:Buy\s*Limit|Sell\s*Limit|Buy|Sell|Entry|Price|Rate|ورود|قیمت|نرخ|Ep|Market)/gi, ' ENTRY_TOKEN ');
  clean = clean.replace(/(?:Take\s*Profit|Tp|Target|Profit|سود|تارگت|هدف)/gi, ' TP_TOKEN ');
  clean = clean.replace(/(?:Stop\s*Loss|Stop|Sl|Limit|ضرر|استاپ|خروج)/gi, ' SL_TOKEN ');

  // 5. Clean List Numbers
  // Problem: "1) 1.4715" can be parsed as "1" if we aren't careful.
  // Solution: Remove "1)" or "1." if they appear at start of line or after whitespace
  // Note: We ensure there is whitespace after the dot/paren so we don't break "1.45"
  clean = clean.replace(/(?:^|[\s\n])1[\)\.]\s+/gm, ' '); 
  
  // Identify TP2 explicitly via list number "2)" or "2."
  // We replace "2)" with "TP2_TOKEN" so it becomes a dedicated anchor
  clean = clean.replace(/(?:^|[\s\n])2[\)\.]\s+/gm, ' TP2_TOKEN ');

  // 6. Extraction Helper
  // Finds the first valid number appearing after a specific Token
  // It looks for the Token, then scans forward (ignoring text) until it hits a number.
  // It stops if it encounters a different Token to prevent cross-reading.
  const extractNumberAfter = (token: string): string | undefined => {
    // Regex explanation:
    // 1. Match the token (e.g. ENTRY_TOKEN)
    // 2. (?:[^a-z0-9]*?) -> Non-greedy match of non-alphanumeric chars (skips colons, newlines, spaces)
    // 3. (\d+(?:\.\d+)?) -> Capture the number (integer or float)
    const regex = new RegExp(`${token}(?:[^a-zA-Z]*?)(\\d+(?:\\.\\d+)?)`, 'i');
    const match = clean.match(regex);
    return match ? match[1] : undefined;
  };

  const entry = extractNumberAfter('ENTRY_TOKEN');
  const sl = extractNumberAfter('SL_TOKEN');
  
  // TP1: Standard search after TP keyword
  const tp = extractNumberAfter('TP_TOKEN');

  // TP2: Search after our generated TP2_TOKEN
  let tp2 = extractNumberAfter('TP2_TOKEN');

  // Fallback for TP2: If "Target 2" was used instead of "2)"
  if (!tp2) {
    const altTp2 = clean.match(/TP_TOKEN\s*2\s*[:\-]?\s*(\d+(?:\.\d+)?)/i);
    if (altTp2) tp2 = altTp2[1];
  }

  return { symbol, entry, sl, tp, tp2, leverage };
};