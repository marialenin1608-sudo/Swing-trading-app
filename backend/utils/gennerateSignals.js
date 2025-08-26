const tulind = require('tulind');
const TechnicalAnalysis = require('./technicalAnalysis');
const RiskManager = require('./riskManager');
const logger = require('./logger');
const { formatPrice, calculatePercentageChange } = require('./helpers');

class SignalGenerator {
    constructor(config) {
        this.config = config;
        this.technicalAnalysis = new TechnicalAnalysis(config);
        this.riskManager = new RiskManager(config);
        this.signals = [];
    }

    /**
     * Genera señales de trading basadas en análisis técnico
     * @param {Array} marketData - Datos de mercado (OHLCV)
     * @param {Object} portfolio - Estado actual del portfolio
     * @returns {Array} - Array de señales generadas
     */
    async generateSignals(marketData, portfolio = {}) {
        try {
            logger.info('Iniciando generación de señales...');
            
            if (!marketData || marketData.length === 0) {
                logger.warn('No hay datos de mercado para analizar');
                return [];
            }

            const currentPrice = marketData[marketData.length - 1].close;
            const symbol = marketData[0].symbol || this.config.defaultSymbol;

            // Análisis técnico múltiple
            const analysisResults = await this.performTechnicalAnalysis(marketData);
            
            // Generar señales basadas en el análisis
            const signals = await this.evaluateSignals(
                analysisResults, 
                marketData, 
                portfolio, 
                symbol, 
                currentPrice
            );

            logger.info(`Se generaron ${signals.length} señales para ${symbol}`);
            return signals;

        } catch (error) {
            logger.error('Error en generateSignals:', error);
            throw error;
        }
    }

    /**
     * Realiza múltiples análisis técnicos en paralelo
     */
    async performTechnicalAnalysis(marketData) {
        const [
            trendAnalysis,
            momentumAnalysis,
            volatilityAnalysis,
            volumeAnalysis,
            patternAnalysis
        ] = await Promise.all([
            this.technicalAnalysis.analyzeTrend(marketData),
            this.technicalAnalysis.analyzeMomentum(marketData),
            this.technicalAnalysis.analyzeVolatility(marketData),
            this.technicalAnalysis.analyzeVolume(marketData),
            this.technicalAnalysis.analyzePatterns(marketData)
        ]);

        return {
            trend: trendAnalysis,
            momentum: momentumAnalysis,
            volatility: volatilityAnalysis,
            volume: volumeAnalysis,
            patterns: patternAnalysis,
            timestamp: new Date().toISOString()
        };
    }

    /**
     * Evalúa y genera señales basadas en el análisis técnico
     */
    async evaluateSignals(analysis, marketData, portfolio, symbol, currentPrice) {
        const signals = [];
        const lastSignal = this.getLastSignal(symbol);

        // Señal de COMPRA
        if (this.shouldGenerateBuySignal(analysis, lastSignal)) {
            const buySignal = await this.createBuySignal(
                analysis, 
                marketData, 
                portfolio, 
                symbol, 
                currentPrice
            );
            if (buySignal) signals.push(buySignal);
        }

        // Señal de VENTA
        if (this.shouldGenerateSellSignal(analysis, lastSignal, portfolio)) {
            const sellSignal = await this.createSellSignal(
                analysis, 
                marketData, 
                portfolio, 
                symbol, 
                currentPrice
            );
            if (sellSignal) signals.push(sellSignal);
        }

        return signals;
    }

    /**
     * Determina si se debe generar señal de compra
     */
    shouldGenerateBuySignal(analysis, lastSignal) {
        // Evitar señales consecutivas de compra
        if (lastSignal && lastSignal.signal === 'BUY') {
            const timeDiff = Date.now() - new Date(lastSignal.timestamp).getTime();
            if (timeDiff < this.config.minTimeBetweenSameSignals) {
                return false;
            }
        }

        const { trend, momentum, volume, patterns } = analysis;

        // Condiciones múltiples para compra
        const bullishTrend = trend.trendStrength > 0.6 && trend.direction === 'up';
        const strongMomentum = momentum.rsi > 30 && momentum.rsi < 70 && momentum.macd.histogram > 0;
        const volumeConfirmation = volume.volumeStrength > 0.5;
        const bullishPattern = patterns.bullishPatterns.length > 0;

        return bullishTrend && strongMomentum && volumeConfirmation && bullishPattern;
    }

    /**
     * Determina si se debe generar señal de venta
     */
    shouldGenerateSellSignal(analysis, lastSignal, portfolio) {
        // Solo vender si tenemos posición
        if (!portfolio.positions || portfolio.positions.length === 0) {
            return false;
        }

        // Evitar señales consecutivas de venta
        if (lastSignal && lastSignal.signal === 'SELL') {
            const timeDiff = Date.now() - new Date(lastSignal.timestamp).getTime();
            if (timeDiff < this.config.minTimeBetweenSameSignals) {
                return false;
            }
        }

        const { trend, momentum, volume, patterns } = analysis;

        // Condiciones múltiples para venta
        const bearishTrend = trend.trendStrength > 0.6 && trend.direction === 'down';
        const weakMomentum = momentum.rsi > 70 || momentum.macd.histogram < 0;
        const volumeDivergence = volume.volumeDivergence === 'bearish';
        const bearishPattern = patterns.bearishPatterns.length > 0;

        return bearishTrend || weakMomentum || volumeDivergence || bearishPattern;
    }

