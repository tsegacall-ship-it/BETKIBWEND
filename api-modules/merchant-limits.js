'use strict';

const AMOUNT_LIMIT = 1_000_000;

function hasAtMostTwoDecimalPlaces(amount) {
    return Number.isFinite(amount) && Number(amount.toFixed(2)) === amount;
}

function normalizeOptionalAmount(value, fieldLabel) {
    if (value == null || value === '') return { value: null };
    const amount = Number(value);
    if (!hasAtMostTwoDecimalPlaces(amount) || amount <= 0 || amount > AMOUNT_LIMIT) {
        return { error: `${fieldLabel} must be from 0.01 to 1,000,000 ETB with up to 2 decimal places.` };
    }
    return { value: Math.round(amount * 100) / 100 };
}

function normalizeMerchantLimits(input, globalLimits) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
        return { error: 'Merchant deposit and withdrawal limits are required.' };
    }

    const fields = [
        ['depositMinimum', 'Deposit minimum'],
        ['depositMaximum', 'Deposit maximum'],
        ['withdrawalMinimum', 'Withdrawal minimum'],
        ['withdrawalMaximum', 'Withdrawal maximum']
    ];
    const limits = {};
    for (const [field, label] of fields) {
        const result = normalizeOptionalAmount(input[field], label);
        if (result.error) return result;
        limits[field] = result.value;
    }

    const effective = getEffectiveMerchantLimits(globalLimits, limits);
    if (effective.depositMinimum > effective.depositMaximum ||
        effective.withdrawalMinimum > effective.withdrawalMaximum) {
        return { error: 'Merchant amount limits cannot exclude all amounts allowed by the global wallet limits.' };
    }
    return { limits };
}

function getEffectiveMerchantLimits(globalLimits, merchantLimits = {}) {
    return {
        depositMinimum: Math.max(globalLimits.depositMinimum, merchantLimits.depositMinimum ?? globalLimits.depositMinimum),
        depositMaximum: Math.min(globalLimits.depositMaximum, merchantLimits.depositMaximum ?? globalLimits.depositMaximum),
        withdrawalMinimum: Math.max(globalLimits.withdrawalMinimum, merchantLimits.withdrawalMinimum ?? globalLimits.withdrawalMinimum),
        withdrawalMaximum: Math.min(globalLimits.withdrawalMaximum, merchantLimits.withdrawalMaximum ?? globalLimits.withdrawalMaximum)
    };
}

function amountLimitMessage(type, amount, limits) {
    const deposit = type === 'deposit';
    const minimum = deposit ? limits.depositMinimum : limits.withdrawalMinimum;
    const maximum = deposit ? limits.depositMaximum : limits.withdrawalMaximum;
    const label = deposit ? 'Deposit' : 'Withdrawal';
    if (amount < minimum || amount > maximum) {
        return `${label} amount for this Merchant ID must be between ${minimum.toLocaleString()} and ${maximum.toLocaleString()} ETB.`;
    }
    return '';
}

module.exports = {
    hasAtMostTwoDecimalPlaces,
    normalizeMerchantLimits,
    getEffectiveMerchantLimits,
    amountLimitMessage
};
