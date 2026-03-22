// Mock for @xenova/transformers — returns a dummy 384-dim embedding vector.
export async function pipeline() {
  return async (_text: string, _opts: any) => ({
    data: new Float32Array(384).fill(0.01),
  });
}
