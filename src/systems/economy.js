const assertWhole = (value, label) => {
  if (!Number.isInteger(value) || value < 0) throw new Error(`${label} must be a non-negative integer`);
};

export const canAfford = (balance, cost) => {
  assertWhole(balance, 'Balance');
  assertWhole(cost, 'Cost');
  return balance >= cost;
};

export const spend = (balance, cost) => {
  if (!canAfford(balance, cost)) throw new Error('Insufficient Acorns');
  return balance - cost;
};

export const credit = (balance, amount) => {
  assertWhole(balance, 'Balance');
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Acorn credit must be a positive integer');
  return balance + amount;
};
