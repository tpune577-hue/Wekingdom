export const LAMPS: Record<string, number>;
export class Scene {
  static load(url: (file: string) => string): Promise<Scene>;
  w: number; h: number; meta: { moods: string[] };
  light(mood: string): Promise<unknown>;
  draw(g: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, T: number, mood: string, o?: { lamps?: number; view?: number[] | null; between?: [number, (g: CanvasRenderingContext2D) => void][] }): boolean;
}
