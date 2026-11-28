// The playable page never validates Claude output, so zod's schemas are inert here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const chain: any = new Proxy(function () {}, { get: () => chain, apply: () => chain });
export const z = chain;
export default chain;
