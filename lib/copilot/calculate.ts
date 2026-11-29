// A small arithmetic parser, so model-written expressions are never run as code.
const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  min: Math.min, max: Math.max, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil,
};
const ONE_ARGUMENT = ["abs", "round", "floor", "ceil"];
const MAX_LENGTH = 300;

export function evaluate(expression: string): number {
  if (expression.length > MAX_LENGTH) throw new Error(`Keep the expression under ${MAX_LENGTH} characters`);
  const tokens = expression.match(/\d+(\.\d+)?|[a-z]+|\S/g) ?? [];
  let position = 0;

  const peek = () => tokens[position];
  const take = () => tokens[position++];
  const expect = (token: string) => {
    if (take() !== token) throw new Error(`Expected "${token}" in the expression`);
  };

  function sum(): number {
    let value = product();
    while (peek() === "+" || peek() === "-") {
      value = take() === "+" ? value + product() : value - product();
    }
    return value;
  }

  function product(): number {
    let value = unary();
    while (peek() === "*" || peek() === "/") {
      value = take() === "*" ? value * unary() : value / unary();
    }
    return value;
  }

  function unary(): number {
    if (peek() === "-") {
      take();
      return -unary();
    }
    return primary();
  }

  function primary(): number {
    const token = take();
    if (token === undefined) throw new Error("The expression ended too soon");
    if (/^\d/.test(token)) return Number(token);
    if (token === "(") {
      const value = sum();
      expect(")");
      return value;
    }
    if (Object.hasOwn(FUNCTIONS, token)) {
      expect("(");
      const args = [sum()];
      while (peek() === ",") {
        take();
        args.push(sum());
      }
      expect(")");
      if (ONE_ARGUMENT.includes(token) && args.length !== 1) throw new Error(`${token} takes one value`);
      return FUNCTIONS[token](...args);
    }
    throw new Error(`"${token}" is not allowed. Use numbers, + - * /, brackets and ${Object.keys(FUNCTIONS).join(", ")}`);
  }

  const result = sum();
  if (position < tokens.length) throw new Error(`Unexpected "${peek()}" in the expression`);
  if (!Number.isFinite(result)) throw new Error("The result is not a finite number. Check for division by zero");
  return result;
}
