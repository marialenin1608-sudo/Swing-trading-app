import { db } from '../config/database.js';
import { signals, activities } from '../models/schema.js';

export class FuenmayorStrategy {
  constructor() {
    this.minMarketCap = 8000000000; // $8B
    this.maxPE = 70;
    this.volumeThreshold = 0.8; // 80% del promedio
  }

  // Detectar patrón Rail-Road
  detectRailRoadPattern(data) {
    // Implementación del patrón Rail-Road
    const { prices, volumes } = data;
    
    // Verificar tendencia alcista general
    const overallTrend = this.checkOverallTrend(prices);
    if (!overallTrend) return false;

    // Verificar volumen (debe ser ≥80% del promedio de 20 días)
    const volumeAvg = this.calculateAverageVolume(volumes);
    if (volumes[volumes.length - 1] < volumeAvg * this.volumeThreshold) {
      return false;
    }

    // Verificar formación específica del patrón
    const hasRailRoadPattern = this.checkRailRoadFormation(prices);
    
    return hasRailRoadPattern;
  }

  // Detectar Golden Cross
  detectGoldenCross(data) {
    const { prices } = data;
    
    // Calcular SMA20 y SMA50
    const sma20 = this.calculateSMA(prices, 20);
    const sma50 = this.calculateSMA(prices, 50);
    
    // Verificar si SMA20 > SMA50 (con flexibilidad de hasta 45 días)
    const recentSMA20 = sma20[sma20.length - 1];
    const recentSMA50 = sma50[sma50.length - 1];
    
    return recentSMA20 > recentSMA50;
  }

  // Validar pullback (±10%)
  validatePullback(data) {
    const { prices } = data;
    const currentPrice = prices[prices.length - 1];
    const recentHigh = Math.max(...prices.slice(-20));
    
    // Calcular el porcentaje de retroceso
    const pullbackPercentage = (recentHigh - currentPrice) / recentHigh;
    
    return pullbackPercentage <= 0.1; // Máximo 10% de retroceso
  }

  // Calcular score de señal (0-100)
  calculateSignalScore(data) {
    let score = 50; // Puntuación base

    // Añadir puntos por patrón Rail-Road
    if (this.detectRailRoadPattern(data)) {
      score += 25;
    }

    // Añadir puntos por Golden Cross
    if (this.detectGoldenCross(data)) {
      score += 15;
    }

    // Añadir puntos por validación de pullback
    if (this.validatePullback(data)) {
      score += 10;
    }

    // Añadir puntos por volumen superior al promedio
    const volumeAvg = this.calculateAverageVolume(data.volumes);
    if (data.volumes[data.volumes.length - 1] > volumeAvg) {
      score += 10;
    }

    return Math.min(score, 100); // Máximo 100 puntos
  }

  // Métodos auxiliares
  checkOverallTrend(prices) {
    if (prices.length < 50) return false;
    
    const shortTerm = prices.slice(-20);
    const longTerm = prices.slice(-50);
    
    const shortTermTrend = this.calculateTrend(shortTerm);
    const longTermTrend = this.calculateTrend(longTerm);
    
    return shortTermTrend > 0 && longTermTrend > 0;
  }

  calculateTrend(data) {
    if (data.length < 2) return 0;
    
    const first = data[0];
    const last = data[data.length - 1];
    
    return (last - first) / first;
  }

  calculateAverageVolume(volumes) {
    const recentVolumes = volumes.slice(-20);
    return recentVolumes.reduce((sum, vol) => sum + vol, 0) / recentVolumes.length;
  }

  calculateSMA(data, period) {
    const result = [];
    for (let i = period - 1; i < data.length; i++) {
      const sum = data.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
      result.push(sum / period);
    }
    return result;
  }

  checkRailRoadFormation(prices) {
    // Implementación específica del patrón Rail-Road
    // Esta es una simplificación - la implementación real sería más compleja
    if (prices.length < 10) return false;

    const recentPrices = prices.slice(-10);
    const minPrice = Math.min(...recentPrices);
    const maxPrice = Math.max(...recentPrices);
    
    // Verificar que los precios recientes muestren una formación específica
    const hasConsolidation = this.checkConsolidation(recentPrices);
    const hasBreakout = this.checkBreakout(recentPrices);
    
    return hasConsolidation && hasBreakout;
  }

  checkConsolidation(prices) {
    // Verificar rango de consolidación
    const range = Math.max(...prices) - Math.min(...prices);
    const avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length;
    
    return range / avgPrice < 0.05; // Máximo 5% de rango
  }

  checkBreakout(prices) {
    // Verificar ruptura del rango
    const lastPrice = prices[prices.length - 1];
    const previousPrices = prices.slice(0, -1);
    const previousMax = Math.max(...previousPrices);
    
    return lastPrice > previousMax * 1.02; // Ruptura del 2% por encima del máximo anterior
  }
}

// Generador de señales
export async function generateSignals() {
  const strategy = new FuenmayorStrategy();
  
  // Obtener datos de mercado (en producción, esto vendría de una API como Yahoo Finance)
  const symbols = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA', 'META', 'NFLX', 'NVDA'];
  
  for (const symbol of symbols) {
    try {
      // En producción, obtener datos reales de una API
      const marketData = await fetchMarketData(symbol);
      
      // Calcular score de la señal
      const score = strategy.calculateSignalScore(marketData);
      
      // Solo considerar señales con score alto
      if (score >= 70) {
        // Calcular entrada, target y stop
        const currentPrice = marketData.prices[marketData.prices.length - 1];
        const entry = currentPrice;
        const target = currentPrice * 1.1; // 10% de ganancia
        const stop = currentPrice * 0.94; // 6% de stop-loss
        
        // Guardar señal en la base de datos
        await db.insert(signals).values({
          symbol,
          pattern: strategy.detectRailRoadPattern(marketData) ? 'Rail-Road' : 'Golden Cross',
          entry,
          target,
          stop,
          score,
          analysis: `Señal generada con score ${score} basada en análisis técnico`
        });
        
        // Registrar actividad
        await db.insert(activities).values({
          type: 'signal',
          title: 'Nueva señal generada',
          description: `Se detectó patrón en ${symbol} con score de ${score}`
        });
      }
    } catch (error) {
      console.error(`Error procesando ${symbol}:`, error);
    }
  }
}

// Función para obtener datos de mercado (simulada)
async function fetchMarketData(symbol) {
  // En producción, esto se conectaría a Yahoo Finance o similar
  return {
    prices: Array.from({ length: 50 }, () => 100 + Math.random() * 100),
    volumes: Array.from({ length: 50 }, () => 1000000 + Math.random() * 5000000)
  };
}