    /**
     * Crea señal de compra con gestión de riesgo
     */
    async createBuySignal(analysis, marketData, portfolio, symbol, currentPrice) {
        try {
            const positionSize = this.riskManager.calculatePositionSize(
                currentPrice, 
                portfolio.balance
            );

            const stopLoss = this.calculateStopLoss(currentPrice, analysis, 'BUY');
            const takeProfit = this.calculateTakeProfit(currentPrice, analysis, 'BUY');

            const riskRewardRatio = this.calculateRiskRewardRatio(
                currentPrice, 
                stopLoss, 
                takeProfit
            );

            if (riskRewardRatio < this.config.minRiskRewardRatio) {
                logger.warn(`Ratio riesgo/recompensa demasiado bajo: ${riskRewardRatio}`);
                return null;
            }

            return {
                signal: 'BUY',
                symbol: symbol,
                price: currentPrice,
                timestamp: new Date().toISOString(),
                positionSize: positionSize,
                stopLoss: stopLoss,
                takeProfit: takeProfit,
                riskRewardRatio: riskRewardRatio,
                confidence: this.calculateConfidence(analysis, 'BUY'),
                analysis: analysis,
                strategy: this.config.tradingStrategy
            };

        } catch (error) {
            logger.error('Error creando señal de compra:', error);
            return null;
        }
    }

    /**
     * Crea señal de venta con gestión de riesgo
     */
    async createSellSignal(analysis, marketData, portfolio, symbol, currentPrice) {
        try {
            // Encontrar la posición actual
            const currentPosition = portfolio.positions.find(p => p.symbol === symbol);
            if (!currentPosition) {
                return null;
            }

            const stopLoss = this.calculateStopLoss(currentPrice, analysis, 'SELL');
            const takeProfit = this.calculateTakeProfit(currentPrice, analysis, 'SELL');

            return {
                signal: 'SELL',
                symbol: symbol,
                price: currentPrice,
                timestamp: new Date().toISOString(),
                positionSize: currentPosition.quantity,
                stopLoss: stopLoss,
                takeProfit: takeProfit,
                riskRewardRatio: this.calculateRiskRewardRatio(currentPrice, stopLoss, takeProfit),
                confidence: this.calculateConfidence(analysis, 'SELL'),
                analysis: analysis,
                strategy: this.config.tradingStrategy,
                pnl: calculatePercentageChange(currentPosition.entryPrice, currentPrice)
            };

        } catch (error) {
            logger.error('Error creando señal de venta:', error);
            return null;
        }
    }

    /**
     * Calcula stop loss basado en volatilidad y análisis
     */
    calculateStopLoss(price, analysis, signalType) {
        const atr = analysis.volatility.atr;
        const multiplier = signalType === 'BUY' 
            ? this.config.stopLossMultiplier 
            : this.config.stopLossMultiplier * 1.2; // SL más amplio para ventas

        return signalType === 'BUY' 
            ? price - (atr * multiplier)
            : price + (atr * multiplier);
    }

    /**
     * Calcula take profit basado en riesgo/recompensa
     */
    calculateTakeProfit(price, analysis, signalType) {
        const riskReward = this.config.targetRiskRewardRatio;
        const stopLoss = this.calculateStopLoss(price, analysis, signalType);
        
        const risk = Math.abs(price - stopLoss);
        
        return signalType === 'BUY' 
            ? price + (risk * riskReward)
            : price - (risk * riskReward);
    }

    /**
     * Calcula ratio riesgo/recompensa
     */
    calculateRiskRewardRatio(entryPrice, stopLoss, takeProfit) {
        const risk = Math.abs(entryPrice - stopLoss);
        const reward = Math.abs(takeProfit - entryPrice);
        
        return reward / risk;
    }

    /**
     * Calcula confianza de la señal (0-1)
     */
    calculateConfidence(analysis, signalType) {
        let confidence = 0.5; // Base

        // Añadir confianza basada en múltiples factores
        if (analysis.trend.trendStrength > 0.7) confidence += 0.1;
        if (analysis.momentum.macd.histogram > 0 && signalType === 'BUY') confidence += 0.1;
        if (analysis.momentum.macd.histogram < 0 && signalType === 'SELL') confidence += 0.1;
        if (analysis.volume.volumeStrength > 0.6) confidence += 0.1;
        if (analysis.patterns.bullishPatterns.length > 0 && signalType === 'BUY') confidence += 0.1;
        if (analysis.patterns.bearishPatterns.length > 0 && signalType === 'SELL') confidence += 0.1;

        return Math.min(confidence, 0.95); // Máximo 95% de confianza
    }

    /**
     * Obtiene la última señal para un símbolo
     */
    getLastSignal(symbol) {
        return this.signals
            .filter(s => s.symbol === symbol)
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))[0];
    }

    /**
     * Filtra señales por calidad mínima
     */
    filterSignalsByQuality(signals, minConfidence = 0.6) {
        return signals.filter(signal => 
            signal.confidence >= minConfidence &&
            signal.riskRewardRatio >= this.config.minRiskRewardRatio
        );
    }

    /**
     * Guarda historial de señales
     */
    saveSignalHistory(signal) {
        this.signals.push(signal);
        // Mantener solo las últimas 1000 señales en memoria
        if (this.signals.length > 1000) {
            this.signals = this.signals.slice(-1000);
        }
    }

    /**
     * Obtiene estadísticas de señales
     */
    getSignalStats() {
        const totalSignals = this.signals.length;
        const buySignals = this.signals.filter(s => s.signal === 'BUY').length;
        const sellSignals = this.signals.filter(s => s.signal === 'SELL').length;
        
        return {
            total: totalSignals,
            buySignals: buySignals,
            sellSignals: sellSignals,
            buyRatio: totalSignals > 0 ? (buySignals / totalSignals) : 0
        };
    }
}

module.exports = SignalGenerator;